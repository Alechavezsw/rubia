import type { jsPDF } from 'jspdf'
import { guardarBlob } from '../descargarArchivo'
import {
  DocumentoPdf,
  cantidadTexto,
  fechaDocumento,
  hoyAr,
  money,
  nombreArchivo,
  type CampoBloque,
  type Columna,
  type EmisorPdf,
  type FilaTabla,
  type FilaTotal,
  type OpcionesDocumento
} from './kitPdf'

/**
 * Comprobante interno con formato de factura para entregar mientras no se puede emitir la factura
 * electrónica. No tiene punto de venta fiscal, CAE ni validez impositiva: el número que se imprime
 * es el de la venta y la factura AFIP queda pendiente.
 */
export type DatosFacturaProvisoria = {
  venta: {
    numero_venta: string
    numero_op?: string | null
    fecha_venta?: string | null
    cliente_nombre: string
    cliente_empresa?: string | null
    cliente_dni_cuit?: string | null
    cliente_direccion?: string | null
    cliente_telefono?: string | null
    cliente_email?: string | null
    cliente_condicion_iva?: string | null
    nombre_vendedor?: string | null
    metodo_pago?: string | null
    estado_pago?: string | null
    valor_total?: number | null
    monto_pagado?: number | null
    observaciones?: string | null
  }
  items: Array<{
    codigo_articulo?: string | null
    descripcion: string
    cantidad: number
    precio_unitario: number
    precio_total?: number | null
    descuento?: number | null
    observaciones?: string | null
  }>
  /** Motivo por el que todavía no se emite la factura fiscal. */
  motivo?: string | null
  /** Fecha del documento provisorio; por defecto, hoy. */
  fecha?: string
}

export type TotalesFacturaProvisoria = {
  bruto: number
  descuentos: number
  importeLineas: number
  diferencia: number
  total: number
  cobrado: number
  saldo: number
}

const round2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

export function nombreArchivoFacturaProvisoria(numeroVenta: string): string {
  return nombreArchivo(`Comprobante_provisorio_${numeroVenta}`)
}

function importeLinea(item: DatosFacturaProvisoria['items'][number]): number {
  const calculado = round2((Number(item.cantidad) || 0) * (Number(item.precio_unitario) || 0) - (Number(item.descuento) || 0))
  const guardado = Number(item.precio_total)
  return Number.isFinite(guardado) && guardado !== 0 ? round2(guardado) : calculado
}

export function totalesFacturaProvisoria(datos: DatosFacturaProvisoria): TotalesFacturaProvisoria {
  const bruto = round2(
    datos.items.reduce((s, it) => s + (Number(it.cantidad) || 0) * (Number(it.precio_unitario) || 0), 0)
  )
  const descuentos = round2(datos.items.reduce((s, it) => s + (Number(it.descuento) || 0), 0))
  const importeLineas = round2(datos.items.reduce((s, it) => s + importeLinea(it), 0))
  const totalVenta = Number(datos.venta.valor_total)
  const total = Number.isFinite(totalVenta) && totalVenta !== 0 ? round2(totalVenta) : importeLineas
  const cobrado = round2(Number(datos.venta.monto_pagado) || 0)

  return {
    bruto,
    descuentos,
    importeLineas,
    diferencia: round2(total - importeLineas),
    total,
    cobrado,
    saldo: Math.max(round2(total - cobrado), 0)
  }
}

