import type { VercelRequest, VercelResponse } from '@vercel/node'
import { advertenciasCliente } from '../_lib/claude/advertencias'
import { getAgentSupabase } from '../_lib/claude/supabase'
import { beginCorsRequest } from '../_lib/security'
import { requireStaffSession } from '../_lib/staffAuth'
import type { StaffJwtPayload } from '../_lib/staffJwt'
import { generarBandeja, hoyAR, redactarPendientes, TABLA_TAREAS } from '../_lib/ventas/bandeja'
import {
  calcularSegmento,
  crearCampana,
  destinatariosCampana,
  listarActividades,
  listarCampanas,
  marcarDestinatario,
  registrarActividad,
  resumirClienteIA,
  type CriteriosSegmento
} from '../_lib/ventas/crmExtra'

/**
 * CRM de Ventas (una sola función para no sumar endpoints):
 * - ?recurso=bandeja  GET lista de tareas de RubiaAI · POST { accion: generar | resolver | redactar }
 * - ?recurso=metas    GET ?periodo=YYYY-MM · PUT { periodo, id_vendedor|null, monto_meta } (gerencia/administración)
 * - ?recurso=cliente  GET ?id_cliente=… o ?nombre=… → ficha 360 (con historial de contactos)
 * - ?recurso=actividad GET ?id_cliente|nombre · POST { tipo, descripcion, id_cliente, cliente_nombre, ref_* }
 * - ?recurso=resumen   POST { id_cliente, nombre } → resumen de RubiaAI antes de contactar
 * - ?recurso=segmento  POST criterios → vista previa de clientes con WhatsApp
 * - ?recurso=campanas  GET (lista) · GET ?id= (destinatarios) · POST { accion: crear | marcar }
 */

const ADMIN = new Set(['gerencia', 'administracion'])
const esAdmin = (u: StaffJwtPayload) => ADMIN.has(String(u.rol || ''))
const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim())
const DIA_MS = 24 * 60 * 60 * 1000

function body(req: VercelRequest): Record<string, unknown> {
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body || '{}')
    } catch {
      return {}
    }
  }
  return (req.body || {}) as Record<string, unknown>
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res, 'GET, POST, PUT, OPTIONS')) return
  const user = requireStaffSession(req, res)
  if (!user) return
  const recurso = txt(req.query.recurso)
  try {
    if (recurso === 'bandeja') return await bandeja(req, res, user)
    if (recurso === 'metas') return await metas(req, res, user)
    if (recurso === 'cliente') return await cliente(req, res)
    if (recurso === 'actividad') return await actividad(req, res, user)
    if (recurso === 'resumen') return await resumen(req, res, user)
    if (recurso === 'segmento') return await segmento(req, res)
    if (recurso === 'campanas') return await campanas(req, res, user)
    res.status(400).json({ error: 'recurso inválido' })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[ventas/crm]', recurso, msg)
    const faltaTabla = /ventas_(tareas_ia|metas|actividades|campana)/.test(msg) && /does not exist|schema cache/i.test(msg)
    res.status(500).json({ error: faltaTabla ? 'Faltan los patches SQL del CRM (supabase/patches/2026-12-11_*).' : msg })
  }
}

// ---------------------------------------------------------------------------

