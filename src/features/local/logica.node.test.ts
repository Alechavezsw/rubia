import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { it } from 'node:test'
import type { OrdenTaller } from '../concesionaria/tipos'
import {
  anularVenta, aPublicoArticulo, articuloVacio, aVentaLocal, cambiosDeStock, cobrarVenta, cuentaVenta, diaArgentina, itemsPedidoWeb, pasarCompra,
  prepararArticulo, prepararCaja, prepararCompra, prepararPresupuesto, prepararVentaApp, puedeCostos, puedeLocal, repartirCobro, resumenCaja, ventaVacia,
  type Articulo, type Cobro, type CompraLocal, type FilaVentaApp, type VentaLocal
} from './logica'

const ahora = new Date('2026-12-29T15:00:00Z')
const jefa = { rol: 'gerencia', quien: 'Ana', ahora }
const vendedor = { rol: 'mostrador', quien: 'Leo', ahora }
const items = [{ id: 'i1', articulo_id: 'a1', descripcion: 'Alarma', cantidad: 2, precio: 1000 }]
const venta = (x: Partial<VentaLocal> = {}): VentaLocal => ({ ...ventaVacia(), id: 'v1', numero: 'LV-0001', creado_en: '', version: 1, cliente_nombre: 'Juan', items, ...x })
const articulo = (x: Partial<Articulo> = {}): Articulo => ({ ...articuloVacio(), id: 'a1', codigo: 'EQ-0001', nombre: 'Alarma', precio: 1000, costo: 600, stock: 5, creado_en: '', version: 1, ...x })

it('la copia del servidor es idéntica', () => {
  assert.equal(readFileSync('api/_lib/local/logica.ts', 'utf8'), readFileSync('src/features/local/logica.ts', 'utf8'))
})

it('quién entra al local y quién ve costos', () => {
  assert.ok(puedeLocal({ rol: 'mostrador' }))
  assert.ok(!puedeCostos({ rol: 'mostrador' }))
  assert.ok(puedeCostos({ rol: 'imprenta', areas: ['equipamiento'] }))
  assert.ok(!puedeLocal({ rol: 'imprenta' }))
  assert.ok(!puedeLocal({ rol: 'mostrador', areas: ['ventas'] }))
  assert.ok(!puedeLocal({ rol: 'operario-bolsa', areas: ['equipamiento'] }))
})

const pago = (medio: Cobro['medio'], monto: number): Cobro => ({ id: medio, fecha: '2026-12-29', medio, monto, nota: '', quien: 'Leo' })
const vendida = (pagos: Cobro[], x: Partial<VentaLocal> = {}) => venta({ estado: 'confirmada', fecha: '2026-12-29', pagos, ...x })

it('cobrar el resto y no cobrar de más', () => {
  const v = vendida([pago('efectivo', 800)], { descuento: 200 })
  assert.equal(cuentaVenta(v).saldo, 1000)
  assert.throws(() => cobrarVenta(v, { medio: 'tarjeta', monto: 1001 }, vendedor), /mayor/)
  assert.throws(() => cobrarVenta(v, { medio: 'tarjeta', monto: -5 }, vendedor), /monto/)
  const c = cobrarVenta(v, { medio: 'tarjeta', monto: 1000 }, vendedor)
  assert.deepEqual([cuentaVenta(c).saldo, c.pagada], [0, true])
})

it('anular devuelve el stock y la plata por el mismo medio, sin borrar los cobros', () => {
  const v = vendida([pago('efectivo', 500), pago('tarjeta', 1500)])
  const a = anularVenta(v, vendedor)
  assert.deepEqual(a.pagos.map((p) => [p.medio, p.monto]), [['efectivo', 500], ['tarjeta', 1500], ['efectivo', -500], ['tarjeta', -1500]])
  assert.deepEqual([...cambiosDeStock(null, v)], [['a1', -2]])
  assert.deepEqual([...cambiosDeStock(v, a)], [['a1', 2]])
  assert.deepEqual([...cambiosDeStock(v, { ...v })], [])
  assert.throws(() => anularVenta(a, vendedor))
})

