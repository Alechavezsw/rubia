import { getAgentSupabase } from './supabase'
import type { AgentContext, AgentTool, TableCatalog } from './tools'

/**
 * Herramientas del agente «Portal de Clientes»: lee la bandeja del portal (lo que espera
 * respuesta del staff), muestra pedidos, presupuestos y clientes del portal, y propone
 * respuestas y cambios de estado que el usuario confirma en pantalla. Cada respuesta o
 * cambio le llega al cliente como aviso en su portal (triggers 2026-12-11_portal_avisos_automaticos.sql).
 */

export const TABLAS_PORTAL: TableCatalog = {
  pedidos_clientes: 'Pedidos y compras hechos en el portal (estado, tipo_intencion compra/cotizacion, total, OP asociada).',
  pedidos_clientes_items: 'Líneas de cada pedido del portal (artículo, cantidad, precio, descripción personalizada).',
  presupuestos_clientes: 'Presupuestos que arman los clientes en el portal (estado borrador/enviado/aceptado/rechazado/convertido).',
  presupuestos_clientes_items: 'Líneas de cada presupuesto del portal.',
  mensajes_pedidos_clientes: 'Mensajes de cada pedido (es_del_cliente true = escribió el cliente; leido = ya lo vio la otra parte).',
  notificaciones_clientes: 'Avisos que le llegan al cliente en su portal.',
  cliente_solicitudes_registro: 'Pedidos de acceso al portal (estado pendiente/procesada/descartada).',
  clientes: 'Clientes (es_cliente_web = tiene acceso al portal).',
  articulos_empresa: 'Catálogo de productos y servicios con precios de lista.',
  ordenes_trabajo: 'Órdenes de trabajo / OP (para seguir un pedido ya convertido).'
}

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const DIA_MS = 24 * 60 * 60 * 1000
const ESTADOS_ABIERTOS = ['pendiente', 'en_revision', 'aprobado']

function diasDesde(iso: unknown): number | null {
  const t = Date.parse(String(iso || ''))
  return Number.isFinite(t) ? Math.floor((Date.now() - t) / DIA_MS) : null
}

type ClienteMin = { id: number; nombre: string | null; apellido: string | null; empresa: string | null; telefono: string | null; email: string | null }

function nombreCliente(c: ClienteMin | undefined, id: number): string {
  if (!c) return `Cliente #${id}`
  const persona = [c.nombre, c.apellido].map((x) => (x ?? '').trim()).filter(Boolean).join(' ')
  if (c.empresa && persona) return `${persona} (${c.empresa})`
  return persona || c.empresa || `Cliente #${id}`
}

async function clientesPorId(ids: number[]): Promise<Map<number, ClienteMin>> {
  const unicos = [...new Set(ids.filter((x) => Number.isInteger(x)))]
  const mapa = new Map<number, ClienteMin>()
  if (!unicos.length) return mapa
  const { data, error } = await getAgentSupabase()
    .from('clientes')
    .select('id,nombre,apellido,empresa,telefono,email')
    .in('id', unicos)
  if (error) throw new Error(`Supabase: ${error.message}`)
  for (const c of (data || []) as ClienteMin[]) mapa.set(c.id, c)
  return mapa
}

const linkPedido = (id: number) => `/clientes-web/pedidos/${id}/detalle`
const linkPresupuesto = (id: number) => `/clientes-web/presupuestos/${id}`

/** Identifica un pedido por id o por número (PED-2026-0001). */
async function buscarPedido(input: Record<string, unknown>) {
  const sb = getAgentSupabase()
  const id = Number(input.id_pedido)
  const numero = txt(input.numero_pedido)
  let q = sb.from('pedidos_clientes').select('*')
  if (Number.isInteger(id) && id > 0) q = q.eq('id', id)
  else if (numero) q = q.eq('numero_pedido', numero)
  else throw new Error('Pasá id_pedido o numero_pedido.')
  const { data, error } = await q.maybeSingle()
  if (error) throw new Error(`Supabase: ${error.message}`)
  if (!data) throw new Error('No existe ese pedido del portal.')
  return data as Record<string, unknown> & { id: number; id_cliente: number; estado: string; numero_pedido: string | null }
}

