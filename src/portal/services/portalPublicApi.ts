import type { ArticuloEmpresaImagenRecord, ArticuloEmpresaRecord, CanalComercialCatalogo } from '../../types/api'
import { supabase, stockSupabase } from '../../services/supabaseClient'
import { COLUMNA_VISIBILIDAD_POR_CANAL, obtenerStockArticulo } from '../../services/commerceStockService'

/**
 * Datos PÚBLICOS del Portal de Clientes (catálogo, encuestas, reclamos y pedido de acceso),
 * leídos con la clave pública. Lo privado del cliente va por ./portalApi (servidor + token).
 * Así el portal no carga services/api.ts, que es el servicio de todo Rubia Motors.
 */

type ApiResponse<T> = { success: boolean; data?: T; error?: string }

const sinConexion = { success: false as const, error: 'No hay conexión a Supabase' }

function escaparIlike(s: string): string {
  return String(s).replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_')
}

async function conStock(rows: ArticuloEmpresaRecord[]): Promise<ArticuloEmpresaRecord[]> {
  if (!stockSupabase || !rows.some((r) => r.id_articulo_stock)) return rows
  return Promise.all(
    rows.map(async (row) => {
      if (!row.id_articulo_stock) return row
      const st = await obtenerStockArticulo(row.id_articulo_stock)
      return { ...row, stock_disponible: st.success && st.data ? st.data.stock : null }
    })
  )
}