async function bandeja(req: VercelRequest, res: VercelResponse, user: StaffJwtPayload) {
  const sb = getAgentSupabase()
  if (req.method === 'GET') {
    const todas = txt(req.query.todas) === '1' && esAdmin(user)
    const hoy = hoyAR()
    let q = sb
      .from(TABLA_TAREAS)
      .select('*')
      .in('estado', ['pendiente', 'pospuesta'])
      .order('prioridad', { ascending: false })
      .limit(400)
    if (!todas) q = q.or(`id_vendedor.eq.${user.sub},id_vendedor.is.null`)
    const [lista, hechasHoy, ultima] = await Promise.all([
      q,
      sb
        .from(TABLA_TAREAS)
        .select('id', { count: 'exact', head: true })
        .eq('estado', 'hecha')
        .eq('resuelta_por', user.sub)
        .gte('resuelta_at', new Date(Date.parse(`${hoy}T03:00:00Z`)).toISOString()),
      sb.from(TABLA_TAREAS).select('actualizada_at').order('actualizada_at', { ascending: false }).limit(1)
    ])
    if (lista.error) throw new Error(lista.error.message)
    // Las pospuestas vuelven a la bandeja el día que vencen.
    const visibles = ((lista.data || []) as Array<{ estado: string; posponer_hasta: string | null }>).filter(
      (t) => t.estado === 'pendiente' || (t.posponer_hasta != null && t.posponer_hasta <= hoy)
    )
    res.status(200).json({
      tareas: visibles.slice(0, 300),
      hechas_hoy: hechasHoy.count || 0,
      ultima_actualizacion: ultima.data?.[0]?.actualizada_at || null,
      puede_ver_todas: esAdmin(user)
    })
    return
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const b = body(req)
  const accion = txt(b.accion)

  if (accion === 'generar') {
    // Evita que varios vendedores la regeneren a la vez: como mucho cada 10 minutos.
    const { data: ult } = await sb.from(TABLA_TAREAS).select('actualizada_at').order('actualizada_at', { ascending: false }).limit(1)
    const hace = ult?.[0]?.actualizada_at ? Date.now() - Date.parse(String(ult[0].actualizada_at)) : Infinity
    if (hace < 10 * 60 * 1000 && b.forzar !== true) {
      res.status(200).json({ ok: true, omitido: true, mensaje: 'La bandeja se actualizó hace menos de 10 minutos.' })
      return
    }
    const r = await generarBandeja({ quienId: user.sub })
    res.status(200).json({ ok: true, ...r })
    return
  }

  const id = Number(b.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'id inválido' })
    return
  }
  const { data: tarea, error } = await sb.from(TABLA_TAREAS).select('id,id_vendedor,estado,tipo,titulo,id_cliente,cliente_nombre,ref_tipo,ref_id,ref_numero').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!tarea) {
    res.status(404).json({ error: 'La tarea no existe.' })
    return
  }
  const t = tarea as { id_vendedor: number | null; estado: string; titulo: string; id_cliente: number | null; cliente_nombre: string | null; ref_tipo: string | null; ref_id: number | null; ref_numero: string | null }
  if (t.id_vendedor && t.id_vendedor !== user.sub && !esAdmin(user)) {
    res.status(403).json({ error: 'Esa tarea es de otro vendedor.' })
    return
  }

  if (accion === 'redactar') {
    const n = await redactarPendientes({ quienId: user.sub, ids: [id], max: 1 })
    const { data } = await sb.from(TABLA_TAREAS).select('*').eq('id', id).maybeSingle()
    res.status(200).json({ ok: n > 0, tarea: data })
    return
  }

  if (accion === 'resolver') {
    const estado = txt(b.estado)
    if (!['hecha', 'descartada', 'pospuesta', 'pendiente'].includes(estado)) {
      res.status(400).json({ error: 'estado inválido' })
      return
    }
    const dias = Math.min(Math.max(Number(b.dias) || 1, 1), 30)
    const ahora = new Date().toISOString()
    const patch: Record<string, unknown> =
      estado === 'pospuesta'
        ? { estado, posponer_hasta: new Date(Date.now() + dias * DIA_MS).toISOString().slice(0, 10), actualizada_at: ahora }
        : estado === 'pendiente'
          ? { estado, posponer_hasta: null, resuelta_por: null, resuelta_por_nombre: null, resuelta_at: null, actualizada_at: ahora }
          : { estado, resuelta_por: user.sub, resuelta_por_nombre: user.nombre, resuelta_at: ahora, actualizada_at: ahora }
    if (txt(b.nota)) patch.nota = txt(b.nota).slice(0, 500)
    // Tomar una tarea sin dueño la asigna a quien la resuelve.
    if (!t.id_vendedor && estado !== 'pendiente') {
      patch.id_vendedor = user.sub
      patch.vendedor_nombre = user.nombre
    }
    const { data, error: e2 } = await sb.from(TABLA_TAREAS).update(patch).eq('id', id).select('*').maybeSingle()
    if (e2) throw new Error(e2.message)
    if (estado === 'hecha') {
      await registrarActividad(
        {
          tipo: b.whatsapp === true ? 'whatsapp' : 'tarea',
          descripcion: b.whatsapp === true ? `${t.titulo} — WhatsApp: ${txt(b.nota).slice(0, 300)}` : `${t.titulo}${txt(b.nota) ? ` — ${txt(b.nota)}` : ''}`,
          id_cliente: t.id_cliente,
          cliente_nombre: t.cliente_nombre,
          ref_tipo: t.ref_tipo,
          ref_id: t.ref_id,
          ref_numero: t.ref_numero
        },
        user
      ).catch(() => null)
    }
    res.status(200).json({ ok: true, tarea: data })
    return
  }
  res.status(400).json({ error: 'acción inválida' })
}

