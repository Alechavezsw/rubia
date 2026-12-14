/**
 * Tipos del carrito del Portal de Clientes. El carrito vive en el servidor
 * (api/_lib/portal/carrito.ts); el navegador lo usa por src/services/portalApi.ts.
 */
import type { ArticuloEmpresaRecord } from '../../types/api'

export type CarritoClienteItemRow = {
  id: number
  id_articulo: number
  cantidad: number
  precio_unitario: number
  nombre_articulo: string | null
  articulos_empresa?: ArticuloEmpresaRecord | ArticuloEmpresaRecord[] | null
}

export type CarritoClientePayload = {
  id_carrito: number
  id_cliente: number
  items: Array<{
    id: number
    id_articulo: number
    cantidad: number
    precio_unitario: number
    precio_total: number
    nombre_articulo?: string | null
    articulo: ArticuloEmpresaRecord
  }>
  total: number
  cantidad_items: number
}
