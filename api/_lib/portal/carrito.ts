import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Carrito del Portal de Clientes, del lado del servidor.
 * Misma lógica que src/services/commerceCartService.ts, pero el id del cliente sale del token
 * y el precio siempre se toma de articulos_empresa (nunca del navegador).
 */

type Articulo = {
  id: number
  nombre: string
  precio_base?: number | null
  activo?: boolean
  modo_venta?: string | null
  controla_stock?: boolean | null
  id_articulo_stock?: number | null
  unidades_por_venta?: number | null
  stock_disponible?: number | null
  [k: string]: unknown
}

export type CarritoItem = {
  id: number
  id_articulo: number
  cantidad: number
  precio_unitario: number
  precio_total: number
  nombre_articulo?: string | null
  articulo: Articulo
}

export type CarritoPayload = {
  id_carrito: number
  id_cliente: number
  items: CarritoItem[]
  total: number
  cantidad_items: number
}

type Resultado<T> = { success: true; data: T } | { success: false; error: string }

let stockDb: SupabaseClient | null | undefined

/** Base de stock (proyecto Supabase aparte). null si no está configurada. */
export function getStockDb(): SupabaseClient | null {
  if (stockDb !== undefined) return stockDb
  const url = process.env.STOCK_SUPABASE_URL || process.env.VITE_STOCK_SUPABASE_URL || ''
  const key = process.env.STOCK_SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_STOCK_SUPABASE_ANON_KEY || ''
  stockDb = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null
  return stockDb
}

function controlaStockEnCompra(a: Articulo): boolean {
  if (!a.controla_stock || !a.id_articulo_stock) return false
  const modo = a.modo_venta || 'ambos'
  return modo === 'compra' || modo === 'ambos'
}

/** Copia de cantidadMaximaVendible (commerceCatalogService). null = sin tope por stock. */
function cantidadMaximaVendible(a: Articulo): number | null {
  if (!controlaStockEnCompra(a)) return null
  const stock = a.stock_disponible
  if (stock == null || !Number.isFinite(stock)) return 0
  const factor = Number(a.unidades_por_venta) > 0 ? Number(a.unidades_por_venta) : 1
  return Math.max(0, Math.floor(stock / factor))
}

/** Copia de validarCantidadVentaComercial para compra (commerceCatalogService). */
export function validarCantidad(a: Articulo, cantidadDeseada: number): string | null {
  const qty = Math.floor(cantidadDeseada)
  if (!Number.isFinite(qty) || qty < 1) return 'Cantidad inválida'
  const max = cantidadMaximaVendible(a)
  if (max === null) return qty > 999 ? 'Cantidad máxima 999' : null
  if (max <= 0) return `Sin stock disponible para "${a.nombre}"`
  if (qty > max) return `Stock insuficiente para "${a.nombre}" (máx. ${max})`
  return null
}

async function conStock(a: Articulo): Promise<Articulo> {
  const db = getStockDb()
  if (!db || !a.id_articulo_stock) return a
  const { data } = await db.from('articulos').select('stock').eq('id', a.id_articulo_stock).maybeSingle()
  const stock = (data as { stock?: number | null } | null)?.stock
  return { ...a, stock_disponible: typeof stock === 'number' ? stock : null }
}

async function idCarrito(db: SupabaseClient, idCliente: number): Promise<Resultado<number>> {
  const { data: existente } = await db
    .from('carritos_clientes')
    .select('id')
    .eq('id_cliente', idCliente)
    .maybeSingle()
  if (existente?.id) return { success: true, data: existente.id as number }

  const { data: creado, error } = await db
    .from('carritos_clientes')
    .insert({ id_cliente: idCliente })
    .select('id')
    .single()
  if (error || !creado) return { success: false, error: error?.message || 'No se pudo crear el carrito' }
  return { success: true, data: creado.id as number }
}

export async function obtenerCarrito(db: SupabaseClient, idCliente: number): Promise<Resultado<CarritoPayload>> {
  const carrito = await idCarrito(db, idCliente)
  if (!carrito.success) return { success: false, error: (carrito as { error: string }).error }

  const { data: rows, error } = await db
    .from('carritos_clientes_items')
    .select('id, id_articulo, cantidad, precio_unitario, nombre_articulo, articulos_empresa (*)')
    .eq('id_carrito', carrito.data)
    .order('id', { ascending: true })
  if (error) return { success: false, error: error.message }

  const items: CarritoItem[] = []
  for (const row of (rows || []) as Array<Record<string, unknown>>) {
    const raw = row.articulos_empresa as Articulo | Articulo[] | null
    const base = Array.isArray(raw) ? raw[0] : raw
    if (!base) continue
    const articulo = await conStock(base)
    const cantidad = Number(row.cantidad) || 1
    const precio_unitario = Number(row.precio_unitario) || Number(articulo.precio_base) || 0
    items.push({
      id: Number(row.id),
      id_articulo: Number(row.id_articulo),
      cantidad,
      precio_unitario,
      precio_total: cantidad * precio_unitario,
      nombre_articulo: (row.nombre_articulo as string | null) ?? null,
      articulo
    })
  }

  return {
    success: true,
    data: {
      id_carrito: carrito.data,
      id_cliente: idCliente,
      items,
      total: items.reduce((s, i) => s + i.precio_total, 0),
      cantidad_items: items.reduce((s, i) => s + i.cantidad, 0)
    }
  }
}

export async function ponerEnCarrito(
  db: SupabaseClient,
  idCliente: number,
  idArticulo: number,
  cantidad: number
): Promise<Resultado<CarritoPayload>> {
  if (!Number.isInteger(idArticulo) || idArticulo <= 0) return { success: false, error: 'Artículo inválido' }
  if (!Number.isFinite(cantidad)) return { success: false, error: 'Cantidad inválida' }

  const { data: ae, error: aeErr } = await db
    .from('articulos_empresa')
    .select('*')
    .eq('id', idArticulo)
    .eq('activo', true)
    .maybeSingle()
  if (aeErr) return { success: false, error: aeErr.message }
  if (!ae) return { success: false, error: 'Artículo no disponible' }

  const articulo = await conStock(ae as Articulo)
  const carrito = await idCarrito(db, idCliente)
  if (!carrito.success) return { success: false, error: (carrito as { error: string }).error }

  if (cantidad <= 0) {
    await db.from('carritos_clientes_items').delete().eq('id_carrito', carrito.data).eq('id_articulo', idArticulo)
  } else {
    const errCantidad = validarCantidad(articulo, cantidad)
    if (errCantidad) return { success: false, error: errCantidad }
    const { error } = await db.from('carritos_clientes_items').upsert(
      {
        id_carrito: carrito.data,
        id_articulo: idArticulo,
        cantidad: Math.floor(cantidad),
        precio_unitario: Number(articulo.precio_base) || 0,
        nombre_articulo: articulo.nombre,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id_carrito,id_articulo' }
    )
    if (error) return { success: false, error: error.message }
  }

  await db.from('carritos_clientes').update({ updated_at: new Date().toISOString() }).eq('id', carrito.data)
  return obtenerCarrito(db, idCliente)
}

export async function vaciarCarrito(db: SupabaseClient, idCliente: number): Promise<Resultado<null>> {
  const carrito = await idCarrito(db, idCliente)
  if (!carrito.success) return { success: false, error: (carrito as { error: string }).error }
  const { error } = await db.from('carritos_clientes_items').delete().eq('id_carrito', carrito.data)
  if (error) return { success: false, error: error.message }
  return { success: true, data: null }
}