async function buscarPresupuesto(input: Record<string, unknown>) {
  const sb = getAgentSupabase()
  const id = Number(input.id_presupuesto)
  const numero = txt(input.numero_presupuesto)
  let q = sb.from('presupuestos_clientes').select('*')
  if (Number.isInteger(id) && id > 0) q = q.eq('id', id)
  else if (numero) q = q.eq('numero_presupuesto', numero)
  else throw new Error('Pasá id_presupuesto o numero_presupuesto.')
  const { data, error } = await q.maybeSingle()
  if (error) throw new Error(`Supabase: ${error.message}`)
  if (!data) throw new Error('No existe ese presupuesto del portal.')
  return data as Record<string, unknown> & { id: number; id_cliente: number; estado: string; numero_presupuesto: string | null }
}

// ---------------------------------------------------------------------------
// Bandeja
// ---------------------------------------------------------------------------

type ItemBandeja = {
  tipo: 'mensaje' | 'compra' | 'pedido' | 'presupuesto' | 'alta'
  que: string
  cliente: string
  id_cliente: number | null
  espera_dias: number | null
  monto?: number | null
  ultimo_mensaje_del_cliente?: string
  link: string
}

export async function calcularBandejaPortal(): Promise<ItemBandeja[]> {
  const sb = getAgentSupabase()
  const [msgs, pedidos, presupuestos, altas] = await Promise.all([
    sb.from('mensajes_pedidos_clientes').select('id_pedido_cliente,id_cliente,mensaje,fecha_creacion').eq('es_del_cliente', true).eq('leido', false).order('fecha_creacion', { ascending: true }).limit(500),
    sb.from('pedidos_clientes').select('id,id_cliente,numero_pedido,estado,tipo_intencion,precio_total,fecha_pedido,es_urgente').in('estado', ESTADOS_ABIERTOS).order('fecha_pedido', { ascending: true }).limit(200),
    sb.from('presupuestos_clientes').select('id,id_cliente,numero_presupuesto,precio_total,fecha_envio,created_at').eq('estado', 'enviado').order('fecha_envio', { ascending: true }).limit(200),
    sb.from('cliente_solicitudes_registro').select('id,nombre,email,telefono,es_cliente_existente,created_at').eq('estado', 'pendiente').order('created_at', { ascending: true }).limit(100)
  ])
  const err = msgs.error || pedidos.error || presupuestos.error || altas.error
  if (err) throw new Error(`Supabase: ${err.message}`)

  const listaMsgs = (msgs.data || []) as Array<{ id_pedido_cliente: number; id_cliente: number; mensaje: string; fecha_creacion: string }>
  const listaPed = (pedidos.data || []) as Array<{ id: number; id_cliente: number; numero_pedido: string | null; estado: string; tipo_intencion: string | null; precio_total: number | null; fecha_pedido: string; es_urgente: boolean | null }>
  const listaPres = (presupuestos.data || []) as Array<{ id: number; id_cliente: number; numero_presupuesto: string | null; precio_total: number | null; fecha_envio: string | null; created_at: string }>

  const numeros = new Map<number, string | null>(listaPed.map((p) => [p.id, p.numero_pedido]))
  const faltan = [...new Set(listaMsgs.map((m) => m.id_pedido_cliente))].filter((id) => !numeros.has(id))
  if (faltan.length) {
    const { data } = await sb.from('pedidos_clientes').select('id,numero_pedido').in('id', faltan)
    for (const p of (data || []) as Array<{ id: number; numero_pedido: string | null }>) numeros.set(p.id, p.numero_pedido)
  }
  const clientes = await clientesPorId([...listaMsgs.map((m) => m.id_cliente), ...listaPed.map((p) => p.id_cliente), ...listaPres.map((p) => p.id_cliente)])

  const items: ItemBandeja[] = []
  const porPedido = new Map<number, typeof listaMsgs>()
  for (const m of listaMsgs) porPedido.set(m.id_pedido_cliente, [...(porPedido.get(m.id_pedido_cliente) ?? []), m])
  for (const [idPedido, arr] of porPedido) {
    const ultimo = arr[arr.length - 1]
    items.push({
      tipo: 'mensaje',
      que: `${arr.length} mensaje(s) sin responder en el pedido ${numeros.get(idPedido) ?? '#' + idPedido} (id_pedido ${idPedido})`,
      cliente: nombreCliente(clientes.get(ultimo.id_cliente), ultimo.id_cliente),
      id_cliente: ultimo.id_cliente,
      espera_dias: diasDesde(arr[0].fecha_creacion),
      ultimo_mensaje_del_cliente: ultimo.mensaje.slice(0, 400),
      link: linkPedido(idPedido)
    })
  }
  for (const p of listaPed) {
    const compra = p.tipo_intencion === 'compra'
    items.push({
      tipo: compra ? 'compra' : 'pedido',
      que: `${compra ? 'Compra' : 'Pedido de cotización'} ${p.numero_pedido ?? '#' + p.id} (id_pedido ${p.id}) en estado ${p.estado}${p.es_urgente ? ', URGENTE' : ''}`,
      cliente: nombreCliente(clientes.get(p.id_cliente), p.id_cliente),
      id_cliente: p.id_cliente,
      espera_dias: diasDesde(p.fecha_pedido),
      monto: p.precio_total,
      link: linkPedido(p.id)
    })
  }
  for (const p of listaPres) {
    items.push({
      tipo: 'presupuesto',
      que: `Presupuesto ${p.numero_presupuesto ?? '#' + p.id} (id_presupuesto ${p.id}) enviado, espera respuesta`,
      cliente: nombreCliente(clientes.get(p.id_cliente), p.id_cliente),
      id_cliente: p.id_cliente,
      espera_dias: diasDesde(p.fecha_envio ?? p.created_at),
      monto: p.precio_total,
      link: linkPresupuesto(p.id)
    })
  }
  for (const s of (altas.data || []) as Array<{ nombre: string; email: string | null; telefono: string | null; es_cliente_existente: boolean | null; created_at: string }>) {
    items.push({
      tipo: 'alta',
      que: `Pide acceso al portal${s.es_cliente_existente ? ' (dice que ya es cliente)' : ''}${s.email ? `, email ${s.email}` : ''}${s.telefono ? `, tel. ${s.telefono}` : ''}`,
      cliente: s.nombre,
      id_cliente: null,
      espera_dias: diasDesde(s.created_at),
      link: '/clientes-web/gestion'
    })
  }
  items.sort((a, b) => (b.espera_dias ?? 0) - (a.espera_dias ?? 0))
  return items
}

