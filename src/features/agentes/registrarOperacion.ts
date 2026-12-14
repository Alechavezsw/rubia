import apiService from '../../services/api'
import { marcarObservacionesPreciosSinIva } from '../../constants/ventasListasPrecio'
import type { ClienteRecord, PresupuestoVentaItemRecord, PresupuestoVentaRecord, Venta } from '../../types/api'
import { nombreSinRepeticion } from '../../utils/buscarClienteMatch'
import { crearOpDesdeVenta } from '../../utils/crearOpDesdeVenta'
import { getArgentinaDateString } from '../../utils/dateUtils'
import { isLikelyNetworkError } from '../../utils/syncQueue'
import {
  armarCobro,
  descripcionConUnidad,
  importeLinea,
  nombreCliente,
  vencimientoDesde,
  type ClienteOperacion,
  type CobroElegido,
  type PresupuestoOperacion,
  type VentaOperacion
} from './operacion'

type Quien = { id: number; nombre: string }

/** Se cortó la conexión mientras guardaba: puede haber quedado registrada. No se reintenta sola. */
export class ResultadoIncierto extends Error {}

const fallo = (msg: string | undefined, porDefecto: string): Error =>
  isLikelyNetworkError(msg) ? new ResultadoIncierto('Se cortó la conexión al guardar.') : new Error(msg || porDefecto)

async function obtenerCliente(c: ClienteOperacion, condicionIva: string): Promise<ClienteRecord> {
  if (c.id_cliente) {
    const r = await apiService.getClientePorId(c.id_cliente)
    if (!r.success || !r.data) throw new Error(r.error || 'No se encontró el cliente.')
    return r.data
  }
  const r = await apiService.buscarOCrearCliente({
    nombre: nombreCliente(c),
    dni_cuit: c.dni_cuit || undefined,
    telefono: c.telefono || undefined,
    email: c.email || undefined,
    direccion: c.direccion || undefined,
    condicion_iva: condicionIva || undefined
  })
  if (!r.success || !r.data) throw new Error(r.error || 'No se pudo dar de alta al cliente.')
  return r.data
}

export type VentaRegistrada = { idVenta: number; numero: string; numeroOp?: string; avisos: string[] }

/**
 * Registra la venta completa con los mismos pasos que Venta rápida: cliente, venta con ítems,
 * stock, caja, cobro parcial, presupuesto convertido, comprobante y OP. No factura.
 * Una vez creada la venta, lo que falle después vuelve como aviso y no la deshace.
 */
export async function registrarVenta(
  v: VentaOperacion,
  cobro: CobroElegido,
  opts: { condicionIva: string; comprobante: File | null; quien: Quien }
): Promise<VentaRegistrada> {
  const { quien } = opts
  if (v.presupuesto) {
    const r = await apiService.obtenerDetallePresupuestoVenta(v.presupuesto.id)
    if (!r.success || !r.data) throw new Error(r.error || 'No se pudo leer el presupuesto.')
    if (r.data.presupuesto.estado === 'convertido') throw new Error(`${v.presupuesto.numero} ya se convirtió en venta.`)
  }
  const cliente = await obtenerCliente(v.cliente, opts.condicionIva)
  if (v.cliente.id_cliente && !cliente.condicion_iva && opts.condicionIva) {
    await apiService.actualizarClienteDatos(cliente.id, { condicion_iva: opts.condicionIva }, quien.id)
  }
  const pago = armarCobro(v, cobro)
  const fecha = getArgentinaDateString()
  const items = v.items.map((l) => ({
    id_articulo_stock: l.id_articulo_stock ?? null,
    codigo_articulo: l.codigo_articulo ?? null,
    descripcion: descripcionConUnidad(l),
    cantidad: l.cantidad,
    precio_unitario: l.precio_unitario,
    descuento: l.descuento,
    observaciones: l.observaciones ?? null
  }))
  const datosVenta = {
    cliente_nombre: cliente.nombre,
    cliente_telefono: cliente.telefono || undefined,
    cliente_email: cliente.email || undefined,
    cliente_dni_cuit: cliente.dni_cuit || undefined,
    cliente_empresa: cliente.empresa || undefined,
    cliente_direccion: cliente.direccion || undefined,
    valor_total: pago.total,
    metodo_pago: pago.metodo,
    estado_pago: pago.estado,
    fecha_venta: fecha,
    id_vendedor: quien.id,
    nombre_vendedor: quien.nombre,
    id_cliente: cliente.id || undefined,
    observaciones: pago.observaciones,
    detalle_pago: pago.detalle
  }
  const r = await apiService.crearVentaConItems({ venta: datosVenta, items })
  if (!r.success || !r.data) throw fallo(r.error, 'No se pudo registrar la venta.')
  const { id: idVenta, numero_venta: numero } = r.data

  const avisos: string[] = []
  const paso = async (siFalla: string, fn: () => Promise<{ success: boolean; error?: string } | void>) => {
    try {
      const res = await fn()
      if (res && !res.success) avisos.push(`${siFalla}: ${res.error || 'error desconocido'}`)
    } catch (e) {
      avisos.push(`${siFalla}: ${e instanceof Error ? e.message : 'error desconocido'}`)
    }
  }

  const now = new Date().toISOString()
  let venta = {
    ...datosVenta,
    id: idVenta,
    numero_venta: numero,
    id_op: 0,
    numero_op: '',
    created_at: now,
    updated_at: now
  } as Venta

  if (v.presupuesto) {
    const p = v.presupuesto
    await paso(`${p.numero} no quedó marcado como convertido`, () => apiService.vincularPresupuestoVentaAVenta(p.id, idVenta, quien))
  }
  for (const l of v.items) {
    if (l.id_articulo_stock || !l.id_articulo_empresa) continue
    const idArticuloEmpresa = l.id_articulo_empresa
    await paso(`No se descontó stock de ${l.descripcion}`, () =>
      apiService.descontarStockComercialArticulo({
        idArticuloEmpresa,
        cantidadVendida: l.cantidad,
        canal: 'mostrador',
        idVenta,
        numeroReferencia: numero,
        permitirStockNegativo: true
      })
    )
  }
  if (pago.parcial != null) {
    const monto = pago.parcial
    await paso('La venta quedó sin el cobro de la seña: cargalo desde Ventas', async () => {
      const reg = await apiService.registrarCobroVenta({
        id_venta: idVenta,
        monto,
        fecha_pago: fecha,
        metodo_pago: pago.metodo,
        caja_slug: null,
        usuario_nombre: quien.nombre,
        observaciones: 'Cobro parcial (RubiaAI)'
      })
      if (!reg.success || !reg.data) return reg
      venta = { ...venta, ...reg.data.venta }
      const { forceResyncVenta } = await import('../control-cajas/plotlabVentaCajaSync')
      const caja = await forceResyncVenta(venta, { actorId: quien.id, actorNombre: quien.nombre })
      if (!caja.ok && !caja.omitido) avisos.push(`La seña se cobró pero no entró en caja: ${caja.error}`)
    })
  }
  if (pago.metodo === 'Cuenta Corriente') void apiService.calcularScoringCuentaCorriente(cliente.id, quien.id)
  if (opts.comprobante) {
    const archivo = opts.comprobante
    await paso('No se pudo adjuntar el comprobante', () => apiService.subirComprobantePagoVenta(idVenta, archivo))
  }

  let numeroOp: string | undefined
  if (v.op && v.fecha_entrega) {
    const op = v.op
    const fechaEntrega = v.fecha_entrega
    await paso('La OP no se creó: hacela desde la venta', async () => {
      const creada = await crearOpDesdeVenta(venta, {
        sectores: op.sectores,
        descripcion: op.descripcion,
        fechaEntrega,
        prioridad: op.prioridad,
        metros: op.metros_cuadrados,
        creadorNombre: quien.nombre
      })
      numeroOp = creada.numeroOp
    })
  }
  window.dispatchEvent(new CustomEvent('venta-creada', { detail: { ventaId: idVenta, numeroVenta: numero } }))
  return { idVenta, numero, numeroOp, avisos }
}

