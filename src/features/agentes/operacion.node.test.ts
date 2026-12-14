import assert from 'node:assert/strict'
import test from 'node:test'
import { fechaEntregaDesdeVenta } from '../../utils/fechaEntregaVenta'
import {
  armarCobro,
  condicionIvaDe,
  descripcionConUnidad,
  leerPesos,
  operacionVencida,
  problemaPresupuesto,
  problemaVenta,
  totalOperacion,
  vencimientoDesde,
  type CobroElegido,
  type VentaOperacion
} from './operacion'

const venta = (extra: Partial<VentaOperacion> = {}): VentaOperacion => ({
  cliente: { id_cliente: 7, nombre: 'Ana', dni_cuit: '', telefono: '', email: '', empresa: '', direccion: '' },
  observaciones: '',
  items: [
    { descripcion: 'Vinilo', unidad_medida: 'm2', cantidad: 1.5, precio_unitario: 10000, descuento: 1000 },
    { descripcion: 'Diseño', cantidad: 1, precio_unitario: 6000, descuento: 0 }
  ],
  ...extra
})
const cobro = (extra: Partial<CobroElegido> = {}): CobroElegido => ({ metodo: 'Efectivo', pendiente: false, monto: null, cuenta: null, ...extra })
const opts = { condicionIva: 'Consumidor Final', comprobante: false, exigeComprobante: true }

test('total con descuento en pesos y cantidades con decimales', () => {
  assert.equal(totalOperacion(venta().items), 20000)
})

test('la unidad se agrega una sola vez', () => {
  assert.equal(descripcionConUnidad(venta().items[0]), 'Vinilo (m²)')
  assert.equal(descripcionConUnidad({ ...venta().items[0], descripcion: 'Vinilo (m²)' }), 'Vinilo (m²)')
  assert.equal(descripcionConUnidad(venta().items[1]), 'Diseño (un)')
})

test('estado del cobro: todo, seña, sin pagar y cuenta corriente', () => {
  assert.deepEqual([armarCobro(venta(), cobro()).estado, armarCobro(venta(), cobro()).detalle], ['Pagado', { monto_recibido: 20000, vuelto: 0 }])
  const s = armarCobro(venta(), cobro({ monto: 5000 }))
  assert.deepEqual([s.estado, s.parcial, s.detalle], ['Parcial', 5000, null])
  const p = armarCobro(venta(), cobro({ pendiente: true }))
  assert.deepEqual([p.estado, p.metodo], ['Pendiente', undefined])
  assert.equal(armarCobro(venta(), cobro({ metodo: 'Cuenta Corriente' })).estado, 'Pendiente')
})

test('no deja registrar si falta algo', () => {
  assert.equal(problemaVenta(venta(), cobro(), opts), null)
  assert.match(problemaVenta(venta(), cobro({ metodo: '' }), opts)!, /cómo paga/)
  assert.match(problemaVenta(venta(), cobro(), { ...opts, condicionIva: '' })!, /IVA/)
  assert.match(problemaVenta(venta(), cobro({ monto: 20000 }), opts)!, /seña/)
  assert.match(problemaVenta(venta(), cobro({ monto: 0 }), opts)!, /seña/)
  assert.match(problemaVenta(venta(), cobro({ metodo: 'Mercado Pago' }), opts)!, /Venta rápida/)
  assert.match(problemaVenta(venta({ items: [{ descripcion: 'X', cantidad: 1, precio_unitario: 0, descuento: 0 }] }), cobro(), opts)!, /precio/)
  const sinFicha = venta({ cliente: { ...venta().cliente, id_cliente: null } })
  assert.match(problemaVenta(sinFicha, cobro({ metodo: 'Cuenta Corriente' }), opts)!, /habilitado/)
})

test('la transferencia pide cuenta y comprobante', () => {
  const t = cobro({ metodo: 'Transferencia' })
  assert.match(problemaVenta(venta(), t, opts)!, /cuenta/)
  const conCuenta = { ...t, cuenta: { id: 3, nombre: 'Galicia' } }
  assert.match(problemaVenta(venta(), conCuenta, opts)!, /comprobante/)
  assert.equal(problemaVenta(venta(), conCuenta, { ...opts, comprobante: true }), null)
  assert.equal(armarCobro(venta(), conCuenta).detalle?.id_cuenta_bancaria, 3)
})

test('la fecha prometida queda escrita de forma que la ficha la herede', () => {
  const { observaciones } = armarCobro(venta({ fecha_entrega: '2026-12-18', observaciones: 'Frente' }), cobro())
  assert.equal(fechaEntregaDesdeVenta({ fecha_venta: '2026-12-14', observaciones }), '2026-12-18')
})

test('con CUIT sin condición de IVA hay que preguntarla', () => {
  assert.equal(condicionIvaDe({ ...venta().cliente, dni_cuit: '30-28888888-0' }), '')
  assert.equal(condicionIvaDe({ ...venta().cliente, dni_cuit: '30-28888888-0', condicion_iva: 'Exento' }), 'Exento')
  assert.equal(condicionIvaDe(venta().cliente), 'Consumidor Final')
})

test('montos escritos a mano, validez y vencimiento de la tarjeta', () => {
  assert.deepEqual(['12.500', '12500,50', '12500.5', '$ 1.200.000', ''].map(leerPesos), [12500, 12500.5, 12500.5, 1200000, 0])
  assert.equal(vencimientoDesde('2026-12-20', 15), '2027-01-04')
  assert.equal(vencimientoDesde('2026-12-20', null), undefined)
  assert.equal(operacionVencida(1, 2), false)
  assert.equal(operacionVencida(undefined), true)
  assert.equal(operacionVencida(1, 13 * 3600 * 1000), true)
})

test('presupuesto sin cliente no se guarda', () => {
  const base = { observaciones_cliente: '', observaciones_internas: '', sin_iva: false, tipo_lista: 'lista_1' as const, formas_pago: [], items: venta().items }
  assert.equal(problemaPresupuesto({ ...base, cliente: venta().cliente }), null)
  assert.match(problemaPresupuesto({ ...base, cliente: { ...venta().cliente, id_cliente: null, nombre: ' ' } })!, /cliente/)
})