export const bandejaPortal: AgentTool = {
  def: {
    name: 'bandeja_portal',
    description:
      'Todo lo que espera una respuesta del staff en el Portal de Clientes, del más viejo al más nuevo: mensajes de clientes sin leer, compras y pedidos abiertos, presupuestos enviados y pedidos de acceso. Cada ítem trae cuántos días espera y el link a su pantalla. Empezá por acá cuando pregunten qué hay que hacer.',
    input_schema: {
      type: 'object',
      properties: { tipo: { type: 'string', enum: ['mensaje', 'compra', 'pedido', 'presupuesto', 'alta'], description: 'Opcional: solo un tipo.' } }
    }
  },
  async run(input) {
    const tipo = txt(input.tipo)
    const todos = await calcularBandejaPortal()
    const items = tipo ? todos.filter((i) => i.tipo === tipo) : todos
    const cuenta: Record<string, number> = {}
    for (const i of todos) cuenta[i.tipo] = (cuenta[i.tipo] ?? 0) + 1
    return { total: todos.length, por_tipo: cuenta, items: items.slice(0, 60), truncado: items.length > 60 }
  }
}

// ---------------------------------------------------------------------------
// Detalle
// ---------------------------------------------------------------------------

export const verPedidoPortal: AgentTool = {
  def: {
    name: 'ver_pedido_portal',
    description:
      'Detalle completo de un pedido o compra del portal: estado, cliente y contacto, líneas, total, OP asociada, observaciones y los últimos mensajes de la charla con el cliente. Pasá id_pedido o numero_pedido.',
    input_schema: {
      type: 'object',
      properties: { id_pedido: { type: 'integer' }, numero_pedido: { type: 'string' } }
    }
  },
  async run(input) {
    const p = await buscarPedido(input)
    const sb = getAgentSupabase()
    const [items, msgs, clientes] = await Promise.all([
      sb.from('pedidos_clientes_items').select('cantidad,precio_unitario,precio_total,descripcion_personalizada,articulo:articulos_empresa(nombre)').eq('id_pedido', p.id),
      sb.from('mensajes_pedidos_clientes').select('mensaje,es_del_cliente,leido,fecha_creacion').eq('id_pedido_cliente', p.id).order('fecha_creacion', { ascending: false }).limit(20),
      clientesPorId([p.id_cliente])
    ])
    let op: unknown = null
    if (p.id_op_asociada) {
      const { data } = await sb.from('ordenes_trabajo').select('numero_op,estado,fecha_entrega').eq('id', Number(p.id_op_asociada)).maybeSingle()
      op = data
    }
    const c = clientes.get(p.id_cliente)
    return {
      pedido: {
        id: p.id,
        numero: p.numero_pedido,
        tipo: p.tipo_intencion === 'compra' ? 'compra (pagada o por pagar en el portal)' : 'pedido de cotización',
        estado: p.estado,
        urgente: p.es_urgente ?? false,
        fecha: p.fecha_pedido,
        espera_dias: diasDesde(p.fecha_pedido),
        fecha_limite_deseada: p.fecha_limite_deseada ?? null,
        total: p.precio_total ?? null,
        delivery: p.requiere_delivery ? p.direccion_delivery ?? 'sí' : 'no',
        observaciones_cliente: p.observaciones_cliente ?? null,
        observaciones_internas: p.observaciones_internas ?? null,
        op_asociada: op
      },
      cliente: c ? { id: c.id, nombre: nombreCliente(c, c.id), telefono: c.telefono, email: c.email } : { id: p.id_cliente },
      lineas: items.data ?? [],
      mensajes_recientes: ((msgs.data ?? []) as Array<{ mensaje: string; es_del_cliente: boolean; leido: boolean; fecha_creacion: string }>)
        .reverse()
        .map((m) => ({ de: m.es_del_cliente ? 'cliente' : 'Rubia Motors', texto: m.mensaje.slice(0, 600), fecha: m.fecha_creacion, leido: m.leido })),
      links: {
        pedido: linkPedido(p.id),
        convertir_a_op: ESTADOS_ABIERTOS.includes(p.estado) ? `/clientes-web/pedidos/${p.id}/convertir` : null
      }
    }
  }
}

