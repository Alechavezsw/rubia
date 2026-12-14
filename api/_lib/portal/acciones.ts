import type { SupabaseClient } from '@supabase/supabase-js'
import { obtenerCarrito, ponerEnCarrito, vaciarCarrito } from './carrito'

/**
 * Acciones del Portal de Clientes (lista blanca).
 * Cada acción recibe el id del cliente que sale del token: lo que mande el navegador como
 * id_cliente se ignora. Las que reciben un id de pedido o presupuesto verifican que sea suyo.
 * Las respuestas tienen la misma forma que devolvía apiService en el navegador.
 */

export type Respuesta = { success: boolean; data?: unknown; error?: string; status?: number }
type Ctx = { db: SupabaseClient; idCliente: number }
type Params = Record<string, unknown>
type Accion = (ctx: Ctx, p: Params) => Promise<Respuesta>

const BUCKET_PEDIDOS = 'pedidos-clientes'
const MAX_ARCHIVO_BYTES = 50 * 1024 * 1024

// ---------- helpers ----------

function entero(v: unknown): number | null {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

function texto(v: unknown, max = 4000): string | null {
  if (v == null) return null
  const s = String(v).trim()
  return s ? s.slice(0, max) : null
}

function bool(v: unknown): boolean {
  return v === true
}

function fechaIso(v: unknown): string | null {
  const s = texto(v, 40)
  return s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null
}

const noEncontrado = (que: string): Respuesta => ({ success: false, error: `${que} no encontrado`, status: 404 })
const faltan = (que: string): Respuesta => ({ success: false, error: `Falta ${que}`, status: 400 })

async function pedidoEsDelCliente(ctx: Ctx, idPedido: number): Promise<boolean> {
  const { data } = await ctx.db
    .from('pedidos_clientes')
    .select('id')
    .eq('id', idPedido)
    .eq('id_cliente', ctx.idCliente)
    .maybeSingle()
  return Boolean(data)
}

async function presupuestoDelCliente(ctx: Ctx, idPresupuesto: number): Promise<{ estado: string } | null> {
  const { data } = await ctx.db
    .from('presupuestos_clientes')
    .select('id, estado')
    .eq('id', idPresupuesto)
    .eq('id_cliente', ctx.idCliente)
    .maybeSingle()
  return data ? { estado: String((data as { estado?: string }).estado || '') } : null
}

async function rpc(ctx: Ctx, fn: string, args: Params) {
  return ctx.db.rpc(fn, args)
}

async function detallePedido(ctx: Ctx, idPedido: number): Promise<Respuesta> {
  const { data, error } = await rpc(ctx, 'obtener_detalle_pedido_cliente', { p_id_pedido: idPedido })
  if (error) return { success: false, error: error.message }
  const fila = Array.isArray(data) ? data[0] : null
  if (!fila) return noEncontrado('Pedido')
  return { success: true, data: { pedido: fila.pedido, items: fila.items, archivos: fila.archivos } }
}

async function presupuestoCompleto(ctx: Ctx, idPresupuesto: number): Promise<Respuesta> {
  const { data, error } = await ctx.db.from('presupuestos_clientes').select('*').eq('id', idPresupuesto).single()
  if (error) return { success: false, error: error.message }
  return { success: true, data }
}

/** Ítems de presupuesto con el precio del catálogo (el navegador no decide precios). */
async function itemsConPrecioDeCatalogo(
  ctx: Ctx,
  raw: unknown
): Promise<{ ok: true; items: Params[] } | { ok: false; error: string }> {
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, error: 'Agregá al menos un producto' }
  if (raw.length > 100) return { ok: false, error: 'Demasiados productos' }
  const pedidos = raw.map((it) => ({
    id_articulo: entero((it as Params)?.id_articulo),
    cantidad: Math.floor(Number((it as Params)?.cantidad)),
    descripcion_personalizada: texto((it as Params)?.descripcion_personalizada)
  }))
  if (pedidos.some((it) => !it.id_articulo || !Number.isFinite(it.cantidad) || it.cantidad < 1 || it.cantidad > 9999)) {
    return { ok: false, error: 'Hay un producto o cantidad inválida' }
  }
  const ids = [...new Set(pedidos.map((it) => it.id_articulo as number))]
  const { data, error } = await ctx.db.from('articulos_empresa').select('id, precio_base, activo').in('id', ids)
  if (error) return { ok: false, error: error.message }
  const precios = new Map<number, number>()
  for (const a of (data || []) as Array<{ id: number; precio_base?: number | null; activo?: boolean }>) {
    if (a.activo !== false) precios.set(a.id, Number(a.precio_base) || 0)
  }
  if (ids.some((id) => !precios.has(id))) return { ok: false, error: 'Algún producto ya no está disponible' }
  return {
    ok: true,
    items: pedidos.map((it) => {
      const precio = precios.get(it.id_articulo as number) || 0
      return {
        id_articulo: it.id_articulo,
        cantidad: it.cantidad,
        precio_unitario: precio,
        precio_total: precio * it.cantidad,
        descripcion_personalizada: it.descripcion_personalizada
      }
    })
  }
}

