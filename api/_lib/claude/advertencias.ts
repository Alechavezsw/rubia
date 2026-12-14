import { cfgVarias } from '../configuracion'
import { getAgentSupabase } from './supabase'
import type { AgentContext, AgentTool } from './tools'

/**
 * Advertencias del agente Ventas: chequeos que corren solos cuando busca un cliente o prepara
 * una venta, presupuesto u OP, y el panorama de alertas del día. Nunca bloquean: avisan.
 */

const DIA_MS = 24 * 60 * 60 * 1000
const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const plata = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`
const limpiar = (v: string) => v.replace(/[,()*%\\:"']/g, ' ').replace(/\s+/g, ' ').trim()

export function hoyAR(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
}
function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * DIA_MS).toISOString().slice(0, 10)
}
function diasDesde(iso: unknown): number | null {
  const t = Date.parse(String(iso || ''))
  return Number.isFinite(t) ? Math.floor((Date.now() - t) / DIA_MS) : null
}

/** Estados del tablero en los que la OP ya no está en producción. */
const FUERA_DE_PRODUCCION = ['Almacén de Entrega', 'Entregado o Instalado', 'No Aprobados']
const NO_PRODUCCION_FILTRO = `(${FUERA_DE_PRODUCCION.map((e) => `"${e}"`).join(',')})`

// ---------------------------------------------------------------------------
// Cliente
// ---------------------------------------------------------------------------

/** Deuda, cuenta corriente, OP atrasadas o listas sin retirar y presupuestos abiertos del cliente. */
export async function advertenciasCliente(c: { id_cliente?: number | null; nombre?: string }): Promise<string[]> {
  const sb = getAgentSupabase()
  const cf = await cfgVarias(['advertencias.cc_cerca_limite_pct', 'advertencias.sin_retirar_dias'])
  const ccPct = (Number(cf['advertencias.cc_cerca_limite_pct']) || 85) / 100
  const diasSinRetirar = Number(cf['advertencias.sin_retirar_dias']) || 7
  const id = Number(c.id_cliente) > 0 ? Number(c.id_cliente) : null
  const nombre = limpiar(txt(c.nombre))
  if (!id && nombre.length < 3) return []
  const hoy = hoyAR()
  const out: string[] = []

  const [ventas, cc, ops, pres] = await Promise.all([
    id
      ? sb.from('ventas').select('numero_venta,fecha_venta,valor_total,monto_pagado').eq('id_cliente', id).in('estado_pago', ['Pendiente', 'Parcial']).limit(50)
      : Promise.resolve({ data: [] as unknown[], error: null }),
    id
      ? sb.from('clientes_cuenta_corriente').select('estado,saldo_actual,limite_credito,score_nivel').eq('id_cliente', id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    nombre
      ? sb
          .from('ordenes_trabajo')
          .select('numero_op,estado,fecha_entrega,fecha_ultimo_movimiento')
          .ilike('cliente', `%${nombre}%`)
          .not('entregado', 'is', true)
          .not('eliminada', 'is', true)
          .order('id', { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] as unknown[], error: null }),
    (() => {
      let q = sb
        .from('presupuestos_ventas')
        .select('numero_presupuesto,estado,fecha_creacion,precio_total')
        .in('estado', ['borrador', 'enviado', 'aceptado'])
        .is('id_venta_asociada', null)
        .gte('fecha_creacion', new Date(Date.now() - 45 * DIA_MS).toISOString())
        .order('fecha_creacion', { ascending: false })
        .limit(5)
      q = id ? q.eq('id_cliente', id) : q.ilike('cliente_nombre', `%${nombre}%`)
      return q
    })()
  ])

  const impagas = (ventas.data || []) as Array<Record<string, unknown>>
  if (impagas.length) {
    const saldo = impagas.reduce((s, v) => s + Number(v.valor_total || 0) - (Number(v.monto_pagado) || 0), 0)
    const vieja = Math.max(...impagas.map((v) => diasDesde(v.fecha_venta) ?? 0))
    if (saldo > 0) {
      out.push(`Debe ${plata(saldo)} en ${impagas.length} venta${impagas.length === 1 ? '' : 's'} impaga${impagas.length === 1 ? '' : 's'} (la más vieja, de hace ${vieja} días).`)
    }
  }

  const cuenta = cc.data as Record<string, unknown> | null
  if (cuenta) {
    const saldo = Number(cuenta.saldo_actual) || 0
    const limite = Number(cuenta.limite_credito) || 0
    if (limite > 0 && saldo > limite) out.push(`Pasó su límite de cuenta corriente: saldo ${plata(saldo)} sobre un límite de ${plata(limite)}.`)
    else if (limite > 0 && saldo > limite * ccPct) out.push(`Está cerca de su límite de cuenta corriente (${plata(saldo)} de ${plata(limite)}).`)
    if (cuenta.score_nivel === 'riesgo') out.push('Su score de cuenta corriente está en «riesgo».')
    if (cuenta.estado && cuenta.estado !== 'aprobada') out.push(`Su cuenta corriente está «${String(cuenta.estado)}» (no aprobada).`)
  }

  const abiertas = (ops.data || []) as Array<Record<string, unknown>>
  const atrasadas = abiertas.filter((o) => o.fecha_entrega && String(o.fecha_entrega) < hoy && !FUERA_DE_PRODUCCION.includes(String(o.estado)))
  if (atrasadas.length) {
    const ej = atrasadas.slice(0, 3).map((o) => `OP ${String(o.numero_op)} en ${String(o.estado)}`).join(', ')
    out.push(`Tiene ${atrasadas.length} OP con la entrega vencida (${ej}): puede venir a reclamar.`)
  }
  const sinRetirar = abiertas.filter((o) => o.estado === 'Almacén de Entrega' && (diasDesde(o.fecha_ultimo_movimiento) ?? 0) >= diasSinRetirar)
  if (sinRetirar.length) {
    out.push(`Tiene ${sinRetirar.length} trabajo${sinRetirar.length === 1 ? '' : 's'} terminado${sinRetirar.length === 1 ? '' : 's'} sin retirar (${sinRetirar.slice(0, 3).map((o) => `OP ${String(o.numero_op)}`).join(', ')}): aprovechá para avisarle.`)
  }

  for (const p of ((pres.data || []) as Array<Record<string, unknown>>).slice(0, 2)) {
    out.push(`Ya tiene el presupuesto ${String(p.numero_presupuesto)} (${String(p.estado)}, hace ${diasDesde(p.fecha_creacion)} días, ${plata(Number(p.precio_total))}) sin pasar a venta: ¿es el mismo pedido?`)
  }
  return out
}

// ---------------------------------------------------------------------------
// Líneas de venta o presupuesto
// ---------------------------------------------------------------------------

type LineaChequeo = { descripcion: string; cantidad: number; precio_unitario: number; descuento: number; id_articulo_empresa?: number }

/** Precios por debajo de la lista o de lo que se viene cotizando, líneas en cero y descuentos grandes. */
export async function advertenciasLineas(lineas: LineaChequeo[], lista: string): Promise<string[]> {
  const out: string[] = []
  const cf = await cfgVarias(['advertencias.precio_bajo_lista_pct', 'advertencias.precio_bajo_habitual_pct', 'advertencias.precio_sobre_habitual_pct', 'advertencias.descuento_max_pct'])
  const pct = (k: string, def: number) => {
    const n = Number(cf[k])
    return (Number.isFinite(n) ? n : def) / 100
  }
  const bajoLista = 1 - pct('advertencias.precio_bajo_lista_pct', 10)
  const bajoHabitual = 1 - pct('advertencias.precio_bajo_habitual_pct', 15)
  const sobreHabitual = 1 + pct('advertencias.precio_sobre_habitual_pct', 50)
  const descuentoMax = pct('advertencias.descuento_max_pct', 20)
  const sb = getAgentSupabase()
  const campo = lista === 'lista_2' ? 'precio_lista_2' : 'precio_lista_1'
  const ids = [...new Set(lineas.map((l) => l.id_articulo_empresa).filter((n): n is number => Number(n) > 0))]
  const precios = new Map<number, number>()
  if (ids.length) {
    const { data } = await sb.from('articulos_empresa').select(`id,${campo}`).in('id', ids)
    for (const a of (data || []) as unknown as Array<Record<string, unknown>>) precios.set(Number(a.id), Number(a[campo]) || 0)
  }

  // Lo que se cobró en los últimos 90 días por la misma descripción (presupuestos convertidos).
  const desde = new Date(Date.now() - 90 * DIA_MS).toISOString()
  const historicos = await Promise.all(
    lineas.map(async (l) => {
      // Misma descripción (sin distinguir mayúsculas); se escapan los comodines de ilike.
      const d = txt(l.descripcion).replace(/[\\%_*]/g, (ch) => `\\${ch}`)
      if (d.length < 4) return null
      const { data } = await sb
        .from('presupuestos_ventas_items')
        .select('precio_unitario,presupuestos_ventas!inner(estado,fecha_creacion)')
        .ilike('descripcion', d)
        .eq('presupuestos_ventas.estado', 'convertido')
        .gte('presupuestos_ventas.fecha_creacion', desde)
        .limit(40)
      const vals = ((data || []) as Array<{ precio_unitario: number }>).map((x) => Number(x.precio_unitario)).filter((n) => n > 0).sort((a, b) => a - b)
      return vals.length >= 2 ? vals[Math.floor(vals.length / 2)] : null
    })
  )

  lineas.forEach((l, i) => {
    const n = `«${l.descripcion}»`
    if (!(l.precio_unitario > 0)) {
      out.push(`${n} quedó sin precio.`)
      return
    }
    const deLista = l.id_articulo_empresa ? precios.get(l.id_articulo_empresa) : undefined
    if (deLista && l.precio_unitario < deLista * bajoLista) {
      out.push(`${n} va a ${plata(l.precio_unitario)}, ${Math.round((1 - l.precio_unitario / deLista) * 100)}% debajo de la lista (${plata(deLista)}).`)
    }
    const mediana = historicos[i]
    if (mediana && l.precio_unitario < mediana * bajoHabitual) {
      out.push(`${n} va a ${plata(l.precio_unitario)}; en los últimos 90 días se vendió a ${plata(mediana)} (mediana): ¿precio desactualizado?`)
    } else if (mediana && l.precio_unitario > mediana * sobreHabitual) {
      out.push(`${n} va a ${plata(l.precio_unitario)}, bastante más que lo habitual (${plata(mediana)}): revisá que no sea un error de unidades.`)
    }
    const bruto = l.cantidad * l.precio_unitario
    if (l.descuento > 0 && bruto > 0 && l.descuento / bruto > descuentoMax) out.push(`${n} tiene ${Math.round((l.descuento / bruto) * 100)}% de descuento.`)
  })
  return out
}

// ---------------------------------------------------------------------------
// OP: fecha de entrega y carga de los sectores
// ---------------------------------------------------------------------------

export async function advertenciasOp(fechaEntrega: string, sectores: string[]): Promise<string[]> {
  const out: string[] = []
  const hoy = hoyAR()
  if (fechaEntrega) {
    if (fechaEntrega < hoy) out.push(`La fecha de entrega (${fechaEntrega}) ya pasó.`)
    else if (fechaEntrega === hoy) out.push('La entrega es para hoy: confirmá con producción antes de prometerla.')
    const dia = new Date(`${fechaEntrega}T12:00:00Z`).getUTCDay()
    if (dia === 0) out.push('La fecha de entrega cae domingo.')
  }
  if (!sectores.length) return out
  const sb = getAgentSupabase()
  const hasta = fechaEntrega && fechaEntrega >= hoy ? fechaEntrega : sumarDias(hoy, 3)
  const cargas = await Promise.all(
    sectores.map(async (s) => {
      const [enCola, vencidas] = await Promise.all([
        sb
          .from('ordenes_trabajo')
          .select('id', { count: 'exact', head: true })
          .eq('estado', s)
          .not('entregado', 'is', true)
          .not('eliminada', 'is', true)
          .gte('fecha_entrega', hoy)
          .lte('fecha_entrega', hasta),
        sb
          .from('ordenes_trabajo')
          .select('id', { count: 'exact', head: true })
          .eq('estado', s)
          .not('entregado', 'is', true)
          .not('eliminada', 'is', true)
          .lt('fecha_entrega', hoy)
      ])
      return { s, enCola: enCola.count || 0, vencidas: vencidas.count || 0 }
    })
  )
  for (const c of cargas) {
    if (c.vencidas >= 5) out.push(`${c.s} ya tiene ${c.vencidas} OP con la entrega vencida.`)
    if (c.enCola >= 8) out.push(`${c.s} tiene ${c.enCola} OP para entregar hasta el ${hasta}: la fecha puede quedar justa.`)
  }
  return out
}

// ---------------------------------------------------------------------------
// Panorama del día
// ---------------------------------------------------------------------------

type Alertas = {
  presupuestos_vencen_pronto: unknown[]
  presupuestos_sin_respuesta: { cantidad: number; monto: number; mas_grandes: unknown[] }
  op_entrega_hoy_o_manana: unknown[]
  op_atrasadas_en_produccion: { cantidad: number; ultimas_15_dias: unknown[] }
  terminados_sin_retirar: { cantidad: number; mas_viejos: unknown[] }
  ventas_impagas_30_dias: { cantidad: number; saldo: number; mas_grandes: unknown[] }
}

export async function calcularAlertas(ctx: AgentContext, soloMias: boolean): Promise<Alertas> {
  const sb = getAgentSupabase()
  const diasAlmacen = Number((await cfgVarias(['advertencias.op_almacen_alerta_dias']))['advertencias.op_almacen_alerta_dias']) || 15
  const hoy = hoyAR()
  const manana = sumarDias(hoy, 1)
  const uid = soloMias && ctx.user ? ctx.user.sub : null
  // Las deudas de clientes de toda la empresa solo para gerencia y administración (igual que resumen_ventas).
  const verTodo = ['gerencia', 'administracion'].includes(String(ctx.user?.rol || ''))
  const uidVentas = uid ?? (verTodo ? null : ctx.user?.sub ?? -1)
  const pv = () => {
    const q = sb.from('presupuestos_ventas').select('numero_presupuesto,cliente_nombre,cliente_telefono,precio_total,fecha_creacion,fecha_vencimiento,nombre_vendedor').eq('estado', 'enviado').is('id_venta_asociada', null)
    return uid ? q.eq('id_vendedor', uid) : q
  }
  const otBase = 'numero_op,cliente,estado,fecha_entrega,fecha_ultimo_movimiento,telefono_cliente'

  const [vencen, sinResp, entregas, atrasadasN, atrasadasRec, almacenN, almacen, impagas] = await Promise.all([
    pv().gte('fecha_vencimiento', hoy).lte('fecha_vencimiento', sumarDias(hoy, 3)).order('precio_total', { ascending: false }).limit(10),
    pv()
      .lte('fecha_creacion', new Date(Date.now() - 7 * DIA_MS).toISOString())
      .gte('fecha_creacion', new Date(Date.now() - 60 * DIA_MS).toISOString())
      .order('precio_total', { ascending: false })
      .limit(200),
    sb
      .from('ordenes_trabajo')
      .select(otBase)
      .gte('fecha_entrega', hoy)
      .lte('fecha_entrega', manana)
      .not('entregado', 'is', true)
      .not('eliminada', 'is', true)
      .not('estado', 'in', NO_PRODUCCION_FILTRO)
      .order('fecha_entrega')
      .limit(20),
    sb
      .from('ordenes_trabajo')
      .select('id', { count: 'exact', head: true })
      .lt('fecha_entrega', hoy)
      .not('entregado', 'is', true)
      .not('eliminada', 'is', true)
      .not('estado', 'in', NO_PRODUCCION_FILTRO),
    sb
      .from('ordenes_trabajo')
      .select(otBase)
      .lt('fecha_entrega', hoy)
      .gte('fecha_entrega', sumarDias(hoy, -15))
      .not('entregado', 'is', true)
      .not('eliminada', 'is', true)
      .not('estado', 'in', NO_PRODUCCION_FILTRO)
      .order('fecha_entrega')
      .limit(15),
    sb
      .from('ordenes_trabajo')
      .select('id', { count: 'exact', head: true })
      .eq('estado', 'Almacén de Entrega')
      .not('entregado', 'is', true)
      .not('eliminada', 'is', true)
      .lt('fecha_ultimo_movimiento', new Date(Date.now() - diasAlmacen * DIA_MS).toISOString()),
    sb
      .from('ordenes_trabajo')
      .select(otBase)
      .eq('estado', 'Almacén de Entrega')
      .not('entregado', 'is', true)
      .not('eliminada', 'is', true)
      .lt('fecha_ultimo_movimiento', new Date(Date.now() - diasAlmacen * DIA_MS).toISOString())
      .gte('fecha_ultimo_movimiento', new Date(Date.now() - 120 * DIA_MS).toISOString())
      .order('fecha_ultimo_movimiento')
      .limit(10),
    (() => {
      const q = sb
        .from('ventas')
        .select('numero_venta,cliente_nombre,fecha_venta,valor_total,monto_pagado,nombre_vendedor')
        .in('estado_pago', ['Pendiente', 'Parcial'])
        .lt('fecha_venta', sumarDias(hoy, -30))
        .limit(1000)
      return uidVentas != null ? q.eq('id_vendedor', uidVentas) : q
    })()
  ])
  for (const r of [vencen, sinResp, entregas, atrasadasN, atrasadasRec, almacenN, almacen, impagas]) {
    if (r.error) throw new Error(`Supabase: ${r.error.message}`)
  }

  const sr = (sinResp.data || []) as Array<Record<string, unknown>>
  const imp = ((impagas.data || []) as Array<Record<string, unknown>>)
    .map((v) => ({ ...v, saldo: Number(v.valor_total || 0) - (Number(v.monto_pagado) || 0), dias: diasDesde(v.fecha_venta) }))
    .filter((v) => v.saldo > 0)
    .sort((a, b) => b.saldo - a.saldo)
  return {
    presupuestos_vencen_pronto: vencen.data || [],
    presupuestos_sin_respuesta: {
      cantidad: sr.length,
      monto: Math.round(sr.reduce((s, p) => s + Number(p.precio_total || 0), 0)),
      mas_grandes: sr.slice(0, 8).map((p) => ({ ...p, dias: diasDesde(p.fecha_creacion) }))
    },
    op_entrega_hoy_o_manana: entregas.data || [],
    op_atrasadas_en_produccion: { cantidad: atrasadasN.count || 0, ultimas_15_dias: atrasadasRec.data || [] },
    terminados_sin_retirar: {
      cantidad: almacenN.count || 0,
      mas_viejos: ((almacen.data || []) as Array<Record<string, unknown>>).map((o) => ({ ...o, dias_esperando: diasDesde(o.fecha_ultimo_movimiento) }))
    },
    ventas_impagas_30_dias: { cantidad: imp.length, saldo: Math.round(imp.reduce((s, v) => s + v.saldo, 0)), mas_grandes: imp.slice(0, 8) }
  }
}

export const alertasComerciales: AgentTool = {
  def: {
    name: 'alertas_comerciales',
    description:
      'Panorama de lo que necesita atención hoy: presupuestos que vencen en 3 días, enviados sin respuesta hace más de 7 días, OP que se entregan hoy o mañana, OP atrasadas en producción, trabajos terminados sin retirar hace más de 15 días y ventas impagas de más de 30 días. Usala cuando pregunten «¿qué tengo que hacer hoy?», «¿qué está pendiente?» o al arrancar el día. solo_mios = solo presupuestos y ventas del usuario.',
    input_schema: { type: 'object', properties: { solo_mios: { type: 'boolean' } } }
  },
  async run(input, ctx) {
    return calcularAlertas(ctx, input.solo_mios === true)
  }
}

export const bandejaVentas: AgentTool = {
  def: {
    name: 'bandeja_ventas',
    description:
      'Tareas pendientes de la bandeja de RubiaAI en el CRM (pestaña Seguimiento): presupuestos a seguir, aceptados para pasar a venta, cobranzas, retiros, entregas en riesgo y clientes para reactivar, con el motivo, la acción sugerida y el WhatsApp redactado. Por defecto las del usuario y las sin asignar, ordenadas por prioridad. Usala cuando pregunten «¿qué hago ahora?» o «¿qué tengo pendiente?». Para marcarlas hechas, el usuario usa la pestaña Seguimiento.',
    input_schema: {
      type: 'object',
      properties: {
        tipo: { type: 'string', enum: ['seguimiento_presupuesto', 'convertir_aceptado', 'retiro_pendiente', 'cobranza', 'entrega_en_riesgo', 'reactivar_cliente'] },
        limite: { type: 'integer', minimum: 1, maximum: 30 }
      }
    }
  },
  async run(input, ctx) {
    const hoy = hoyAR()
    let q = getAgentSupabase()
      .from('ventas_tareas_ia')
      .select('tipo,prioridad,titulo,motivo,accion_sugerida,mensaje_whatsapp,cliente_nombre,telefono,ref_numero,monto,vendedor_nombre,estado,posponer_hasta')
      .in('estado', ['pendiente', 'pospuesta'])
      .order('prioridad', { ascending: false })
      .limit(Math.min(Math.max(Number(input.limite) || 12, 1), 30) * 2)
    if (ctx.user) q = q.or(`id_vendedor.eq.${ctx.user.sub},id_vendedor.is.null`)
    if (input.tipo) q = q.eq('tipo', String(input.tipo))
    const { data, error } = await q
    if (error) throw new Error(`Supabase: ${error.message}`)
    const tareas = ((data || []) as Array<Record<string, unknown>>)
      .filter((t) => t.estado === 'pendiente' || (t.posponer_hasta != null && String(t.posponer_hasta) <= hoy))
      .slice(0, Math.min(Math.max(Number(input.limite) || 12, 1), 30))
    return { cantidad: tareas.length, tareas, nota: 'Están en la pestaña Seguimiento de /ventas, con botón de WhatsApp y Hecho/Posponer/Descartar.' }
  }
}

/** Una línea con los números del día para la nota de contexto del primer mensaje. Nunca falla. */
export async function resumenAlertasDelDia(ctx: AgentContext): Promise<string | null> {
  try {
    const a = await calcularAlertas(ctx, false)
    const partes = [
      a.op_entrega_hoy_o_manana.length ? `${a.op_entrega_hoy_o_manana.length} OP se entregan hoy o mañana` : '',
      a.presupuestos_vencen_pronto.length ? `${a.presupuestos_vencen_pronto.length} presupuestos vencen en 3 días` : '',
      a.presupuestos_sin_respuesta.cantidad ? `${a.presupuestos_sin_respuesta.cantidad} presupuestos enviados sin respuesta hace más de 7 días (${plata(a.presupuestos_sin_respuesta.monto)})` : '',
      a.op_atrasadas_en_produccion.ultimas_15_dias.length ? `${a.op_atrasadas_en_produccion.ultimas_15_dias.length} OP se atrasaron en los últimos 15 días` : '',
      a.terminados_sin_retirar.cantidad ? `${a.terminados_sin_retirar.cantidad} trabajos terminados sin retirar hace más de 15 días` : '',
      a.ventas_impagas_30_dias.cantidad ? `${a.ventas_impagas_30_dias.cantidad} ventas impagas de más de 30 días (${plata(a.ventas_impagas_30_dias.saldo)})` : ''
    ].filter(Boolean)
    if (ctx.user) {
      const { count } = await getAgentSupabase()
        .from('ventas_tareas_ia')
        .select('id', { count: 'exact', head: true })
        .eq('estado', 'pendiente')
        .or(`id_vendedor.eq.${ctx.user.sub},id_vendedor.is.null`)
      if (count) partes.unshift(`${count} tareas en la bandeja de RubiaAI (pestaña Seguimiento; usá bandeja_ventas para el detalle)`)
    }
    return partes.length ? `Alertas comerciales de hoy (presupuestos y OP de toda la empresa): ${partes.join('; ')}.` : null
  } catch {
    return null
  }
}
