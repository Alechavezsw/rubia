import apiService from '../services/api'
import type { Venta } from '../types/api'
import { cobroDesdeVenta, cobroOpToTaskFields } from './opCobroEstado'

export type OpDeVenta = {
  sectores: string[]
  descripcion: string
  /** YYYY-MM-DD. Sin fecha, createOrden pondría la de hoy y la ficha nacería vencida. */
  fechaEntrega: string
  prioridad: string
  complejidad?: string
  horaEstimada?: string | null
  etiquetas?: string[]
  metros?: number | null
  portada?: { url: string; nombre: string } | null
  creadorNombre: string
}

/** Crea la ficha de una venta con su número, hereda cómo se cobró y deja la venta vinculada. */
export async function crearOpDesdeVenta(venta: Venta, op: OpDeVenta): Promise<{ id: number; numeroOp: string }> {
  const primer = op.sectores[0]
  const cobroVenta = cobroDesdeVenta(venta)
  const cobro = cobroOpToTaskFields(cobroVenta.estado, cobroVenta.monto, cobroVenta.saldo)
  const metros = op.metros && op.metros > 0 ? op.metros : null
  const res = await apiService.createOrden({
    numero_op: venta.numero_venta,
    cliente: venta.cliente_nombre,
    dni_cuit: venta.cliente_dni_cuit || undefined,
    telefono_cliente: venta.cliente_telefono || undefined,
    email_cliente: venta.cliente_email || undefined,
    direccion_cliente: venta.cliente_direccion || undefined,
    descripcion: op.descripcion.trim(),
    estado: primer,
    prioridad: op.prioridad,
    complejidad: op.complejidad || 'Media',
    fecha_entrega: op.fechaEntrega,
    hora_estimada: op.horaEstimada,
    sector: primer,
    sector_inicial: primer,
    sectores: op.sectores,
    operario_asignado: null,
    nombre_creador: op.creadorNombre,
    etiquetas: op.etiquetas?.length ? op.etiquetas : null,
    metros_cuadrados: metros,
    foto_url: op.portada?.url || null,
    marcada_pagada: cobro.marcadaPagada,
    sin_pago: cobro.sinPago,
    pago_cuenta_corriente: cobro.pagoCuentaCorriente,
    monto_pago_parcial: cobro.montoPagoParcial,
    monto_saldo_pendiente: cobro.montoSaldoPendiente
  } as Parameters<typeof apiService.createOrden>[0])
  if (!res.success || !res.data) throw new Error(res.error || 'No se pudo crear la OP')
  const orden = res.data
  if (op.portada?.url) await apiService.guardarArchivoOrden(orden.id, op.portada.nombre || 'portada', op.portada.url)
  if (metros) {
    await apiService.actualizarMetrosOrden(orden.id, metros, {
      motivo: 'Carga inicial de metros cuadrados (m²) al crear la OP.'
    })
  }
  await apiService.actualizarVenta(venta.id, { id_op: orden.id, numero_op: orden.numero_op })
  return { id: orden.id, numeroOp: orden.numero_op }
}