export async function buildFacturaProvisoriaPdf(
  datos: DatosFacturaProvisoria,
  emisor?: EmisorPdf | null,
  opciones: OpcionesDocumento = {}
): Promise<jsPDF> {
  const { venta } = datos
  const totales = totalesFacturaProvisoria(datos)
  const cancelada = String(venta.estado_pago || '').toLowerCase() === 'cancelado'
  const motivo = (datos.motivo || '').trim() || 'Emisión fiscal pendiente de regularización'

  const pdf = await DocumentoPdf.crear(
    {
      titulo: 'Comprobante provisorio',
      letra: 'X',
      leyendaLetra: 'NO FISCAL',
      numero: venta.numero_venta,
      etiquetaNumero: 'Venta N°',
      fecha: datos.fecha ?? hoyAr(),
      sello: cancelada ? 'CANCELADA' : 'PROVISORIO',
      pie: 'Comprobante provisorio - Documento sin validez fiscal'
    },
    emisor,
    opciones
  )

  pdf.seccion(
    'DOCUMENTO SIN VALIDEZ FISCAL',
    `Documento interno provisorio, sin CAE ni autorización de ARCA/AFIP. No reemplaza el comprobante ` +
      `electrónico autorizado, no sirve para computar crédito fiscal y el número impreso es el de la venta. ` +
      `Motivo: ${motivo}. La emisión definitiva queda pendiente.`
  )

  const contacto = [venta.cliente_telefono, venta.cliente_email].filter(Boolean).join(' - ')
  const izquierda: CampoBloque[] = [
    ['Señor/es: ', venta.cliente_nombre || '-'],
    ['Domicilio: ', venta.cliente_direccion || '-'],
    ['Teléfono / email: ', contacto || '-']
  ]
  if (venta.cliente_empresa) izquierda.splice(1, 0, ['Empresa: ', venta.cliente_empresa])

  const derecha: CampoBloque[] = [
    ['CUIT / DNI: ', venta.cliente_dni_cuit || '-'],
    ['Condición IVA: ', venta.cliente_condicion_iva || '-']
  ]
  if (venta.numero_op) derecha.push(['OP: ', venta.numero_op])
  else if (venta.nombre_vendedor) derecha.push(['Vendedor: ', venta.nombre_vendedor])
  if (venta.fecha_venta) derecha.push(['Fecha de venta: ', fechaDocumento(venta.fecha_venta)])
  pdf.bloque(izquierda, derecha.slice(0, 4), 'Receptor')

  pdf.bloque(
    [
      ['Estado: ', 'Provisorio'],
      ['Comprobante fiscal: ', 'Pendiente de emisión'],
      ['CAE: ', 'Sin CAE']
    ],
    [
      ['Estado de pago: ', venta.estado_pago || '-'],
      ['Forma de pago: ', venta.metodo_pago || '-'],
      ['Vendedor: ', venta.nombre_vendedor || '-']
    ],
    'Situación fiscal y pago'
  )

  const cols: Columna[] = [
    { titulo: '#', ancho: 8, alinear: 'center' },
    { titulo: 'Código', ancho: 20 },
    { titulo: 'Descripción', ancho: 62 },
    { titulo: 'Cantidad', ancho: 22, alinear: 'right' },
    { titulo: 'Precio unit.', ancho: 28, alinear: 'right' },
    { titulo: 'Desc.', ancho: 20, alinear: 'right' },
    { titulo: 'Importe', ancho: 30, alinear: 'right' }
  ]
  const filas: FilaTabla[] = datos.items.map((it, i) => ({
    celdas: [
      String(i + 1),
      it.codigo_articulo || '',
      it.descripcion,
      cantidadTexto(it.cantidad),
      money(it.precio_unitario),
      Number(it.descuento) ? money(Number(it.descuento)) : '-',
      money(importeLinea(it))
    ],
    detalle: it.observaciones || undefined
  }))
  pdf.tabla(cols, filas, { colDescripcion: 2, vacio: 'La venta no tiene líneas cargadas' })

  const filasTotal: FilaTotal[] = []
  if (datos.items.length) {
    filasTotal.push({ label: 'Subtotal', value: money(totales.bruto || totales.importeLineas) })
    if (Math.abs(totales.descuentos) > 0.009) {
      filasTotal.push({ label: 'Descuentos', value: money(-Math.abs(totales.descuentos)) })
    }
    if (Math.abs(totales.diferencia) > 0.009) {
      filasTotal.push({ label: 'Ajuste / diferencia', value: money(totales.diferencia) })
    }
  }
  filasTotal.push({ label: 'TOTAL', value: money(totales.total), fuerte: true })
  filasTotal.push({ label: 'Cobrado', value: money(totales.cobrado) })
  filasTotal.push({
    label: 'Saldo pendiente',
    value: totales.saldo > 0 ? money(totales.saldo) : 'Sin saldo'
  })
  pdf.totales(filasTotal)

  pdf.seccion(
    'Importes',
    'Importes finales de la venta, sin discriminación de IVA por tratarse de un comprobante provisorio no fiscal.'
  )
  pdf.seccion('Observaciones', venta.observaciones)
  if (cancelada) pdf.marcaDeAgua('CANCELADA')
  pdf.firmas(['Rubia Motors', 'Recibe (firma y aclaración)'])
  return pdf.finalizar()
}

export async function descargarFacturaProvisoriaPdf(
  datos: DatosFacturaProvisoria,
  emisor?: EmisorPdf | null,
  opciones: OpcionesDocumento = {}
): Promise<void> {
  const doc = await buildFacturaProvisoriaPdf(datos, emisor, opciones)
  guardarBlob(doc.output('blob'), nombreArchivoFacturaProvisoria(datos.venta.numero_venta))
}
