import { getAgentSupabase } from './supabase'
import type { AgentTool } from './tools'

/**
 * Herramientas de seguimiento comercial del agente Ventas: presupuestos a seguir,
 * WhatsApp, cuenta del cliente, estado de una OP, resumen de ventas y cambio de estado de presupuesto.
 */

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const r2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const DIA_MS = 24 * 60 * 60 * 1000
/** Roles que pueden ver las ventas de toda la empresa; el resto ve solo las propias. */
const VEN_TODO = new Set(['gerencia', 'administracion'])

function hoyAR(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
}
function diasDesde(iso: unknown): number | null {
  const t = Date.parse(String(iso || ''))
  return Number.isFinite(t) ? Math.floor((Date.now() - t) / DIA_MS) : null
}

/**
 * Teléfono argentino a formato internacional de WhatsApp (54 9 + área + número).
 * Saca el 0 de larga distancia y el 15 de celulares cuando se puede deducir.
 */
export function telefonoWhatsApp(raw: unknown): string | null {
  const texto = String(raw || '')
  // Campos con dos números («2644 12-3456 / 2644 65-4321»): vale el primero que sirva.
  const partes = texto.split(/[\/,;|]|\s{2,}|-\s+|\s+-|\by\b|\bo\b/i).filter((x) => /\d/.test(x))
  if (partes.length > 1) {
    for (const parte of partes) {
      const tel = telefonoWhatsApp(parte)
      if (tel) return tel
    }
    return null
  }
  let d = texto.replace(/\D/g, '')
  if (!d) return null
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('549')) return d.length >= 12 ? d : null
  if (d.startsWith('54')) d = d.slice(2)
  if (d.startsWith('0')) d = d.slice(1)
  // 264 15 4xxxxxx → 264 4xxxxxx (San Juan y códigos de 3 dígitos); 11 15 xxxxxxxx (AMBA).
  if (d.length === 12 && d.slice(3, 5) === '15') d = d.slice(0, 3) + d.slice(5)
  else if (d.length === 12 && d.slice(2, 4) === '15') d = d.slice(0, 2) + d.slice(4)
  else if (d.length === 12 && d.slice(4, 6) === '15') d = d.slice(0, 4) + d.slice(6)
  // Número local sin característica (7 dígitos, o 9 con 15): se asume San Juan (264).
  if (d.length === 9 && d.startsWith('15')) d = '264' + d.slice(2)
  else if (d.length === 7) d = '264' + d
  return d.length === 10 ? `549${d}` : null
}