// ---------------------------------------------------------------------------

async function metas(req: VercelRequest, res: VercelResponse, user: StaffJwtPayload) {
  const sb = getAgentSupabase()
  if (req.method === 'GET') {
    const periodo = /^\d{4}-\d{2}$/.test(txt(req.query.periodo)) ? txt(req.query.periodo) : hoyAR().slice(0, 7)
    const { data, error } = await sb.from('ventas_metas').select('periodo,id_vendedor,monto_meta').eq('periodo', periodo)
    if (error) throw new Error(error.message)
    res.status(200).json({ periodo, metas: data || [], puede_editar: esAdmin(user) })
    return
  }
  if (req.method !== 'PUT') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  if (!esAdmin(user)) {
    res.status(403).json({ error: 'Solo gerencia o administración cargan metas.' })
    return
  }
  const b = body(req)
  const periodo = txt(b.periodo)
  const monto = Number(b.monto_meta)
  const idVendedor = b.id_vendedor == null || b.id_vendedor === '' ? null : Number(b.id_vendedor)
  if (!/^\d{4}-\d{2}$/.test(periodo) || !(monto >= 0) || (idVendedor != null && !(idVendedor > 0))) {
    res.status(400).json({ error: 'Datos de meta inválidos.' })
    return
  }
  // El índice único usa COALESCE(id_vendedor, 0): se resuelve a mano (borrar + insertar) para cubrir el null.
  let del = sb.from('ventas_metas').delete().eq('periodo', periodo)
  del = idVendedor == null ? del.is('id_vendedor', null) : del.eq('id_vendedor', idVendedor)
  const { error: e1 } = await del
  if (e1) throw new Error(e1.message)
  if (monto > 0) {
    const { error: e2 } = await sb
      .from('ventas_metas')
      .insert({ periodo, id_vendedor: idVendedor, monto_meta: Math.round(monto * 100) / 100, actualizada_por: user.sub, actualizada_at: new Date().toISOString() })
    if (e2) throw new Error(e2.message)
  }
  res.status(200).json({ ok: true })
}

// ---------------------------------------------------------------------------

type Fila = Record<string, unknown>

async function cliente(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const ficha = await construirFicha({ id_cliente: Number(req.query.id_cliente) || null, nombre: txt(req.query.nombre) })
  if (!ficha) {
    res.status(400).json({ error: 'Falta id_cliente o nombre.' })
    return
  }
  // Historial de contactos (si la tabla todavía no existe, la ficha igual se muestra).
  const actividades = await listarActividades({ id_cliente: ficha.cliente.id, nombre: ficha.cliente.nombre }).catch(() => [])
  res.status(200).json({ ...ficha, actividades })
}

export type FichaCliente = NonNullable<Awaited<ReturnType<typeof construirFicha>>>

