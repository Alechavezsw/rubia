import { PAGO_MIXTO, resumenDetallePago, type MedioPagoCodigo, type VentaDetallePago } from '../../constants/ventasCondicionesPago'
import { inferirCondicionIva, normalizarCondicionIvaCliente } from '../../utils/afipFacturaUi'
import { etiquetaUnidadCorta, importeLineaVenta, unidadDesdeDescripcionItem } from '../../utils/unidadPrecio'

/**
 * Venta o presupuesto que armó RubiaAI (ver preparar_venta / preparar_presupuesto en
 * api/_lib/claude/comercial.ts). Acá está solo la lógica: qué falta y qué se guarda.
 */

export type LineaOperacion = {
  id_articulo_stock?: number
  id_articulo_empresa?: number
  codigo_articulo?: string
  descripcion: string
  unidad_medida?: string
  cantidad: number
  precio_unitario: number
  /** En pesos. */
  descuento: number
  observaciones?: string
}

export type ClienteOperacion = {
  id_cliente: number | null
  condicion_iva?: string
  nombre: string
  dni_cuit: string
  telefono: string
  email: string
  empresa: string
  direccion: string
}

export type VentaOperacion = {
  cliente: ClienteOperacion
  observaciones: string
  items: LineaOperacion[]
  lista?: 'lista_1' | 'lista_2'
  cobro?: { metodo: string; monto: number | null; pendiente: boolean }
  fecha_entrega?: string
  op?: { sectores: string[]; descripcion: string; prioridad: string; metros_cuadrados: number | null } | null
  presupuesto?: { id: number; numero: string } | null
}

export type PresupuestoOperacion = {
  cliente: ClienteOperacion
  observaciones_cliente: string
  observaciones_internas: string
  sin_iva: boolean
  tipo_lista: 'lista_1' | 'lista_2'
  formas_pago: string[]
  validez_dias?: number | null
  items: LineaOperacion[]
}

/** Lo que el usuario termina de definir en la tarjeta. */
export type CobroElegido = {
  metodo: MedioPagoCodigo | ''
  /** Todavía no pagó nada. */
  pendiente: boolean
  /** Seña o pago parcial; null = paga todo. */
  monto: number | null
  cuenta?: { id: number; nombre: string; banco?: string | null; cbu?: string | null; alias_cvu?: string | null; titular?: string | null } | null
}

/** Medios que necesitan datos o pasos propios (QR, cheque, desglose): se cobran desde Venta rápida. */
export const MEDIOS_SOLO_FORMULARIO: string[] = ['Mercado Pago', 'Cheque', PAGO_MIXTO]

/** Pasadas estas horas los precios y la deuda pueden haber cambiado: se vuelve a pedir. */
const VENCE_MS = 12 * 60 * 60 * 1000
export const operacionVencida = (creada: number | undefined, ahora = Date.now()): boolean => !creada || ahora - creada > VENCE_MS

/** «12.500», «12500,50» o «12500.5» → número; 0 si no se entiende. */
export function leerPesos(raw: string): number {
  const s = raw.replace(/[^\d.,]/g, '')
  const n = Number(s.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s)
  return Number.isFinite(n) ? n : 0
}

const r2 = (n: number) => Math.round(n * 100) / 100

export const importeLinea = (l: LineaOperacion): number => importeLineaVenta(l.precio_unitario, l.cantidad, l.descuento)
export const totalOperacion = (items: LineaOperacion[]): number => r2(items.reduce((s, l) => s + importeLinea(l), 0))

export const nombreCliente = (c: ClienteOperacion): string => c.nombre.trim() || 'Consumidor Final'

export const condicionIvaDe = (c: ClienteOperacion): string =>
  normalizarCondicionIvaCliente(c.condicion_iva) || inferirCondicionIva(c.dni_cuit)

/** La unidad va al final de la descripción, como la guardan los formularios. */
export function descripcionConUnidad(l: LineaOperacion): string {
  const d = l.descripcion.trim()
  return unidadDesdeDescripcionItem(d) ? d : `${d} (${etiquetaUnidadCorta(l.unidad_medida || 'u')})`
}

