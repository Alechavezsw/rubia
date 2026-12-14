import { guardarBlob } from '../../utils/descargarArchivo'
import { DocumentoPdf, hoyAr, nombreArchivo, type CampoBloque, type FilaTotal } from '../../utils/documentos/kitPdf'
import { cuenta, cuotaFrancesa, formatoFecha, formatoMonto } from './logica'
import type { Operacion, Vehiculo } from './tipos'

/** Presupuesto o comprobante interno de la operación, para que el cliente firme. No es factura. */
export async function buildOperacionPdf(o: Operacion, v: Vehiculo | undefined, opciones: { logoDataUrl?: string | null } = {}) {
  const presupuesto = o.estado === 'presupuesto'
  const pdf = await DocumentoPdf.crear(
    {
      titulo: presupuesto ? 'Presupuesto' : 'Reserva',
      letra: 'X',
      leyendaLetra: 'NO FISCAL',
      numero: o.numero,
      etiquetaNumero: 'Operación N°',
      fecha: hoyAr(),
      campos: o.reserva_vence && !presupuesto ? [['Reserva hasta: ', formatoFecha(o.reserva_vence)]] : [],
      sello: 'ORIGINAL',
      pie: 'Documento no válido como factura'
    },
    undefined,
    opciones
  )
  const izq: CampoBloque[] = [['Cliente: ', o.cliente_nombre], ['DNI / CUIT: ', o.cliente_dni || '-']]
  const der: CampoBloque[] = [['Teléfono: ', o.cliente_telefono || '-'], ['Vendedor: ', o.vendedor || '-']]
  pdf.bloque(izq, der, 'Cliente')

  const detalle = v
    ? [v.dominio && `Dominio ${v.dominio}`, v.km != null && `${v.km.toLocaleString('es-AR')} km`, v.color, v.motor_nro && `Motor ${v.motor_nro}`, v.chasis_nro && `Chasis ${v.chasis_nro}`].filter(Boolean).join(' · ')
    : ''
  const filas = [{ celdas: [o.vehiculo_desc, formatoMonto(o.precio, o.moneda)], detalle }]
  if (o.gastos_transferencia) filas.push({ celdas: ['Transferencia y gastos', formatoMonto(o.gastos_transferencia, o.moneda)], detalle: '' })
  if (o.descuento) filas.push({ celdas: ['Descuento', `-${formatoMonto(o.descuento, o.moneda)}`], detalle: '' })
  pdf.tabla([{ titulo: 'Descripción', ancho: 145 }, { titulo: 'Importe', ancho: 45, alinear: 'right' }], filas, { colDescripcion: 0, vacio: 'Sin ítems' })

  const c = cuenta(o)
  const totales: FilaTotal[] = [{ label: 'TOTAL', value: formatoMonto(c.total, o.moneda), fuerte: true }]
  if (o.permuta) totales.push({ label: 'Usado en parte de pago', value: `-${formatoMonto(c.permuta, o.moneda)}` })
  if (c.financiado) totales.push({ label: 'Financiado', value: `-${formatoMonto(c.financiado, o.moneda)}` })
  if (c.cobrado) totales.push({ label: 'Recibido', value: `-${formatoMonto(c.cobrado, o.moneda)}` })
  if (totales.length > 1) totales.push({ label: 'SALDO', value: formatoMonto(c.saldo, o.moneda), fuerte: true })
  pdf.totales(totales)

  if (o.permuta) {
    const p = o.permuta
    pdf.seccion('Usado que entrega el cliente', [p.marca, p.modelo, p.anio, p.dominio && `dominio ${p.dominio}`, p.km != null && `${p.km.toLocaleString('es-AR')} km`].filter(Boolean).join(' '))
  }
  if (c.financiado && o.cuotas) {
    const cuota = o.tna != null ? `, cuota estimada ${formatoMonto(Math.round(cuotaFrancesa(c.financiado, o.tna, o.cuotas)), o.moneda)} (TNA ${String(o.tna).replace('.', ',')} %, sin gastos ni seguros)` : ''
    pdf.seccion('Financiación', `${o.entidad ? `${o.entidad}: ` : ''}${o.cuotas} cuotas${cuota}. Sujeta a aprobación de la entidad.`)
  }
  pdf.firmas(['Conforme del cliente (firma y aclaración)', 'Rubia Motors'])
  return pdf.finalizar()
}

export async function descargarOperacion(o: Operacion, v: Vehiculo | undefined): Promise<void> {
  guardarBlob((await buildOperacionPdf(o, v)).output('blob'), nombreArchivo(`${o.estado === 'presupuesto' ? 'Presupuesto' : 'Operacion'}_${o.numero}`))
}