export const linkWhatsApp: AgentTool = {
  def: {
    name: 'link_whatsapp',
    description:
      'Arma un link de WhatsApp (wa.me) con un mensaje ya escrito para un cliente, a partir de su teléfono. Normaliza números argentinos (saca 0 y 15, asume San Juan si falta la característica). Mostralo al usuario como [Abrir WhatsApp](url): no se envía nada solo, el usuario lo abre y manda desde su WhatsApp.',
    input_schema: {
      type: 'object',
      properties: {
        telefono: { type: 'string' },
        mensaje: { type: 'string', description: 'Texto del mensaje, cordial y breve, en nombre de Rubia Motors.' }
      },
      required: ['telefono', 'mensaje']
    }
  },
  async run(input) {
    const tel = telefonoWhatsApp(input.telefono)
    if (!tel) throw new Error(`No pude interpretar el teléfono "${txt(input.telefono)}" como número argentino. Pedile al usuario el celular con característica.`)
    const mensaje = txt(input.mensaje).slice(0, 1500)
    if (!mensaje) throw new Error('Falta el mensaje.')
    return { telefono_whatsapp: `+${tel}`, url: `https://wa.me/${tel}?text=${encodeURIComponent(mensaje).replace(/[()'!*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`)}` }
  }
}

// ---------------------------------------------------------------------------

export const presupuestosASeguir: AgentTool = {
  def: {
    name: 'presupuestos_a_seguir',
    description:
      'Lista presupuestos enviados (o aceptados) que todavía no se convirtieron en venta, con días desde el envío, monto, vendedor y teléfono del cliente, ordenados por monto. Sirve para armar la lista de llamados o mensajes de seguimiento del día. solo_mios = solo los del usuario que pregunta.',
    input_schema: {
      type: 'object',
      properties: {
        dias_minimos: { type: 'integer', minimum: 0, description: 'Días mínimos desde el envío (por defecto 2).' },
        dias_maximos: { type: 'integer', minimum: 1, description: 'Ignora los más viejos que esto (por defecto 60).' },
        monto_minimo: { type: 'number', minimum: 0 },
        solo_mios: { type: 'boolean' },
        incluir_aceptados: { type: 'boolean', description: 'Sumar los aceptados que no pasaron a venta (por defecto sí).' },
        limite: { type: 'integer', minimum: 1, maximum: 50 }
      }
    }
  },
  async run(input, ctx) {
    const min = Math.max(0, Number(input.dias_minimos ?? 2))
    const max = Math.max(min + 1, Number(input.dias_maximos ?? 60))
    const limite = Math.min(Math.max(Number(input.limite) || 20, 1), 50)
    const desde = new Date(Date.now() - max * DIA_MS).toISOString()
    const hasta = new Date(Date.now() - min * DIA_MS).toISOString()
    const estados = input.incluir_aceptados === false ? ['enviado'] : ['enviado', 'aceptado']

    let q = getAgentSupabase()
      .from('presupuestos_ventas')
      .select('numero_presupuesto,estado,fecha_creacion,fecha_envio,fecha_vencimiento,precio_total,cliente_nombre,cliente_empresa,cliente_telefono,cliente_email,id_cliente,nombre_vendedor,id_vendedor,id_venta_asociada')
      .in('estado', estados)
      .is('id_venta_asociada', null)
      .gte('fecha_creacion', desde)
      .lte('fecha_creacion', hasta)
      .order('precio_total', { ascending: false })
      .limit(limite)
    if (Number(input.monto_minimo) > 0) q = q.gte('precio_total', Number(input.monto_minimo))
    if (input.solo_mios && ctx.user) q = q.eq('id_vendedor', ctx.user.sub)
    const { data, error } = await q
    if (error) throw new Error(`Supabase: ${error.message}`)
    const hoy = hoyAR()
    const filas = (data || []).map((p) => {
      const r = p as Record<string, unknown>
      return {
        numero: r.numero_presupuesto,
        estado: r.estado,
        cliente: r.cliente_empresa ? `${txt(r.cliente_nombre)} (${txt(r.cliente_empresa)})` : r.cliente_nombre,
        id_cliente: r.id_cliente,
        telefono: r.cliente_telefono || null,
        tiene_whatsapp: Boolean(telefonoWhatsApp(r.cliente_telefono)),
        email: r.cliente_email || null,
        total: Number(r.precio_total),
        dias_desde_envio: diasDesde(r.fecha_envio || r.fecha_creacion),
        vencido: Boolean(r.fecha_vencimiento && String(r.fecha_vencimiento) < hoy),
        vendedor: r.nombre_vendedor
      }
    })
    return {
      cantidad: filas.length,
      total: r2(filas.reduce((s, f) => s + f.total, 0)),
      presupuestos: filas,
      nota: 'Para escribirle a uno, usá link_whatsapp con un mensaje que nombre el número de presupuesto.'
    }
  }
}

// ---------------------------------------------------------------------------

export const cuentaCliente: AgentTool = {
  def: {
    name: 'cuenta_cliente',
    description:
      'Situación comercial de un cliente: ventas impagas o parciales (con saldo), OP en curso con saldo pendiente, cuenta corriente (saldo, límite de crédito, score, estado del alta) y presupuestos abiertos. Usala antes de vender a cuenta corriente o cuando pregunten si un cliente debe algo. Pasá id_cliente (de buscar_cliente).',
    input_schema: {
      type: 'object',
      properties: { id_cliente: { type: 'integer' } },
      required: ['id_cliente']
    }
  },
  async run(input) {
    const id = Number(input.id_cliente)
    if (!Number.isInteger(id) || id <= 0) throw new Error('id_cliente inválido.')
    const sb = getAgentSupabase()
    const { data: cli, error } = await sb.from('clientes').select('id,nombre,apellido,empresa,dni_cuit,telefono').eq('id', id).maybeSingle()
    if (error) throw new Error(`Supabase: ${error.message}`)
    if (!cli) throw new Error(`No existe el cliente #${id}.`)
    const c = cli as Record<string, unknown>
    const nombre = [c.nombre, c.apellido].map(txt).filter(Boolean).join(' ')
    const cuit = String(c.dni_cuit || '').replace(/\D/g, '')

    const opCond = [nombre ? `cliente.ilike.%${nombre.replace(/[,()*%\\:"']/g, ' ')}%` : '', cuit.length >= 7 ? `dni_cuit.ilike.%${cuit}%` : ''].filter(Boolean)
    const [ventas, cc, pres, ops] = await Promise.all([
      sb
        .from('ventas')
        .select('numero_venta,fecha_venta,valor_total,monto_pagado,estado_pago,metodo_pago,numero_op')
        .eq('id_cliente', id)
        .in('estado_pago', ['Pendiente', 'Parcial'])
        .order('fecha_venta', { ascending: true })
        .limit(30),
      sb
        .from('clientes_cuenta_corriente')
        .select('estado,alta_completa,saldo_actual,limite_credito,score,score_nivel,ultimo_pago_at,dias_gracia')
        .eq('id_cliente', id)
        .maybeSingle(),
      sb
        .from('presupuestos_ventas')
        .select('numero_presupuesto,estado,fecha_creacion,precio_total')
        .eq('id_cliente', id)
        .in('estado', ['borrador', 'enviado', 'aceptado'])
        .is('id_venta_asociada', null)
        .order('fecha_creacion', { ascending: false })
        .limit(10),
      opCond.length
        ? sb
            .from('ordenes_trabajo')
            .select('numero_op,estado,fecha_entrega,monto_saldo_pendiente,sin_pago,marcada_pagada,pago_cuenta_corriente')
            .or(opCond.join(','))
            .not('eliminada', 'is', true)
            .not('entregado', 'is', true)
            .order('id', { ascending: false })
            .limit(20)
        : Promise.resolve({ data: [], error: null })
    ])
    for (const r of [ventas, cc, pres, ops]) if (r.error) throw new Error(`Supabase: ${r.error.message}`)

    const impagas = (ventas.data || []).map((v) => {
      const r = v as Record<string, unknown>
      const saldo = r2(Number(r.valor_total) - (Number(r.monto_pagado) || 0))
      return { numero: r.numero_venta, fecha: r.fecha_venta, total: Number(r.valor_total), pagado: Number(r.monto_pagado) || 0, saldo, estado: r.estado_pago, metodo: r.metodo_pago, op: r.numero_op, dias: diasDesde(r.fecha_venta) }
    })
    const opsSaldo = (ops.data || [])
      .map((o) => o as Record<string, unknown>)
      .filter((o) => Number(o.monto_saldo_pendiente) > 0)
      .map((o) => ({ numero_op: o.numero_op, estado: o.estado, fecha_entrega: o.fecha_entrega, saldo: Number(o.monto_saldo_pendiente), cuenta_corriente: Boolean(o.pago_cuenta_corriente) }))
    return {
      cliente: { id, nombre, empresa: c.empresa || null },
      deuda_ventas: r2(impagas.reduce((s, v) => s + v.saldo, 0)),
      ventas_impagas: impagas,
      saldo_en_op_en_curso: r2(opsSaldo.reduce((s, o) => s + o.saldo, 0)),
      op_en_curso_con_saldo: opsSaldo,
      op_en_curso: (ops.data || []).length,
      cuenta_corriente: cc.data || 'Sin cuenta corriente',
      presupuestos_abiertos: pres.data || []
    }
  }
}