function problemaLineas(items: LineaOperacion[]): string | null {
  if (!items.length) return 'No hay líneas para guardar.'
  const mala = items.find((l) => !l.descripcion.trim() || !(l.cantidad > 0))
  if (mala) return `Revisá la línea «${mala.descripcion || 'sin descripción'}».`
  const sinPrecio = items.find((l) => !(l.precio_unitario > 0))
  if (sinPrecio) return `Falta el precio de «${sinPrecio.descripcion}».`
  if (items.some((l) => importeLinea(l) < 0)) return 'Hay un descuento mayor que el importe de la línea.'
  return null
}

/** Qué falta para poder registrar la venta, o null si está lista. */
export function problemaVenta(
  v: VentaOperacion,
  cobro: CobroElegido,
  opts: { condicionIva: string; comprobante: boolean; exigeComprobante: boolean }
): string | null {
  const lineas = problemaLineas(v.items)
  if (lineas) return lineas
  if (!opts.condicionIva) return 'Elegí la condición de IVA del cliente.'
  if (cobro.pendiente) return null
  if (!cobro.metodo) return 'Elegí cómo paga.'
  if (MEDIOS_SOLO_FORMULARIO.includes(cobro.metodo)) return `${cobro.metodo} se cobra desde Venta rápida.`
  if (cobro.metodo === 'Cuenta Corriente') return v.cliente.id_cliente ? null : 'Para cuenta corriente hace falta un cliente habilitado.'
  if (cobro.monto != null && !(cobro.monto > 0 && cobro.monto < totalOperacion(v.items))) return 'La seña tiene que ser mayor a 0 y menor al total.'
  if (cobro.metodo === 'Transferencia') {
    if (!cobro.cuenta) return 'Elegí a qué cuenta transfirió.'
    if (opts.exigeComprobante && !opts.comprobante) return 'Adjuntá el comprobante de la transferencia.'
  }
  return null
}

export const problemaPresupuesto = (p: PresupuestoOperacion): string | null =>
  problemaLineas(p.items) ?? (p.cliente.id_cliente || p.cliente.nombre.trim() ? null : 'Falta el nombre del cliente.')

/** Estado de pago, detalle y observaciones con los que se guarda la venta. */
export function armarCobro(v: VentaOperacion, cobro: CobroElegido) {
  const total = totalOperacion(v.items)
  const cc = cobro.metodo === 'Cuenta Corriente'
  const parcial = !cobro.pendiente && !cc && cobro.monto != null ? r2(cobro.monto) : null
  const estado: 'Pendiente' | 'Parcial' | 'Pagado' = cobro.pendiente || cc ? 'Pendiente' : parcial != null ? 'Parcial' : 'Pagado'
  const detalle: VentaDetallePago = {}
  if (!cobro.pendiente && cobro.metodo === 'Transferencia' && cobro.cuenta) {
    const c = cobro.cuenta
    detalle.id_cuenta_bancaria = c.id
    detalle.banco_destino = c.banco || c.nombre
    if (c.cbu) detalle.cbu = c.cbu
    if (c.alias_cvu) detalle.alias = c.alias_cvu
    if (c.titular) detalle.titular_cuenta = c.titular
  }
  if (estado === 'Pagado' && cobro.metodo === 'Efectivo') {
    detalle.monto_recibido = total
    detalle.vuelto = 0
  }
  const conDetalle = Object.keys(detalle).length > 0
  // Con esta frase la ficha que se cree después desde la venta hereda la fecha (fechaEntregaDesdeVenta).
  const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.fecha_entrega ?? '')
  const observaciones = [
    v.observaciones.trim(),
    f ? `Entrega pedida para el ${f[3]}/${f[2]}/${f[1]}.` : '',
    conDetalle ? `Pago: ${resumenDetallePago(detalle)}` : '',
    'Registrada con PlotAI.'
  ]
    .filter(Boolean)
    .join('\n')
  return { total, parcial, estado, metodo: cobro.pendiente ? undefined : (cobro.metodo as MedioPagoCodigo), detalle: conDetalle ? detalle : null, observaciones }
}

/** Fecha de vencimiento del presupuesto a partir de los días de validez. */
export function vencimientoDesde(hoy: string, dias: number | null | undefined): string | undefined {
  if (!dias || dias <= 0) return undefined
  const d = new Date(`${hoy}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + Math.round(dias))
  return d.toISOString().slice(0, 10)
}