/** Artículos activos visibles para clientes (formulario de presupuesto). */
async function getArticulosEmpresa(visibleClientes?: boolean): Promise<ApiResponse<ArticuloEmpresaRecord[]>> {
  if (!supabase) return sinConexion
  try {
    let query = supabase.from('articulos_empresa').select('*').eq('activo', true).order('nombre', { ascending: true })
    if (visibleClientes !== undefined) query = query.eq('visible_clientes', visibleClientes)
    const { data, error } = await query
    if (error) return { success: false, error: error.message }
    return { success: true, data: await conStock((data || []) as ArticuloEmpresaRecord[]) }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

/** Catálogo comercial por canal con stock disponible y búsqueda opcional. */
async function getCatalogoComercial(params: {
  canal: CanalComercialCatalogo
  busqueda?: string
  pagina?: number
  limite?: number
  categoria?: string
}): Promise<ApiResponse<{ items: ArticuloEmpresaRecord[]; total: number }>> {
  if (!supabase) return sinConexion
  const { canal, busqueda, categoria } = params
  const pagina = Math.max(1, params.pagina ?? 1)
  const limite = Math.min(500, Math.max(1, params.limite ?? 200))
  try {
    let query = supabase
      .from('articulos_empresa')
      .select('*', { count: 'exact' })
      .eq('activo', true)
      .eq(COLUMNA_VISIBILIDAD_POR_CANAL[canal], true)
      .order('nombre', { ascending: true })
    const q = busqueda?.trim()
    if (q) {
      const term = escaparIlike(q)
      query = query.or(`nombre.ilike.%${term}%,descripcion.ilike.%${term}%,codigo.ilike.%${term}%`)
    }
    if (categoria?.trim()) query = query.eq('categoria', categoria.trim())
    const desde = (pagina - 1) * limite
    const { data, error, count } = await query.range(desde, desde + limite - 1)
    if (error) return { success: false, error: error.message }
    const items = await conStock((data || []) as ArticuloEmpresaRecord[])
    return { success: true, data: { items, total: count ?? items.length } }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : 'Error al cargar catálogo comercial' }
  }
}

/** IDs de los artículos más vendidos en el portal (filtro del catálogo). */
async function getArticulosMasVendidosPortal(limite = 24): Promise<ApiResponse<number[]>> {
  if (!supabase) return sinConexion
  try {
    const { data, error } = await supabase.rpc('obtener_articulos_mas_vendidos_portal', { p_limite: limite })
    if (error) return { success: true, data: [] }
    const ids = (data || [])
      .map((row: { id_articulo?: number }) => row.id_articulo)
      .filter((id: number | undefined): id is number => typeof id === 'number')
    return { success: true, data: ids }
  } catch {
    return { success: true, data: [] }
  }
}

/** Galería de imágenes de un artículo visible en el portal. */
async function obtenerImagenesArticuloPortal(idArticulo: number): Promise<ApiResponse<ArticuloEmpresaImagenRecord[]>> {
  if (!supabase) return sinConexion
  try {
    const rpc = await supabase.rpc('obtener_imagenes_articulo_empresa', { p_id_articulo: idArticulo })
    if (!rpc.error && rpc.data) return { success: true, data: rpc.data as ArticuloEmpresaImagenRecord[] }
    const { data, error } = await supabase
      .from('articulos_empresa_imagenes')
      .select('id, id_articulo, imagen_url, orden, created_at')
      .eq('id_articulo', idArticulo)
      .order('orden', { ascending: true })
    if (error) return { success: false, error: error.message }
    return { success: true, data: (data || []) as ArticuloEmpresaImagenRecord[] }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

/** Encuestas de satisfacción de entrega por número de OP. */
async function getSatisfaccionEntregaPorOps(
  numeroOps: string[]
): Promise<ApiResponse<Record<string, { rating: number; comentario: string | null }>>> {
  if (!supabase) return sinConexion
  const ops = [...new Set(numeroOps.map((o) => String(o).trim()).filter(Boolean))].slice(0, 50)
  if (ops.length === 0) return { success: true, data: {} }
  try {
    const { data, error } = await supabase
      .from('atencion_satisfaccion_entrega')
      .select('numero_op, rating, comentario')
      .in('numero_op', ops)
    if (error) return { success: false, error: error.message }
    const map: Record<string, { rating: number; comentario: string | null }> = {}
    for (const row of (data || []) as Array<{ numero_op: string; rating: number; comentario: string | null }>) {
      const op = String(row.numero_op).trim()
      if (op) map[op] = { rating: Number(row.rating), comentario: row.comentario }
    }
    return { success: true, data: map }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : 'Error al consultar encuestas' }
  }
}

/** Pedido de acceso al portal (formulario público del login). */
async function crearSolicitudRegistroCliente(solicitud: {
  nombre: string
  email: string
  telefono: string
  esClienteExistente: boolean
}): Promise<ApiResponse<null>> {
  if (!supabase) return sinConexion
  try {
    const { error } = await supabase.from('cliente_solicitudes_registro').insert({
      nombre: solicitud.nombre.trim(),
      email: solicitud.email.trim(),
      telefono: solicitud.telefono.trim(),
      es_cliente_existente: solicitud.esClienteExistente
    })
    if (error) return { success: false, error: error.message }
    return { success: true, data: null }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

/** Reclamo público (mismo formulario que /reclamos). */
async function crearReclamoAtencion(reclamo: {
  cliente_nombre?: string | null
  cliente_email?: string | null
  cliente_telefono?: string | null
  descripcion: string
  prioridad?: string
  estado?: string
  sector_id?: number | null
  numero_op?: string | null
  foto_producto_url?: string | null
}): Promise<ApiResponse<{ id: number }>> {
  if (!supabase) return sinConexion
  try {
    const { data, error } = await supabase.rpc('crear_reclamo_atencion', {
      p_cliente_nombre: reclamo.cliente_nombre || null,
      p_cliente_email: reclamo.cliente_email || null,
      p_descripcion: reclamo.descripcion,
      p_prioridad: reclamo.prioridad || 'media',
      p_estado: reclamo.estado || 'nuevo',
      p_sector_id: reclamo.sector_id ?? null,
      p_cliente_telefono: reclamo.cliente_telefono || null,
      p_numero_op: reclamo.numero_op || null,
      p_foto_producto_url: reclamo.foto_producto_url || null
    })
    if (error) return { success: false, error: error.message }
    const reclamoId = (data as { id?: number } | null)?.id
    if (!reclamoId) return { success: false, error: 'No se obtuvo el ID del reclamo' }
    return { success: true, data: { id: reclamoId } }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : 'Error al crear reclamo' }
  }
}

/** Reclamos públicos por email o teléfono. */
async function buscarReclamosPublico(
  email: string,
  telefono: string
): Promise<
  ApiResponse<Array<{ id: number; descripcion: string; estado: string; numero_op: string | null; foto_producto_url: string | null; created_at: string }>>
> {
  if (!supabase) return sinConexion
  try {
    const { data, error } = await supabase.rpc('buscar_reclamos_publico', {
      p_email: email?.trim() || null,
      p_telefono: telefono?.trim() || null
    })
    if (error) return { success: false, error: error.message }
    return {
      success: true,
      data: (data || []) as Array<{ id: number; descripcion: string; estado: string; numero_op: string | null; foto_producto_url: string | null; created_at: string }>
    }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : 'Error al buscar reclamos' }
  }
}

export const portalPublicApi = {
  getArticulosEmpresa,
  getCatalogoComercial,
  getArticulosMasVendidosPortal,
  obtenerImagenesArticuloPortal,
  getSatisfaccionEntregaPorOps,
  crearSolicitudRegistroCliente,
  crearReclamoAtencion,
  buscarReclamosPublico
}