// ---------------------------------------------------------------------------

export const estadoOp: AgentTool = {
  def: {
    name: 'estado_op',
    description:
      'Estado de una orden de trabajo por número de OP: en qué sector está, desde cuándo, fecha de entrega (y si está atrasada), si se entregó, saldo pendiente y los últimos movimientos del tablero. El sector «Claude» es la columna de entrada de las ventas cargadas por el asistente externo (etiqueta AI): todavía no están en producción. Para buscar OP por cliente usá consultar_tabla en ordenes_trabajo.',
    input_schema: {
      type: 'object',
      properties: { numero_op: { type: 'string' } },
      required: ['numero_op']
    }
  },
  async run(input) {
    const numero = txt(input.numero_op).replace(/^op\s*/i, '')
    if (!numero) throw new Error('Falta el número de OP.')
    const sb = getAgentSupabase()
    const { data, error } = await sb
      .from('ordenes_trabajo')
      .select(
        'id,numero_op,cliente,descripcion,estado,sectores,sector_inicial,prioridad,fecha_creacion,fecha_entrega,hora_estimada,fecha_ultimo_movimiento,entregado,entregado_a,fecha_entrega_efectiva,monto_saldo_pendiente,marcada_pagada,sin_pago,pago_cuenta_corriente,en_reclamo,op_bloqueada,usuario_trabajando_nombre,eliminada'
      )
      .eq('numero_op', numero)
      .limit(5)
    if (error) throw new Error(`Supabase: ${error.message}`)
    const lista = (data || []) as Array<Record<string, unknown>>
    if (!lista.length) throw new Error(`No encontré la OP ${numero}.`)
    const hoy = hoyAR()
    const salida = await Promise.all(
      lista.map(async (o) => {
        const { data: hist } = await sb
          .from('historial_movimientos')
          .select('timestamp,nombre_usuario,estado_anterior,estado_nuevo,comentario')
          .eq('id_orden', Number(o.id))
          .order('timestamp', { ascending: false })
          .limit(6)
        const entrega = String(o.fecha_entrega || '')
        return {
          ...o,
          atrasada: Boolean(entrega && !o.entregado && entrega < hoy),
          dias_en_estado_actual: diasDesde(o.fecha_ultimo_movimiento),
          ultimos_movimientos: hist || []
        }
      })
    )
    return salida.length === 1 ? salida[0] : { nota: 'Hay más de una ficha con ese número (espejos por sector).', fichas: salida }
  }
}