export async function registrarPresupuesto(p: PresupuestoOperacion, quien: Quien): Promise<{ id: number; numero: string }> {
  const c = p.cliente
  const id = c.id_cliente ?? (await obtenerCliente(c, '')).id
  const r = await apiService.crearPresupuestoVenta({
    id_cliente: id,
    cliente_nombre: nombreSinRepeticion(c.nombre),
    cliente_telefono: c.telefono || undefined,
    cliente_email: c.email || undefined,
    cliente_dni_cuit: c.dni_cuit || undefined,
    cliente_empresa: c.empresa || undefined,
    cliente_direccion: c.direccion || undefined,
    id_vendedor: quien.id,
    nombre_vendedor: quien.nombre,
    items: p.items.map((l) => ({
      id_articulo_stock: l.id_articulo_stock,
      codigo_articulo: l.codigo_articulo,
      descripcion: descripcionConUnidad(l),
      cantidad: l.cantidad,
      precio_unitario: l.precio_unitario,
      descuento: l.descuento,
      precio_total: importeLinea(l),
      observaciones: l.observaciones
    })),
    fecha_vencimiento: vencimientoDesde(getArgentinaDateString(), p.validez_dias),
    observaciones_cliente: p.observaciones_cliente || undefined,
    observaciones_internas: marcarObservacionesPreciosSinIva(p.observaciones_internas, p.sin_iva),
    estado: 'borrador',
    tipo_lista_precio: p.tipo_lista,
    formas_pago: p.formas_pago
  })
  if (!r.success || !r.data) throw fallo(r.error, 'No se pudo guardar el presupuesto.')
  return { id: r.data.id, numero: r.data.numero_presupuesto }
}

/** Descarga el PDF (y abre WhatsApp si se pide) y pasa el borrador a «enviado», igual que el formulario. */
export async function enviarPresupuesto(id: number, medio: 'pdf' | 'whatsapp', quien: Quien): Promise<void> {
  const r = await apiService.obtenerDetallePresupuestoVenta(id)
  if (!r.success || !r.data) throw new Error(r.error || 'No se pudo leer el presupuesto.')
  const presupuesto = r.data.presupuesto as PresupuestoVentaRecord
  const items = r.data.items as PresupuestoVentaItemRecord[]
  const pdf = await import('../../utils/presupuestoVentaPdf')
  await (medio === 'whatsapp' ? pdf.enviarPresupuestoPorWhatsapp(presupuesto, items) : pdf.descargarPresupuestoVentaPDF(presupuesto, items))
  if (presupuesto.estado === 'borrador') await apiService.actualizarEstadoPresupuestoVenta(id, 'enviado', undefined, quien)
}