export const verPresupuestoPortal: AgentTool = {
  def: {
    name: 'ver_presupuesto_portal',
    description: 'Detalle de un presupuesto armado por un cliente en el portal: estado, líneas, total, observaciones y cliente. Pasá id_presupuesto o numero_presupuesto.',
    input_schema: {
      type: 'object',
      properties: { id_presupuesto: { type: 'integer' }, numero_presupuesto: { type: 'string' } }
    }
  },
  async run(input) {
    const p = await buscarPresupuesto(input)
    const sb = getAgentSupabase()
    const [items, clientes] = await Promise.all([
      sb.from('presupuestos_clientes_items').select('cantidad,precio_unitario,precio_total,descripcion_personalizada,articulo:articulos_empresa(nombre,precio_base)').eq('id_presupuesto', p.id),
      clientesPorId([p.id_cliente])
    ])
    const c = clientes.get(p.id_cliente)
    return {
      presupuesto: {
        id: p.id,
        numero: p.numero_presupuesto,
        estado: p.estado,
        enviado: p.fecha_envio ?? null,
        espera_dias: p.estado === 'enviado' ? diasDesde(p.fecha_envio ?? p.created_at) : null,
        vence: p.fecha_vencimiento ?? null,
        total: p.precio_total ?? null,
        observaciones_cliente: p.observaciones_cliente ?? null,
        id_pedido_asociado: p.id_pedido_asociado ?? null
      },
      cliente: c ? { id: c.id, nombre: nombreCliente(c, c.id), telefono: c.telefono, email: c.email } : { id: p.id_cliente },
      lineas: items.data ?? [],
      link: linkPresupuesto(p.id)
    }
  }
}