/** Todo lo de un cliente para la ficha 360 y el resumen de PlotAI. null si no hay id ni nombre. */
export async function construirFicha(q: { id_cliente?: number | null; nombre?: string | null }) {
  const sb = getAgentSupabase()
  let id = Number(q.id_cliente) || 0
  const nombreQ = txt(q.nombre).replace(/[,()*%\\:"']/g, ' ').replace(/\s+/g, ' ').trim()
  let cli: Fila | null = null
  if (id > 0) {
    const { data, error } = await sb.from('clientes').select('id,nombre,apellido,empresa,dni_cuit,telefono,email,direccion,created_at').eq('id', id).maybeSingle()
    if (error) throw new Error(error.message)
    cli = (data as Fila) || null
  } else if (nombreQ.length >= 3) {
    const { data } = await sb
      .from('clientes')
      .select('id,nombre,apellido,empresa,dni_cuit,telefono,email,direccion,created_at')
      .or(`empresa.ilike.${nombreQ},nombre.ilike.${nombreQ}`)
      .limit(2)
    if (data && data.length === 1) cli = data[0] as Fila
  }
  if (cli) id = Number(cli.id)
  const nombre = cli ? [cli.nombre, cli.apellido].map(txt).filter(Boolean).join(' ') || txt(cli.empresa) : nombreQ
  if (!nombre && !id) return null
  const nombreBusq = nombre.replace(/[,()*%\\:"']/g, ' ').trim()
  const cuit = txt(cli?.dni_cuit).replace(/\D/g, '')
  const opCond = [nombreBusq ? `cliente.ilike.%${nombreBusq}%` : '', cuit.length >= 7 ? `dni_cuit.ilike.%${cuit}%` : ''].filter(Boolean).join(',')

  const [ventas, presupuestos, ops, cc, tareas, advertencias] = await Promise.all([
    id
      ? sb.from('ventas').select('id,numero_venta,fecha_venta,valor_total,monto_pagado,estado_pago,metodo_pago,numero_op,nombre_vendedor').eq('id_cliente', id).order('fecha_venta', { ascending: false }).limit(200)
      : Promise.resolve({ data: [], error: null }),
    id
      ? sb.from('presupuestos_ventas').select('id,numero_presupuesto,estado,fecha_creacion,precio_total,nombre_vendedor,motivo_perdida').eq('id_cliente', id).order('fecha_creacion', { ascending: false }).limit(50)
      : sb.from('presupuestos_ventas').select('id,numero_presupuesto,estado,fecha_creacion,precio_total,nombre_vendedor,motivo_perdida').ilike('cliente_nombre', `%${nombreBusq}%`).order('fecha_creacion', { ascending: false }).limit(50),
    opCond
      ? sb.from('ordenes_trabajo').select('id,numero_op,descripcion,estado,fecha_creacion,fecha_entrega,entregado,monto_saldo_pendiente,telefono_cliente').or(opCond).not('eliminada', 'is', true).order('fecha_creacion', { ascending: false }).limit(100)
      : Promise.resolve({ data: [], error: null }),
    id ? sb.from('clientes_cuenta_corriente').select('estado,saldo_actual,limite_credito,score,score_nivel,ultimo_pago_at').eq('id_cliente', id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    sb.from(TABLA_TAREAS).select('id,tipo,titulo,estado,prioridad').in('estado', ['pendiente', 'pospuesta']).ilike('cliente_nombre', `%${nombreBusq.slice(0, 40)}%`).limit(10),
    advertenciasCliente({ id_cliente: id || null, nombre: nombreBusq }).catch(() => [] as string[])
  ])
  for (const r of [ventas, presupuestos, ops, cc, tareas]) if (r.error) throw new Error(r.error.message)

  const vs = (ventas.data || []) as Fila[]
  const ps = (presupuestos.data || []) as Fila[]
  const os = (ops.data || []) as Fila[]
  const vsOk = vs.filter((v) => v.estado_pago !== 'Cancelado')

  // Qué compra: líneas de sus ventas.
  const ids = vsOk.map((v) => Number(v.id)).slice(0, 200)
  const productos = new Map<string, { descripcion: string; veces: number; total: number; ultima: string }>()
  if (ids.length) {
    const { data } = await sb.from('ventas_items').select('id_venta,descripcion,precio_total').in('id_venta', ids)
    const fechaVenta = new Map(vsOk.map((v) => [Number(v.id), txt(v.fecha_venta)]))
    for (const it of (data || []) as Fila[]) {
      const d = txt(it.descripcion)
      if (!d) continue
      const k = d.toLowerCase()
      const e = productos.get(k) || { descripcion: d, veces: 0, total: 0, ultima: '' }
      e.veces += 1
      e.total += Number(it.precio_total) || 0
      const f = fechaVenta.get(Number(it.id_venta)) || ''
      if (f > e.ultima) e.ultima = f
      productos.set(k, e)
    }
  }

  // Frecuencia: fechas de compra (ventas + OP), cada cuánto vuelve y cuándo se lo espera.
  const fechas = [...new Set([...vsOk.map((v) => txt(v.fecha_venta).slice(0, 10)), ...os.map((o) => txt(o.fecha_creacion).slice(0, 10))].filter(Boolean))].sort()
  let cadaDias: number | null = null
  if (fechas.length >= 3) {
    const gaps: number[] = []
    for (let i = 1; i < fechas.length; i++) gaps.push((Date.parse(fechas[i]) - Date.parse(fechas[i - 1])) / DIA_MS)
    gaps.sort((a, b) => a - b)
    cadaDias = Math.round(gaps[Math.floor(gaps.length / 2)])
  }
  const ultima = fechas[fechas.length - 1] || null
  const diasSinComprar = ultima ? Math.floor((Date.now() - Date.parse(ultima)) / DIA_MS) : null
  const proxima = ultima && cadaDias ? new Date(Date.parse(ultima) + cadaDias * DIA_MS).toISOString().slice(0, 10) : null

  const hace365 = new Date(Date.now() - 365 * DIA_MS).toISOString().slice(0, 10)
  const total365 = vsOk.filter((v) => txt(v.fecha_venta) >= hace365).reduce((s, v) => s + (Number(v.valor_total) || 0), 0)
  const deuda = vs
    .filter((v) => v.estado_pago === 'Pendiente' || v.estado_pago === 'Parcial')
    .reduce((s, v) => s + (Number(v.valor_total) || 0) - (Number(v.monto_pagado) || 0), 0)
  const presCerrados = ps.filter((p) => ['convertido', 'rechazado', 'cancelado'].includes(txt(p.estado)))
  const presGanados = presCerrados.filter((p) => p.estado === 'convertido')

  return {
    cliente: cli
      ? { id, nombre, empresa: txt(cli.empresa) || null, dni_cuit: txt(cli.dni_cuit) || null, telefono: txt(cli.telefono) || null, email: txt(cli.email) || null, direccion: txt(cli.direccion) || null, alta: cli.created_at || null }
      : { id: null as number | null, nombre, empresa: null as string | null, dni_cuit: null as string | null, telefono: txt(os[0]?.telefono_cliente) || null, email: null as string | null, direccion: null as string | null, alta: null as unknown },
    resumen: {
      compras_365_dias: Math.round(total365),
      cantidad_ventas: vsOk.length,
      ticket_promedio: vsOk.length ? Math.round(vsOk.reduce((s, v) => s + (Number(v.valor_total) || 0), 0) / vsOk.length) : 0,
      cantidad_op: os.length,
      deuda: Math.round(deuda),
      primera_compra: fechas[0] || null,
      ultima_compra: ultima,
      dias_sin_comprar: diasSinComprar,
      compra_cada_dias: cadaDias,
      proxima_compra_estimada: proxima,
      conversion_presupuestos_pct: presCerrados.length ? Math.round((presGanados.length / presCerrados.length) * 100) : null
    },
    advertencias,
    cuenta_corriente: cc.data || null,
    productos: [...productos.values()].sort((a, b) => b.veces - a.veces || b.total - a.total).slice(0, 8),
    ventas: vs.slice(0, 15),
    presupuestos: ps.slice(0, 15),
    ops: os.slice(0, 15),
    tareas: tareas.data || []
  }
}

// ---------------------------------------------------------------------------

async function actividad(req: VercelRequest, res: VercelResponse, user: StaffJwtPayload) {
  if (req.method === 'GET') {
    const lista = await listarActividades({ id_cliente: Number(req.query.id_cliente) || null, nombre: txt(req.query.nombre) })
    res.status(200).json({ actividades: lista })
    return
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const b = body(req)
  const fila = await registrarActividad(
    {
      tipo: txt(b.tipo),
      descripcion: txt(b.descripcion),
      id_cliente: Number(b.id_cliente) || null,
      cliente_nombre: txt(b.cliente_nombre),
      ref_tipo: txt(b.ref_tipo) || null,
      ref_id: Number(b.ref_id) || null,
      ref_numero: txt(b.ref_numero) || null
    },
    user
  )
  res.status(200).json({ ok: true, actividad: fila })
}

async function resumen(req: VercelRequest, res: VercelResponse, user: StaffJwtPayload) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const b = body(req)
  const ficha = await construirFicha({ id_cliente: Number(b.id_cliente) || null, nombre: txt(b.nombre) })
  if (!ficha) {
    res.status(400).json({ error: 'Falta id_cliente o nombre.' })
    return
  }
  const actividades = await listarActividades({ id_cliente: ficha.cliente.id, nombre: ficha.cliente.nombre }).catch(() => [])
  // Sin teléfonos ni emails para el modelo: no los necesita para resumir.
  const { cliente, ...resto } = ficha
  const r = await resumirClienteIA({ cliente: { nombre: cliente.nombre, empresa: cliente.empresa }, ...resto }, actividades, user.sub)
  res.status(200).json(r)
}

function criterios(b: Record<string, unknown>): CriteriosSegmento {
  const n = (v: unknown) => (v === '' || v == null || !Number.isFinite(Number(v)) ? undefined : Number(v))
  return {
    producto: txt(b.producto).slice(0, 80) || undefined,
    dias_sin_comprar_min: n(b.dias_sin_comprar_min),
    dias_sin_comprar_max: n(b.dias_sin_comprar_max),
    compras_min: n(b.compras_min),
    monto_min_12m: n(b.monto_min_12m),
    excluir_contactados_dias: n(b.excluir_contactados_dias),
    limite: n(b.limite)
  }
}

async function segmento(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const r = await calcularSegmento(criterios(body(req)))
  res.status(200).json(r)
}

async function campanas(req: VercelRequest, res: VercelResponse, user: StaffJwtPayload) {
  if (req.method === 'GET') {
    const id = Number(req.query.id) || 0
    if (id > 0) {
      res.status(200).json({ destinatarios: await destinatariosCampana(id) })
      return
    }
    res.status(200).json({ campanas: await listarCampanas() })
    return
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const b = body(req)
  const accion = txt(b.accion)
  if (accion === 'crear') {
    const r = await crearCampana(
      {
        nombre: txt(b.nombre),
        objetivo: txt(b.objetivo),
        criterios: criterios((b.criterios || {}) as Record<string, unknown>),
        telefonos: Array.isArray(b.telefonos) ? (b.telefonos as unknown[]).map(txt) : undefined
      },
      user
    )
    res.status(200).json({ ok: true, ...r })
    return
  }
  if (accion === 'marcar') {
    const estado = txt(b.estado)
    if (!['enviado', 'descartado', 'pendiente'].includes(estado)) {
      res.status(400).json({ error: 'estado inválido' })
      return
    }
    const d = await marcarDestinatario(Number(b.id), estado as 'enviado' | 'descartado' | 'pendiente', typeof b.mensaje === 'string' ? b.mensaje : null, user)
    res.status(200).json({ ok: true, destinatario: d })
    return
  }
  res.status(400).json({ error: 'acción inválida' })
}
