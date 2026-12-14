import type {
  MensajePedidoClienteRecord,
  PedidoClienteDetalle,
  PedidoClienteRecord,
  PresupuestoClienteItemRecord,
  PresupuestoClienteRecord
} from '../../types/api'
import type { CarritoClientePayload } from './commerceCartService'
import { supabase } from '../../services/supabaseClient'
import { plotLabFetch } from '../../utils/plotLabApiOrigin'
import { borrarSesionPortalCliente, leerSesionPortalCliente } from '../utils/portalClienteSesion'

/**
 * Datos privados del Portal de Clientes: todo pasa por /api/portal/accion con el token del cliente.
 * Mismos nombres y respuestas que apiService, para que las pantallas cambien lo mínimo.
 * Los parámetros `idCliente` que reciben algunos métodos se ignoran: el servidor usa el del token.
 */

type ApiResponse<T> = { success: boolean; data?: T; error?: string }

function irAlLogin(): void {
  borrarSesionPortalCliente()
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/cliente/login')) {
    window.location.assign('/cliente/login')
  }
}

export function tokenPortalCliente(): string | null {
  return leerSesionPortalCliente()?.token ?? null
}

async function accion<T>(nombre: string, params: Record<string, unknown> = {}): Promise<ApiResponse<T>> {
  const token = tokenPortalCliente()
  if (!token) {
    irAlLogin()
    return { success: false, error: 'Sesión vencida. Volvé a ingresar.' }
  }
  let resp: Response
  try {
    resp = await plotLabFetch('/api/portal/accion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ accion: nombre, params })
    })
  } catch {
    return { success: false, error: 'Error de conexión. Intentá nuevamente.' }
  }
  if (resp.status === 401) {
    irAlLogin()
    return { success: false, error: 'Sesión vencida. Volvé a ingresar.' }
  }
  const json = (await resp.json().catch(() => null)) as ApiResponse<T> | null
  if (!json) return { success: false, error: `Error del servidor (${resp.status})` }
  return json
}

type ItemPresupuesto = {
  id_articulo: number
  cantidad: number
  precio_unitario?: number
  precio_total?: number
  descripcion_personalizada?: string
}