export const clientePortal: AgentTool = {
  def: {
    name: 'cliente_portal',
    description: 'Ficha de un cliente en el portal: si tiene acceso, sus datos de contacto y su historial de pedidos, compras y presupuestos del portal. Pasá id_cliente (de la bandeja o de buscar_cliente).',
    input_schema: { type: 'object', properties: { id_cliente: { type: 'integer' } }, required: ['id_cliente'] }
  },
  async run(input) {
    const id = Number(input.id_cliente)
    if (!Number.isInteger(id) || id <= 0) throw new Error('id_cliente inválido.')
    const sb = getAgentSupabase()
    const [cli, ped, pres] = await Promise.all([
      sb.from('clientes').select('id,nombre,apellido,empresa,telefono,email,activo,es_cliente_web,created_at').eq('id', id).maybeSingle(),
      sb.from('pedidos_clientes').select('id,numero_pedido,estado,tipo_intencion,precio_total,fecha_pedido').eq('id_cliente', id).order('fecha_pedido', { ascending: false }).limit(15),
      sb.from('presupuestos_clientes').select('id,numero_presupuesto,estado,precio_total,created_at').eq('id_cliente', id).order('created_at', { ascending: false }).limit(10)
    ])
    if (cli.error) throw new Error(`Supabase: ${cli.error.message}`)
    if (!cli.data) throw new Error('No existe ese cliente.')
    const pedidos = (ped.data ?? []) as Array<{ estado: string; precio_total: number | null; tipo_intencion: string | null }>
    return {
      cliente: cli.data,
      resumen: {
        pedidos: pedidos.length,
        compras: pedidos.filter((p) => p.tipo_intencion === 'compra').length,
        abiertos: pedidos.filter((p) => ESTADOS_ABIERTOS.includes(p.estado)).length,
        total_comprado: pedidos.filter((p) => p.estado.startsWith('convertido')).reduce((a, p) => a + (Number(p.precio_total) || 0), 0)
      },
      pedidos_recientes: ped.data ?? [],
      presupuestos_recientes: pres.data ?? []
    }
  }
}

// ---------------------------------------------------------------------------
// Acciones (se confirman en pantalla)
// ---------------------------------------------------------------------------

