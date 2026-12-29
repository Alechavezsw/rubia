import { guardarBlob } from '../../utils/descargarArchivo'
import { DocumentoPdf, hoyAr, nombreArchivo, type FilaTotal } from '../../utils/documentos/kitPdf'
import { formatoFecha, formatoMonto } from '../concesionaria/logica'
import { cuentaVenta, MEDIOS, type VentaLocal } from './logica'

/** Presupuesto o comprobante interno de una venta del local. No es factura. */
export async function descargarVenta(v: VentaLocal): Promise<void> {
  const presupuesto = v.estado === 'presupuesto'
  const pdf = await DocumentoPdf.crear({
    titulo: presupuesto ? 'Presupuesto' : v.estado === 'anulada' ? 'Venta anulada' : 'Venta', letra: 'X', leyendaLetra: 'NO FISCAL', numero: v.numero, etiquetaNumero: 'Equipamiento N°',
    fecha: v.fecha ? formatoFecha(v.fecha) : hoyAr(), campos: [], sello: 'ORIGINAL', pie: 'Documento no válido como factura'
  })
  pdf.bloque([['Cliente: ', v.cliente_nombre], ['DNI / CUIT: ', v.cliente_dni || '-']], [['Teléfono: ', v.cliente_telefono || '-'], ['Vendedor: ', v.vendedor || '-']], 'Cliente')
  pdf.tabla(
    [{ titulo: 'Descripción', ancho: 100 }, { titulo: 'Cant.', ancho: 20, alinear: 'right' }, { titulo: 'Precio', ancho: 35, alinear: 'right' }, { titulo: 'Importe', ancho: 35, alinear: 'right' }],
    v.items.map((i) => ({ celdas: [i.descripcion, String(i.cantidad), formatoMonto(i.precio), formatoMonto(i.cantidad * i.precio)], detalle: '' })),
    { colDescripcion: 0, vacio: 'Sin artículos' }
  )
  const c = cuentaVenta(v)
  const totales: FilaTotal[] = []
  if (v.descuento) totales.push({ label: 'Subtotal', value: formatoMonto(c.subtotal) }, { label: 'Descuento', value: `-${formatoMonto(v.descuento)}` })
  totales.push({ label: 'TOTAL', value: formatoMonto(c.total), fuerte: true })
  for (const p of v.pagos) totales.push({ label: `${p.monto < 0 ? 'Devuelto' : 'Cobrado'} ${formatoFecha(p.fecha)}, ${MEDIOS[p.medio]}`, value: formatoMonto(-p.monto) })
  if (v.estado === 'confirmada' && c.saldo) totales.push({ label: 'SALDO', value: formatoMonto(c.saldo), fuerte: true })
  pdf.totales(totales)
  guardarBlob(pdf.finalizar().output('blob'), nombreArchivo(`${presupuesto ? 'Presupuesto' : 'Venta'}_${v.numero}`))
}