const portalApi = {
  // Carrito
  getCarritoCliente(_idCliente?: number) {
    return accion<CarritoClientePayload>('carrito.ver')
  },
  setCarritoItemCliente(_idCliente: number, idArticulo: number, cantidad: number) {
    return accion<CarritoClientePayload>('carrito.poner', { idArticulo, cantidad })
  },
  async vaciarCarritoCliente(_idCliente?: number): Promise<ApiResponse<void>> {
    const r = await accion<void>('carrito.vaciar')
    return r.success ? { success: true } : r
  },

  async uploadArchivoCarritoPendienteCliente(
    file: File,
    _idCliente: number,
    idArticulo: number
  ): Promise<ApiResponse<{ nombre: string; url: string; tipo: string; tamano: number }>> {
    if (file.size > 50 * 1024 * 1024) return { success: false, error: 'El archivo no debe superar 50 MB' }
    if (!supabase) return { success: false, error: 'No hay conexión con el almacenamiento' }
    const prep = await accion<{ path: string; token: string; url: string; nombre: string }>('carrito.urlSubida', {
      idArticulo,
      nombre: file.name,
      tamano: file.size
    })
    if (!prep.success || !prep.data) return { success: false, error: prep.error || 'No se pudo preparar la subida' }
    const tipo = file.type || 'application/octet-stream'
    const { error } = await supabase.storage
      .from('pedidos-clientes')
      .uploadToSignedUrl(prep.data.path, prep.data.token, file, { contentType: tipo })
    if (error) return { success: false, error: error.message }
    return { success: true, data: { nombre: prep.data.nombre, url: prep.data.url, tipo, tamano: file.size } }
  },

  // Pedidos
  getPedidosCliente(_idCliente?: number) {
    return accion<PedidoClienteRecord[]>('pedidos.listar')
  },
  getDetallePedidoCliente(idPedido: number) {
    return accion<PedidoClienteDetalle>('pedido.detalle', { idPedido })
  },
  actualizarPedidoCliente(idPedido: number, _idCliente: number, datos: Record<string, unknown>) {
    return accion<PedidoClienteRecord>('pedido.actualizar', { idPedido, datos })
  },
  cancelarPedidoCliente(idPedido: number, _idCliente?: number) {
    return accion<PedidoClienteRecord>('pedido.cancelar', { idPedido })
  },
  /** Solo cotizaciones: las compras se pagan con Mercado Pago. `extras` = descripción y archivos por artículo. */
  crearPedidoDesdeCarritoCliente(input: {
    tipo_intencion: 'compra' | 'cotizacion'
    fecha_limite_deseada?: string
    observaciones_cliente?: string
    es_urgente?: boolean
    requiere_delivery?: boolean
    direccion_delivery?: string
    extras?: Record<number, { descripcion?: string; archivos?: Array<{ url: string; nombre: string; tipo: string; tamano: number }> }>
  }) {
    return accion<PedidoClienteRecord>('pedido.crearDesdeCarrito', input)
  },

  // Presupuestos
  getPresupuestosCliente(_idCliente?: number) {
    return accion<PresupuestoClienteRecord[]>('presupuestos.listar')
  },
  getDetallePresupuestoCliente(idPresupuesto: number) {
    return accion<{
      presupuesto: PresupuestoClienteRecord & { cliente?: unknown }
      items: PresupuestoClienteItemRecord[]
    }>('presupuesto.detalle', { idPresupuesto })
  },
  crearPresupuestoCliente(params: {
    id_cliente?: number
    items: ItemPresupuesto[]
    fecha_vencimiento?: string
    observaciones_cliente?: string
    estado?: 'borrador' | 'enviado'
  }) {
    const { id_cliente: _ignorado, ...resto } = params
    return accion<PresupuestoClienteRecord>('presupuesto.crear', resto)
  },
  actualizarPresupuestoCliente(
    idPresupuesto: number,
    params: {
      items?: ItemPresupuesto[]
      fecha_vencimiento?: string
      observaciones_cliente?: string
      estado?: 'borrador' | 'enviado'
    }
  ) {
    return accion<PresupuestoClienteRecord>('presupuesto.actualizar', { idPresupuesto, ...params })
  },
  enviarPresupuestoCliente(idPresupuesto: number) {
    return accion<PresupuestoClienteRecord>('presupuesto.enviar', { idPresupuesto })
  },

  // OP
  obtenerOpPorNumeroCliente(numeroOp: string, _idCliente?: number) {
    return accion<any>('op.porNumero', { numeroOp })
  },
  obtenerOpPorIdCliente(idOrden: number, _idCliente?: number) {
    return accion<any>('op.porId', { idOrden })
  },

  // Briefs
  listarBriefsPorCliente(_idCliente?: number) {
    return accion<any[]>('briefs.listar')
  },
  /** Devuelve el token del brief nuevo. */
  crearBriefPublico(_usuarioId?: number, _idCliente?: number) {
    return accion<string>('brief.crear')
  },

  // Notificaciones
  listarNotificacionesCliente(_idCliente?: number) {
    return accion<
      Array<{
        id: number
        tipo: string
        titulo: string | null
        mensaje: string
        id_pedido: number | null
        id_reclamo: number | null
        leida: boolean
        created_at: string
      }>
    >('notificaciones.listar')
  },
  contarNotificacionesClienteNoLeidas(_idCliente?: number) {
    return accion<number>('notificaciones.contar')
  },
  marcarNotificacionesClienteLeidas(_idCliente?: number) {
    return accion<number>('notificaciones.marcarLeidas')
  },

  // Mensajes de pedidos
  obtenerMensajesPedido(idPedido: number, _idCliente?: number) {
    return accion<MensajePedidoClienteRecord[]>('mensajes.listar', { idPedido })
  },
  crearMensajePedido(idPedido: number, _idCliente: number, mensaje: string) {
    return accion<MensajePedidoClienteRecord>('mensajes.crear', { idPedido, mensaje })
  },
  listarMensajesPedidoNoLeidosCliente(_idCliente?: number) {
    return accion<Array<{ id_pedido: number; cantidad: number }>>('mensajes.noLeidosPorPedido')
  },
  contarMensajesClienteNoLeidos(_idCliente?: number) {
    return accion<number>('mensajes.contar')
  },
  marcarMensajesPedidoLeidosCliente(idPedido: number, _idCliente?: number) {
    return accion<number>('mensajes.marcarLeidos', { idPedido })
  }
}

export default portalApi