export const responderMensajePortal: AgentTool = {
  confirm: true,
  def: {
    name: 'responder_mensaje_portal',
    description:
      'Propone responderle al cliente en la charla de su pedido. Queda pendiente hasta que el usuario lo confirme; al confirmarlo el mensaje aparece en el portal, al cliente le llega un aviso y sus mensajes quedan leídos. Escribí en nombre de Rubia Motors, cordial y concreto, sin prometer precios ni fechas que no estén confirmados.',
    input_schema: {
      type: 'object',
      properties: {
        id_pedido: { type: 'integer' },
        mensaje: { type: 'string', description: 'Texto que va a leer el cliente.' }
      },
      required: ['id_pedido', 'mensaje']
    }
  },
  describe(input) {
    const m = txt(input.mensaje)
    return `Responder en el pedido #${String(input.id_pedido)}: «${m.length > 160 ? m.slice(0, 160) + '…' : m}»`
  },
  async run(input, ctx: AgentContext) {
    const mensaje = txt(input.mensaje)
    if (!mensaje) throw new Error('El mensaje está vacío.')
    if (mensaje.length > 4000) throw new Error('El mensaje es demasiado largo.')
    const p = await buscarPedido(input)
    const sb = getAgentSupabase()
    const { error } = await sb.from('mensajes_pedidos_clientes').insert({
      id_pedido_cliente: p.id,
      id_cliente: p.id_cliente,
      id_usuario: ctx.user?.sub ?? null,
      mensaje,
      es_del_cliente: false,
      leido: false
    })
    if (error) throw new Error(`Supabase: ${error.message}`)
    await sb.from('mensajes_pedidos_clientes').update({ leido: true }).eq('id_pedido_cliente', p.id).eq('es_del_cliente', true).eq('leido', false)
    return { ok: true, resumen: `Respuesta enviada en el pedido ${p.numero_pedido ?? '#' + p.id}. Al cliente le llega un aviso.`, link: linkPedido(p.id) }
  }
}

const ESTADOS_PEDIDO = ['en_revision', 'aprobado', 'rechazado'] as const

export const cambiarEstadoPedidoPortal: AgentTool = {
  confirm: true,
  def: {
    name: 'cambiar_estado_pedido_portal',
    description:
      'Propone cambiar el estado de un pedido o compra del portal: en_revision (lo tomamos), aprobado o rechazado. Solo para pedidos abiertos (pendiente, en revisión o aprobado). Queda pendiente hasta que el usuario lo confirme; al cliente le llega un aviso. Si rechazás, explicale el motivo con responder_mensaje_portal. Para convertir en OP no uses esto: pasá el link convertir_a_op de ver_pedido_portal.',
    input_schema: {
      type: 'object',
      properties: {
        id_pedido: { type: 'integer' },
        estado: { type: 'string', enum: [...ESTADOS_PEDIDO] },
        nota_interna: { type: 'string', description: 'Opcional: queda en observaciones internas (el cliente no la ve).' }
      },
      required: ['id_pedido', 'estado']
    }
  },
  describe(input) {
    const nombres: Record<string, string> = { en_revision: 'en revisión', aprobado: 'aprobado', rechazado: 'rechazado' }
    return `Pasar el pedido #${String(input.id_pedido)} a «${nombres[txt(input.estado)] ?? txt(input.estado)}»${txt(input.nota_interna) ? ` · ${txt(input.nota_interna)}` : ''}`
  },
  async run(input, ctx: AgentContext) {
    const estado = txt(input.estado) as (typeof ESTADOS_PEDIDO)[number]
    if (!ESTADOS_PEDIDO.includes(estado)) throw new Error(`Estado inválido: ${estado}`)
    const p = await buscarPedido(input)
    if (!ESTADOS_ABIERTOS.includes(p.estado)) throw new Error(`El pedido está «${p.estado}»: ya no se cambia desde acá.`)
    if (p.estado === estado) return { ok: true, resumen: `Ya estaba en «${estado}».` }
    const cambios: Record<string, unknown> = { estado }
    const nota = txt(input.nota_interna)
    if (nota) {
      const quien = ctx.user?.nombre ? `${ctx.user.nombre}: ` : ''
      const previa = txt(p.observaciones_internas)
      cambios.observaciones_internas = `${previa ? previa + '\n' : ''}[RubiaAI] ${quien}${nota}`.slice(0, 4000)
    }
    const { error } = await getAgentSupabase().from('pedidos_clientes').update(cambios).eq('id', p.id).eq('estado', p.estado)
    if (error) throw new Error(`Supabase: ${error.message}`)
    return { ok: true, resumen: `Pedido ${p.numero_pedido ?? '#' + p.id}: ${p.estado} → ${estado}. Al cliente le llega un aviso.`, link: linkPedido(p.id) }
  }
}

