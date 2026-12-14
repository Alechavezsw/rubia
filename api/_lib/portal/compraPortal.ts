import type { SupabaseClient } from '@supabase/supabase-js'
import { obtenerCarrito, validarCantidad } from './carrito'

/**
 * Compra del tótem (sin sesión): conserva cliente y descripciones que manda el tótem, pero los
 * precios y el monto salen de articulos_empresa. Así nadie paga menos de lo que vale el carrito.
 */
export async function recalcularPreciosCompraTotem(
  db: SupabaseClient,
  payload: Record<string, unknown>
): Promise<{ ok: true; payload: Record<string, unknown> } | { ok: false; error: string }> {
  const raw = payload.items
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, error: 'El carrito está vacío' }
  if (raw.length > 100) return { ok: false, error: 'Demasiados productos' }

  const pedidos = raw.map((it) => {
    const r = (it || {}) as Record<string, unknown>
    return {
      id_articulo: Number(r.id_articulo),
      cantidad: Math.floor(Number(r.cantidad)),
      descripcion_personalizada: r.descripcion_personalizada ?? null
    }
  })
  if (pedidos.some((it) => !Number.isInteger(it.id_articulo) || it.id_articulo <= 0 || !(it.cantidad >= 1 && it.cantidad <= 9999))) {
    return { ok: false, error: 'Hay un producto o cantidad inválida' }
  }

  const ids = [...new Set(pedidos.map((it) => it.id_articulo))]
  const { data, error } = await db.from('articulos_empresa').select('id, precio_base, activo, modo_venta, nombre').in('id', ids)
  if (error) return { ok: false, error: error.message }
  const arts = new Map<number, { precio: number; modo: string; nombre: string }>()
  for (const a of (data || []) as Array<{ id: number; precio_base?: number | null; activo?: boolean; modo_venta?: string | null; nombre?: string }>) {
    if (a.activo !== false) arts.set(a.id, { precio: Number(a.precio_base) || 0, modo: a.modo_venta || 'ambos', nombre: a.nombre || '' })
  }
  for (const id of ids) {
    const a = arts.get(id)
    if (!a) return { ok: false, error: 'Algún producto ya no está disponible' }
    if (a.modo !== 'compra' && a.modo !== 'ambos') return { ok: false, error: `"${a.nombre}" solo admite cotización` }
  }

  const items = pedidos.map((it) => {
    const precio = arts.get(it.id_articulo)!.precio
    return { ...it, precio_unitario: precio, precio_total: precio * it.cantidad }
  })
  const amount = Math.round(items.reduce((s, it) => s + it.precio_total, 0) * 100) / 100
  if (amount < 1) return { ok: false, error: 'El total debe ser al menos $1 para pagar con Mercado Pago.' }
  return { ok: true, payload: { ...payload, tipo_intencion: 'compra', amount, items } }
}

/**
 * Payload de checkout de Mercado Pago para una compra del portal, armado en el servidor:
 * ítems y precios del carrito guardado, monto = suma de esos ítems.
 * Del navegador solo se toman los datos de entrega (fecha, observaciones, delivery).
 */
export async function armarPayloadCompraPortal(
  db: SupabaseClient,
  idCliente: number,
  delNavegador: Record<string, unknown>
): Promise<{ ok: true; payload: Record<string, unknown> } | { ok: false; error: string }> {
  const carrito = await obtenerCarrito(db, idCliente)
  if (!carrito.success) return { ok: false, error: (carrito as { error: string }).error }
  const items = carrito.data.items
  if (items.length === 0) return { ok: false, error: 'El carrito está vacío' }

  for (const it of items) {
    const modo = String(it.articulo.modo_venta || 'ambos')
    if (modo !== 'compra' && modo !== 'ambos') {
      return { ok: false, error: `"${it.articulo.nombre}" solo admite cotización` }
    }
    const errCantidad = validarCantidad(it.articulo, it.cantidad)
    if (errCantidad) return { ok: false, error: errCantidad }
  }

  const amount = Math.round(items.reduce((s, it) => s + it.precio_total, 0) * 100) / 100
  if (amount < 1) return { ok: false, error: 'El total debe ser al menos $1 para pagar con Mercado Pago.' }

  const texto = (v: unknown, max: number) => {
    const s = v == null ? '' : String(v).trim()
    return s ? s.slice(0, max) : null
  }
  const fecha = texto(delNavegador.fecha_limite_deseada, 40)

  return {
    ok: true,
    payload: {
      id_cliente: idCliente,
      tipo_intencion: 'compra',
      amount,
      fecha_limite_deseada: fecha && /^\d{4}-\d{2}-\d{2}/.test(fecha) ? fecha.slice(0, 10) : null,
      observaciones_cliente: texto(delNavegador.observaciones_cliente, 4000),
      es_urgente: delNavegador.es_urgente === true,
      requiere_delivery: delNavegador.requiere_delivery === true,
      direccion_delivery: texto(delNavegador.direccion_delivery, 500),
      items: items.map((it) => ({
        id_articulo: it.id_articulo,
        cantidad: it.cantidad,
        precio_unitario: it.precio_unitario,
        precio_total: it.precio_total
      }))
    }
  }
}