// ---------------------------------------------------------------------------

export const resumenVentas: AgentTool = {
  def: {
    name: 'resumen_ventas',
    description:
      'Resumen comercial de un período: total vendido (sin canceladas), cantidad, ticket promedio, cobrado vs pendiente, mejores clientes y productos, y presupuestos hechos vs convertidos (tasa de conversión). Por defecto el mes en curso. solo_mios = solo las ventas y presupuestos del usuario que pregunta. Gerencia y administración ven toda la empresa; el resto, solo lo suyo (decilo si piden de todos).',
    input_schema: {
      type: 'object',
      properties: {
        desde: { type: 'string', description: 'YYYY-MM-DD' },
        hasta: { type: 'string', description: 'YYYY-MM-DD (inclusive)' },
        solo_mios: { type: 'boolean' },
        vendedor: { type: 'string', description: 'Nombre del vendedor (texto parcial).' }
      }
    }
  },
  async run(input, ctx) {
    if (!VEN_TODO.has(String(ctx.user?.rol || ''))) {
      if (!ctx.user) throw new Error('Sin usuario: no puedo armar el resumen.')
      input = { ...input, solo_mios: true, vendedor: '' }
    }
    const hoy = hoyAR()
    const desde = FECHA.test(txt(input.desde)) ? txt(input.desde) : `${hoy.slice(0, 8)}01`
    const hasta = FECHA.test(txt(input.hasta)) ? txt(input.hasta) : hoy
    const sb = getAgentSupabase()
    const vendedor = txt(input.vendedor).replace(/[,()*%\\:"']/g, ' ')

    let vq = sb
      .from('ventas')
      .select('id,valor_total,monto_pagado,estado_pago,cliente_nombre,id_cliente,nombre_vendedor')
      .gte('fecha_venta', desde)
      .lte('fecha_venta', hasta)
      .neq('estado_pago', 'Cancelado')
      .limit(10000)
    let pq = sb
      .from('presupuestos_ventas')
      .select('estado,precio_total,nombre_vendedor')
      .gte('fecha_creacion', `${desde}T00:00:00-03:00`)
      .lte('fecha_creacion', `${hasta}T23:59:59-03:00`)
      .limit(10000)
    if (input.solo_mios && ctx.user) {
      vq = vq.eq('id_vendedor', ctx.user.sub)
      pq = pq.eq('id_vendedor', ctx.user.sub)
    } else if (vendedor) {
      vq = vq.ilike('nombre_vendedor', `%${vendedor}%`)
      pq = pq.ilike('nombre_vendedor', `%${vendedor}%`)
    }
    const [vr, pr] = await Promise.all([vq, pq])
    if (vr.error) throw new Error(`Supabase: ${vr.error.message}`)
    if (pr.error) throw new Error(`Supabase: ${pr.error.message}`)
    const ventas = (vr.data || []) as Array<Record<string, unknown>>
    const pres = (pr.data || []) as Array<Record<string, unknown>>

    const total = ventas.reduce((s, v) => s + Number(v.valor_total || 0), 0)
    const pendiente = ventas
      .filter((v) => v.estado_pago === 'Pendiente' || v.estado_pago === 'Parcial')
      .reduce((s, v) => s + Number(v.valor_total || 0) - (Number(v.monto_pagado) || 0), 0)
    const top = <K extends string>(rows: Array<Record<string, unknown>>, key: K, val: (r: Record<string, unknown>) => number) => {
      const m = new Map<string, { total: number; cantidad: number }>()
      for (const r of rows) {
        const k = txt(r[key]) || '(sin dato)'
        const e = m.get(k) || { total: 0, cantidad: 0 }
        e.total += val(r)
        e.cantidad += 1
        m.set(k, e)
      }
      return [...m.entries()].map(([nombre, e]) => ({ nombre, total: r2(e.total), cantidad: e.cantidad })).sort((a, b) => b.total - a.total)
    }

    // Productos: líneas de las ventas del período (por tandas para no exceder la URL).
    const ids = ventas.map((v) => Number(v.id))
    const lineas: Array<Record<string, unknown>> = []
    for (let i = 0; i < ids.length && i < 3000; i += 300) {
      const { data, error } = await sb.from('ventas_items').select('descripcion,cantidad,precio_total').in('id_venta', ids.slice(i, i + 300))
      if (error) throw new Error(`Supabase: ${error.message}`)
      lineas.push(...((data || []) as Array<Record<string, unknown>>))
    }

    const presConvertidos = pres.filter((p) => p.estado === 'convertido')
    return {
      periodo: { desde, hasta },
      filtro: input.solo_mios ? 'mis ventas' : vendedor ? `vendedor: ${vendedor}` : 'todas',
      ventas: {
        cantidad: ventas.length,
        total: r2(total),
        ticket_promedio: ventas.length ? r2(total / ventas.length) : 0,
        pendiente_de_cobro: r2(pendiente)
      },
      presupuestos: {
        hechos: pres.length,
        convertidos: presConvertidos.length,
        tasa_conversion_pct: pres.length ? Math.round((presConvertidos.length / pres.length) * 1000) / 10 : null,
        monto_presupuestado: r2(pres.reduce((s, p) => s + Number(p.precio_total || 0), 0)),
        monto_convertido: r2(presConvertidos.reduce((s, p) => s + Number(p.precio_total || 0), 0))
      },
      por_vendedor: input.solo_mios ? undefined : top(ventas, 'nombre_vendedor', (r) => Number(r.valor_total || 0)).slice(0, 10),
      mejores_clientes: top(ventas, 'cliente_nombre', (r) => Number(r.valor_total || 0)).slice(0, 10),
      productos_mas_vendidos: top(lineas, 'descripcion', (r) => Number(r.precio_total || 0)).slice(0, 10)
    }
  }
}

// ---------------------------------------------------------------------------

const ESTADOS_PRESUPUESTO = ['enviado', 'aceptado', 'rechazado', 'cancelado'] as const

export const cambiarEstadoPresupuesto: AgentTool = {
  confirm: true,
  def: {
    name: 'cambiar_estado_presupuesto',
    description:
      'Propone cambiar el estado de un presupuesto de venta (enviado, aceptado, rechazado o cancelado), por ejemplo cuando el cliente respondió. Queda pendiente hasta que el usuario lo confirme en pantalla y se registra en la auditoría con su nombre. Para pasarlo a venta no uses esto: usá preparar_venta.',
    input_schema: {
      type: 'object',
      properties: {
        numero_presupuesto: { type: 'string' },
        estado: { type: 'string', enum: [...ESTADOS_PRESUPUESTO] },
        motivo: { type: 'string', description: 'Por qué cambia. Si se pierde o cancela: Precio, Plazo de entrega, Eligió otro proveedor, No respondió, Se cayó el proyecto, Lo resolvió por su cuenta u Otro, con detalle si lo hay (ej. "Precio: le cotizaron 20% menos").' }
      },
      required: ['numero_presupuesto', 'estado']
    }
  },
  describe(input) {
    const motivo = txt(input.motivo) ? ` · ${txt(input.motivo)}` : ''
    return `Pasar ${txt(input.numero_presupuesto)} a «${txt(input.estado)}»${motivo}`
  },
  async run(input, ctx) {
    const estado = txt(input.estado) as (typeof ESTADOS_PRESUPUESTO)[number]
    if (!ESTADOS_PRESUPUESTO.includes(estado)) throw new Error(`Estado inválido: ${estado}`)
    const sb = getAgentSupabase()
    const { data: p, error } = await sb
      .from('presupuestos_ventas')
      .select('id,estado,numero_presupuesto')
      .eq('numero_presupuesto', txt(input.numero_presupuesto))
      .maybeSingle()
    if (error) throw new Error(`Supabase: ${error.message}`)
    if (!p) throw new Error(`No existe el presupuesto ${txt(input.numero_presupuesto)}.`)
    const actual = String((p as { estado: string }).estado)
    if (actual === 'convertido') throw new Error('Ese presupuesto ya se convirtió en venta: no se cambia desde acá.')
    if (actual === estado) return { ok: true, resumen: `Ya estaba en «${estado}».` }
    const { data, error: e2 } = await sb.rpc('actualizar_estado_presupuesto_venta', {
      p_id_presupuesto: Number((p as { id: number }).id),
      p_estado: estado,
      p_observaciones_internas: null,
      p_actor_id: ctx.user?.sub ?? null,
      p_actor_nombre: ctx.user?.nombre ?? null,
      p_motivo: txt(input.motivo) || 'Cambio desde RubiaAI'
    })
    if (e2) throw new Error(`Supabase: ${e2.message}`)
    if (Array.isArray(data) ? !data.length : !data) throw new Error('No se pudo actualizar el presupuesto.')
    if ((estado === 'rechazado' || estado === 'cancelado') && txt(input.motivo)) {
      await sb.from('presupuestos_ventas').update({ motivo_perdida: txt(input.motivo).slice(0, 300) }).eq('id', Number((p as { id: number }).id))
    }
    return { ok: true, resumen: `${txt(input.numero_presupuesto)}: ${actual} → ${estado}` }
  }
}