it('un presupuesto vendido ya no se cambia', () => {
  assert.throws(() => prepararPresupuesto(vendida([]), { items }, vendedor), /vendió/)
  assert.throws(() => prepararPresupuesto(null, { items, descuento: 5000 }, vendedor), /descuento/)
  assert.throws(() => prepararPresupuesto(null, { items: [{ ...items[0], cantidad: 1.5 }] }, vendedor), /entero/)
  assert.equal(prepararPresupuesto(null, { items }, vendedor).cliente_nombre, 'Consumidor final')
})

it('la venta de la app: el total lo hace el servidor y la cuenta corriente queda pendiente', () => {
  const linea = { id_articulo_local: 'a1', descripcion: 'Alarma (u)', cantidad: 2, precio_unitario: 1000, descuento: 100 }
  const v = { cliente_nombre: 'Juan', metodo_pago: 'Efectivo', estado_pago: 'Pagado', valor_total: 1, id_vendedor: 99 }
  const p = prepararVentaApp(v, [linea], undefined, vendedor)
  assert.deepEqual([p.venta.valor_total, p.venta.estado_pago, p.venta.fecha_venta, p.cobrado, p.items[0].id_articulo_local], [1900, 'Pagado', '2026-12-29', null, 'a1'])
  assert.ok(!('id_vendedor' in p.venta))
  assert.equal(prepararVentaApp({ ...v, metodo_pago: 'Cuenta Corriente' }, [linea], undefined, vendedor).venta.estado_pago, 'Pendiente')
  assert.equal(prepararVentaApp({ ...v, estado_pago: 'Parcial' }, [linea], 500, vendedor).cobrado, 500)
  assert.throws(() => prepararVentaApp({ ...v, estado_pago: 'Parcial' }, [linea], 1900, vendedor), /parcial/)
  assert.throws(() => prepararVentaApp({ ...v, metodo_pago: 'x' }, [linea], undefined, vendedor), /condición/)
  assert.throws(() => prepararVentaApp(v, [{ ...linea, descuento: 2001 }], undefined, vendedor), /descuento/)
  assert.throws(() => prepararVentaApp(v, [linea], undefined, { rol: 'imprenta', quien: 'x' }), /no puede/)
})

it('lo cobrado se reparte por medio', () => {
  const lineas = [{ metodo: 'Efectivo', monto: 300 }, { metodo: 'Mercado Pago', monto: 700 }]
  assert.deepEqual(repartirCobro('Pago mixto', 1000, lineas), [{ medio: 'efectivo', monto: 300 }, { medio: 'mercadopago', monto: 700 }])
  assert.deepEqual(repartirCobro('Otro', 50), [{ medio: 'otro', monto: 50 }])
  assert.deepEqual(repartirCobro('Cuenta Corriente', 50), [])
})

it('una venta de la app se lee como venta del local', () => {
  const f = {
    id: 7, numero_venta: 'VENT-7', estado_pago: 'Pagado', metodo_pago: 'Cuenta Corriente', fecha_venta: '2026-12-29', created_at: '', id_cliente: 3, cliente_nombre: 'Juan', nombre_vendedor: 'Leo',
    ventas_items: [{ id: 1, id_articulo_local: 'a1', descripcion: 'Alarma', cantidad: '2.000', precio_unitario: '1000.00', descuento: '100.00' }], rm_local_cobros: [],
    facturas_venta: [{ id: 4, tipo_comprobante: 'Factura B', estado: 'Emitida' }, { id: 5, tipo_comprobante: 'Nota de Crédito B', estado: 'Emitida' }],
    rm_local_presupuestos: [{ origen: 'web', orden_id: 'o1', orden_numero: 'OT-1' }]
  } as unknown as FilaVentaApp
  const v = aVentaLocal(f)
  assert.deepEqual([v.id, v.venta_id, v.estado, v.origen, v.factura_id, v.orden_numero], ['7', 7, 'confirmada', 'web', 4, 'OT-1'])
  // Pagada por cuenta corriente: no debe nada, aunque a la caja del local no entró plata.
  assert.deepEqual([cuentaVenta(v).total, cuentaVenta(v).cobrado, cuentaVenta(v).saldo], [1900, 0, 0])
  assert.equal(aVentaLocal({ ...f, estado_pago: 'Cancelado' }).estado, 'anulada')
})