function estadoPresupuestoPortal(v: unknown): 'borrador' | 'enviado' {
  return v === 'enviado' ? 'enviado' : 'borrador'
}

/** URL pública de un archivo subido por este cliente a su carpeta del carrito. */
function urlArchivoPropia(ctx: Ctx, url: unknown): string | null {
  const s = texto(url, 1000)
  if (!s) return null
  const base = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const prefijo = `${base}/storage/v1/object/public/${BUCKET_PEDIDOS}/carrito-pendiente/${ctx.idCliente}/`
  return s.startsWith(prefijo) && !s.includes('..') ? s : null
}

// ---------- acciones ----------

const acciones: Record<string, Accion> = {
  // Carrito
  'carrito.ver': async (ctx) => obtenerCarrito(ctx.db, ctx.idCliente),
  'carrito.poner': async (ctx, p) => {
    const idArticulo = entero(p.idArticulo)
    if (!idArticulo) return faltan('el artículo')
    return ponerEnCarrito(ctx.db, ctx.idCliente, idArticulo, Number(p.cantidad))
  },
  'carrito.vaciar': async (ctx) => {
    const r = await vaciarCarrito(ctx.db, ctx.idCliente)
    return r.success ? { success: true } : r
  },

  /** URL firmada para subir un archivo a la carpeta del carrito de este cliente. */
  'carrito.urlSubida': async (ctx, p) => {
    const idArticulo = entero(p.idArticulo)
    if (!idArticulo) return faltan('el artículo')
    const nombre = String(p.nombre || 'archivo').replace(/[^\w.\-() ]+/g, '_').slice(0, 120) || 'archivo'
    const tamano = Number(p.tamano) || 0
    if (tamano > MAX_ARCHIVO_BYTES) return { success: false, error: 'El archivo no debe superar 50 MB', status: 400 }
    const path = `carrito-pendiente/${ctx.idCliente}/${idArticulo}/${Date.now()}_${nombre}`
    const { data, error } = await ctx.db.storage.from(BUCKET_PEDIDOS).createSignedUploadUrl(path)
    if (error || !data) return { success: false, error: error?.message || 'No se pudo preparar la subida' }
    const { data: pub } = ctx.db.storage.from(BUCKET_PEDIDOS).getPublicUrl(path)
    return { success: true, data: { path, token: data.token, url: pub.publicUrl, nombre } }
  },

  // Pedidos
  'pedidos.listar': async (ctx) => {
    const { data, error } = await rpc(ctx, 'obtener_pedidos_cliente', { p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data: data || [] }
  },
  'pedido.detalle': async (ctx, p) => {
    const idPedido = entero(p.idPedido)
    if (!idPedido) return faltan('el pedido')
    if (!(await pedidoEsDelCliente(ctx, idPedido))) return noEncontrado('Pedido')
    return detallePedido(ctx, idPedido)
  },
  'pedido.actualizar': async (ctx, p) => {
    const idPedido = entero(p.idPedido)
    if (!idPedido) return faltan('el pedido')
    const d = (p.datos || {}) as Params
    const { data, error } = await rpc(ctx, 'actualizar_pedido_cliente', {
      p_id_pedido: idPedido,
      p_id_cliente: ctx.idCliente,
      p_fecha_limite_deseada: fechaIso(d.fecha_limite_deseada),
      p_observaciones_cliente: texto(d.observaciones_cliente),
      p_es_urgente: typeof d.es_urgente === 'boolean' ? d.es_urgente : null,
      p_requiere_delivery: typeof d.requiere_delivery === 'boolean' ? d.requiere_delivery : null,
      p_direccion_delivery: texto(d.direccion_delivery, 500),
      p_brief_publico: texto(d.brief_publico),
      p_objetivo_proyecto: texto(d.objetivo_proyecto),
      p_estilo_diseno: texto(d.estilo_diseno),
      p_referencias: texto(d.referencias),
      p_referencias_links: texto(d.referencias_links)
    })
    if (error) return { success: false, error: error.message }
    if (!Array.isArray(data) || data.length === 0) return { success: false, error: 'No se pudo actualizar el pedido' }
    const det = await detallePedido(ctx, idPedido)
    return { success: true, data: det.success ? (det.data as Params).pedido : data[0] }
  },
  'pedido.cancelar': async (ctx, p) => {
    const idPedido = entero(p.idPedido)
    if (!idPedido) return faltan('el pedido')
    const { data, error } = await rpc(ctx, 'cancelar_pedido_cliente', {
      p_id_pedido: idPedido,
      p_id_cliente: ctx.idCliente
    })
    if (error) return { success: false, error: error.message }
    if (!Array.isArray(data) || data.length === 0) return { success: false, error: 'No se pudo cancelar el pedido' }
    const det = await detallePedido(ctx, idPedido)
    return { success: true, data: det.success ? (det.data as Params).pedido : data[0] }
  },

  /**
   * Pedido de cotización a partir del carrito guardado en el servidor.
   * Las compras no pasan por acá: se pagan con Mercado Pago (/api/mp/checkout).
   * `extras` trae, por artículo, la descripción personalizada y los archivos ya subidos.
   */
  'pedido.crearDesdeCarrito': async (ctx, p) => {
    if (p.tipo_intencion !== 'cotizacion') {
      return { success: false, error: 'Las compras se confirman pagando con Mercado Pago', status: 400 }
    }
    const carrito = await obtenerCarrito(ctx.db, ctx.idCliente)
    if (!carrito.success) return carrito
    if (carrito.data.items.length === 0) return { success: false, error: 'El carrito está vacío', status: 400 }

    const extras = (p.extras && typeof p.extras === 'object' ? p.extras : {}) as Record<string, Params>
    const items = carrito.data.items.map((it) => ({
      id_articulo: it.id_articulo,
      cantidad: it.cantidad,
      precio_unitario: it.precio_unitario,
      precio_total: it.precio_total,
      descripcion_personalizada: texto(extras[String(it.id_articulo)]?.descripcion, 8000)
    }))

    const { data, error } = await rpc(ctx, 'crear_pedido_cliente', {
      p_id_cliente: ctx.idCliente,
      p_fecha_limite_deseada: fechaIso(p.fecha_limite_deseada),
      p_observaciones_cliente: texto(p.observaciones_cliente),
      p_items: items,
      p_es_urgente: bool(p.es_urgente),
      p_requiere_delivery: bool(p.requiere_delivery),
      p_direccion_delivery: texto(p.direccion_delivery, 500),
      p_tipo_producto_servicio: null,
      p_tipo_producto_otro: null,
      p_necesita_asesoramiento: false,
      p_donde_colocados: null,
      p_digital_o_impresion: null,
      p_cantidades: null,
      p_objetivo_proyecto: null,
      p_material_logo: null,
      p_material_textos: null,
      p_material_imagenes: null,
      p_tiene_referencias: false,
      p_referencias_links: null,
      p_brief_publico: null,
      p_estilo_diseno: null,
      p_referencias: null,
      p_tipo_intencion: 'cotizacion'
    })
    if (error) return { success: false, error: error.message }
    const pedido = Array.isArray(data) ? (data[0] as Params | undefined) : undefined
    const idPedido = entero(pedido?.id)
    if (!pedido || !idPedido) return { success: false, error: 'No se pudo crear el pedido' }

    // Archivos adjuntos por producto (solo los que el cliente subió a su propia carpeta).
    const det = await detallePedido(ctx, idPedido)
    const itemsPedido = (det.success ? ((det.data as Params).items as Array<Params>) : []) || []
    for (const it of carrito.data.items) {
      const archivos = extras[String(it.id_articulo)]?.archivos
      if (!Array.isArray(archivos)) continue
      const itemPedido = itemsPedido.find((ip) => Number(ip.id_articulo) === it.id_articulo)
      for (const a of archivos.slice(0, 20) as Params[]) {
        const url = urlArchivoPropia(ctx, a?.url)
        if (!url) continue
        await ctx.db.from('pedidos_clientes_archivos').insert({
          id_pedido: idPedido,
          id_item: itemPedido?.id ?? null,
          url,
          nombre_archivo: texto(a.nombre, 200) || 'archivo',
          tipo: texto(a.tipo, 120) || 'application/octet-stream',
          tamaño: Number(a.tamano) || null
        })
      }
    }

    await vaciarCarrito(ctx.db, ctx.idCliente)
    return { success: true, data: pedido }
  },

  // Presupuestos
  'presupuestos.listar': async (ctx) => {
    const { data, error } = await rpc(ctx, 'obtener_presupuestos_cliente', { p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data: data || [] }
  },
  'presupuesto.detalle': async (ctx, p) => {
    const id = entero(p.idPresupuesto)
    if (!id) return faltan('el presupuesto')
    if (!(await presupuestoDelCliente(ctx, id))) return noEncontrado('Presupuesto')
    const { data, error } = await rpc(ctx, 'obtener_detalle_presupuesto_cliente', { p_id_presupuesto: id })
    if (error) return { success: false, error: error.message }
    const fila = Array.isArray(data) ? data[0] : null
    if (!fila) return noEncontrado('Presupuesto')
    return { success: true, data: { presupuesto: fila.presupuesto, items: fila.items || [] } }
  },
  'presupuesto.crear': async (ctx, p) => {
    const items = await itemsConPrecioDeCatalogo(ctx, p.items)
    if (!items.ok) return { success: false, error: (items as { error: string }).error, status: 400 }
    const { data, error } = await rpc(ctx, 'crear_presupuesto_cliente', {
      p_id_cliente: ctx.idCliente,
      p_items: items.items,
      p_fecha_vencimiento: fechaIso(p.fecha_vencimiento),
      p_observaciones_cliente: texto(p.observaciones_cliente),
      p_estado: estadoPresupuestoPortal(p.estado)
    })
    if (error) return { success: false, error: error.message }
    const id = Array.isArray(data) ? entero((data[0] as Params | undefined)?.id) : null
    if (!id) return { success: false, error: 'No se pudo crear el presupuesto' }
    return presupuestoCompleto(ctx, id)
  },
  'presupuesto.actualizar': async (ctx, p) => {
    const id = entero(p.idPresupuesto)
    if (!id) return faltan('el presupuesto')
    const actual = await presupuestoDelCliente(ctx, id)
    if (!actual) return noEncontrado('Presupuesto')
    if (!['borrador', 'enviado'].includes(actual.estado)) {
      return { success: false, error: 'Este presupuesto ya no se puede modificar', status: 409 }
    }
    let items: Params[] | null = null
    if (p.items != null) {
      const r = await itemsConPrecioDeCatalogo(ctx, p.items)
      if (!r.ok) return { success: false, error: (r as { error: string }).error, status: 400 }
      items = r.items
    }
    const { data, error } = await rpc(ctx, 'actualizar_presupuesto_cliente', {
      p_id_presupuesto: id,
      p_items: items,
      p_fecha_vencimiento: fechaIso(p.fecha_vencimiento),
      p_observaciones_cliente: texto(p.observaciones_cliente),
      p_estado: estadoPresupuestoPortal(p.estado)
    })
    if (error) return { success: false, error: error.message }
    if (!Array.isArray(data) || data.length === 0) return { success: false, error: 'No se pudo actualizar el presupuesto' }
    return presupuestoCompleto(ctx, id)
  },
  'presupuesto.enviar': async (ctx, p) => {
    const id = entero(p.idPresupuesto)
    if (!id) return faltan('el presupuesto')
    if (!(await presupuestoDelCliente(ctx, id))) return noEncontrado('Presupuesto')
    const { data, error } = await rpc(ctx, 'enviar_presupuesto_cliente', { p_id_presupuesto: id })
    if (error) return { success: false, error: error.message }
    if (!Array.isArray(data) || data.length === 0) return { success: false, error: 'No se pudo enviar el presupuesto' }
    return presupuestoCompleto(ctx, id)
  },

  // OP
  'op.porNumero': async (ctx, p) => {
    const numero = texto(p.numeroOp, 60)
    if (!numero) return faltan('el número de OP')
    const { data, error } = await rpc(ctx, 'obtener_op_por_numero_cliente', {
      p_numero_op: numero,
      p_id_cliente: ctx.idCliente
    })
    if (error) return { success: false, error: error.message }
    return Array.isArray(data) && data[0] ? { success: true, data: data[0] } : noEncontrado('OP')
  },
  'op.porId': async (ctx, p) => {
    const idOrden = entero(p.idOrden)
    if (!idOrden) return faltan('la OP')
    const { data, error } = await rpc(ctx, 'obtener_op_por_id_cliente', {
      p_id_orden: idOrden,
      p_id_cliente: ctx.idCliente
    })
    if (error) return { success: false, error: error.message }
    return Array.isArray(data) && data[0] ? { success: true, data: data[0] } : noEncontrado('OP')
  },

  // Briefs
  'briefs.listar': async (ctx) => {
    const { data, error } = await rpc(ctx, 'listar_briefs_por_cliente', { p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data: data || [] }
  },
  'brief.crear': async (ctx) => {
    const { data, error } = await rpc(ctx, 'crear_brief_publico', { p_creado_por: null, p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data }
  },

  // Notificaciones
  'notificaciones.listar': async (ctx) => {
    const { data, error } = await rpc(ctx, 'listar_notificaciones_cliente', { p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data: data || [] }
  },
  'notificaciones.contar': async (ctx) => {
    const { data, error } = await rpc(ctx, 'contar_notificaciones_cliente_no_leidas', { p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data: Number(data ?? 0) }
  },
  'notificaciones.marcarLeidas': async (ctx) => {
    const { data, error } = await rpc(ctx, 'marcar_notificaciones_cliente_leidas', { p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data: Number(data ?? 0) }
  },

  // Mensajes de pedidos
  'mensajes.listar': async (ctx, p) => {
    const idPedido = entero(p.idPedido)
    if (!idPedido) return faltan('el pedido')
    const { data, error } = await rpc(ctx, 'obtener_mensajes_pedido', {
      p_id_pedido_cliente: idPedido,
      p_id_cliente: ctx.idCliente
    })
    return error ? { success: false, error: error.message } : { success: true, data: data || [] }
  },
  'mensajes.crear': async (ctx, p) => {
    const idPedido = entero(p.idPedido)
    const mensaje = texto(p.mensaje)
    if (!idPedido) return faltan('el pedido')
    if (!mensaje) return faltan('el mensaje')
    if (!(await pedidoEsDelCliente(ctx, idPedido))) return noEncontrado('Pedido')
    const { data, error } = await rpc(ctx, 'crear_mensaje_pedido_cliente', {
      p_id_pedido: idPedido,
      p_id_cliente: ctx.idCliente,
      p_mensaje: mensaje,
      p_es_del_cliente: true,
      p_id_usuario: null
    })
    if (error) return { success: false, error: error.message }
    return Array.isArray(data) && data[0]
      ? { success: true, data: data[0] }
      : { success: false, error: 'Error al crear mensaje' }
  },
  'mensajes.noLeidosPorPedido': async (ctx) => {
    const { data, error } = await rpc(ctx, 'listar_mensajes_pedido_no_leidos_cliente', { p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data: data || [] }
  },
  'mensajes.contar': async (ctx) => {
    const { data, error } = await rpc(ctx, 'contar_mensajes_cliente_no_leidos', { p_id_cliente: ctx.idCliente })
    return error ? { success: false, error: error.message } : { success: true, data: Number(data ?? 0) }
  },
  'mensajes.marcarLeidos': async (ctx, p) => {
    const idPedido = entero(p.idPedido)
    if (!idPedido) return faltan('el pedido')
    const { data, error } = await rpc(ctx, 'marcar_mensajes_pedido_leidos_cliente', {
      p_id_pedido: idPedido,
      p_id_cliente: ctx.idCliente
    })
    return error ? { success: false, error: error.message } : { success: true, data: Number(data ?? 0) }
  }
}

export const NOMBRES_ACCIONES = Object.keys(acciones)

export async function ejecutarAccion(ctx: Ctx, nombre: string, params: Params): Promise<Respuesta> {
  const accion = Object.prototype.hasOwnProperty.call(acciones, nombre) ? acciones[nombre] : undefined
  if (!accion) return { success: false, error: 'Acción no permitida', status: 400 }
  return accion(ctx, params || {})
}