export const responderPresupuestoPortal: AgentTool = {
  confirm: true,
  def: {
    name: 'responder_presupuesto_portal',
    description:
      'Propone responder un presupuesto que el cliente envió desde el portal: aceptado o rechazado. Solo si está «enviado». Queda pendiente hasta que el usuario lo confirme; al cliente le llega un aviso. Para convertirlo en pedido, pasá el link del presupuesto: se hace desde su pantalla.',
    input_schema: {
      type: 'object',
      properties: {
        id_presupuesto: { type: 'integer' },
        estado: { type: 'string', enum: ['aceptado', 'rechazado'] },
        nota_interna: { type: 'string' }
      },
      required: ['id_presupuesto', 'estado']
    }
  },
  describe(input) {
    return `Marcar el presupuesto #${String(input.id_presupuesto)} como «${txt(input.estado)}»${txt(input.nota_interna) ? ` · ${txt(input.nota_interna)}` : ''}`
  },
  async run(input, ctx: AgentContext) {
    const estado = txt(input.estado)
    if (estado !== 'aceptado' && estado !== 'rechazado') throw new Error(`Estado inválido: ${estado}`)
    const p = await buscarPresupuesto(input)
    if (p.estado !== 'enviado') throw new Error(`El presupuesto está «${p.estado}»: solo se responde si está «enviado».`)
    const cambios: Record<string, unknown> = { estado, fecha_respuesta: new Date().toISOString() }
    const nota = txt(input.nota_interna)
    if (nota) {
      const quien = ctx.user?.nombre ? `${ctx.user.nombre}: ` : ''
      const previa = txt(p.observaciones_internas)
      cambios.observaciones_internas = `${previa ? previa + '\n' : ''}[RubiaAI] ${quien}${nota}`.slice(0, 4000)
    }
    const { error } = await getAgentSupabase().from('presupuestos_clientes').update(cambios).eq('id', p.id).eq('estado', 'enviado')
    if (error) throw new Error(`Supabase: ${error.message}`)
    return { ok: true, resumen: `Presupuesto ${p.numero_presupuesto ?? '#' + p.id}: enviado → ${estado}. Al cliente le llega un aviso.`, link: linkPresupuesto(p.id) }
  }
}

// ---------------------------------------------------------------------------

/** Nota de contexto del primer mensaje: cómo está la bandeja hoy. Nunca falla. */
export async function resumenBandejaPortal(): Promise<string | null> {
  try {
    const items = await calcularBandejaPortal()
    if (!items.length) return 'Bandeja del Portal de Clientes: no hay nada pendiente.'
    const cuenta: Record<string, number> = {}
    for (const i of items) cuenta[i.tipo] = (cuenta[i.tipo] ?? 0) + 1
    const nombres: Record<string, string> = { mensaje: 'pedidos con mensajes sin responder', compra: 'compras abiertas', pedido: 'pedidos de cotización', presupuesto: 'presupuestos enviados', alta: 'pedidos de acceso' }
    const partes = Object.entries(cuenta).map(([t, n]) => `${n} ${nombres[t] ?? t}`)
    const demorados = items.filter((i) => (i.espera_dias ?? 0) >= 2).length
    const viejo = items[0]
    return `Bandeja del Portal de Clientes hoy: ${items.length} pendientes (${partes.join(', ')}). ${demorados} esperan hace 2 días o más; el más viejo: ${viejo.que} de ${viejo.cliente}, hace ${viejo.espera_dias ?? '?'} días. Usá bandeja_portal para el detalle.`
  } catch {
    return null
  }
}