it('la ficha no toca el stock, ni el costo si no se puede ver', () => {
  const d = prepararArticulo(articulo(), { ...articulo(), stock: 99, costo: 1 }, vendedor)
  assert.ok(!('stock' in d) && !('costo' in d))
  assert.equal(prepararArticulo(null, { nombre: 'x', stock: 3 }, vendedor).stock, 3)
  assert.throws(() => prepararArticulo(null, { nombre: 'x', publicado: true }, jefa), /precio/)
})

it('pedidos a proveedores: pasos y artículos sin repetir', () => {
  const linea = { id: 'l1', articulo_id: 'a1', descripcion: 'Alarma', cantidad: 3, costo: 500 }
  assert.throws(() => prepararCompra(null, { proveedor_nombre: 'P', items: [linea] }, vendedor), /no puede/)
  assert.throws(() => prepararCompra(null, { proveedor_nombre: 'P', items: [linea, linea] }, jefa), /repetido/)
  const c = { estado: 'borrador', items: [linea] } as CompraLocal
  assert.throws(() => pasarCompra(c, 'recibido', jefa))
  assert.equal(pasarCompra(pasarCompra(c, 'pedido', jefa), 'recibido', jefa).fecha_recibido, '2026-12-29')
})

it('la caja del día junta ventas, colocaciones y movimientos', () => {
  const f = '2026-12-29'
  const mov = (tipo: 'apertura' | 'gasto' | 'cierre', monto: number) => ({ ...prepararCaja({ tipo, monto, concepto: 'x' }, jefa), id: tipo, creado_en: '' })
  const v = vendida([pago('efectivo', 2000)])
  const orden = (area: string, moneda = 'ARS') => ({ area, moneda, numero: 'OT-1', cliente_nombre: 'x', pagos: [{ id: 'p', fecha: f, medio: 'tarjeta', monto: 700, nota: '' }] }) as unknown as OrdenTaller
  const r = resumenCaja(f, [mov('apertura', 100), mov('gasto', 50), mov('cierre', 2000)], [v], [orden('equipamiento'), orden('mecanica'), orden('equipamiento', 'USD')])
  assert.deepEqual([r.medios.efectivo, r.medios.tarjeta, r.cobrado, r.diferencia], [2050, 700, 2700, -50])
  assert.throws(() => prepararCaja({ tipo: 'gasto', monto: 5, concepto: 'x', fecha: '2027-01-01' }, jefa), /futura/)
})

it('la tienda web usa los precios de la base y no muestra costo ni cantidad', () => {
  const p = aPublicoArticulo(articulo()) as Record<string, unknown>
  for (const k of ['costo', 'stock', 'stock_minimo', 'codigo']) assert.ok(!(k in p), k)
  const pub = articulo({ publicado: true })
  assert.deepEqual(itemsPedidoWeb([{ id: 'a1', cantidad: 2, precio: 1 }], [pub]).map((i) => [i.cantidad, i.precio]), [[2, 1000]])
  assert.throws(() => itemsPedidoWeb([{ id: 'a1', cantidad: 1 }], [articulo()]), /disponibles/)
})

it('el día es el de Argentina aunque el servidor esté adelantado', () => {
  assert.equal(diaArgentina(new Date('2026-12-30T01:30:00Z')), '2026-12-29')
})
