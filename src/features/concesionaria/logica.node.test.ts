import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  alertasVehiculo, aPublico, cuenta, cuotaFrancesa, diasEnStock, diasEntre, nivelStock, estadoVehiculoPara, filtrarVehiculos, impedimento, linkWhatsApp,
  margen, resolverPaso, siguienteNumero, sumarDias, vehiculoDesdePermuta, vehiculoVacio
} from './logica'
import type { Operacion, Vehiculo } from './tipos'

const v = (x: Partial<Vehiculo> = {}): Vehiculo => ({
  ...vehiculoVacio(), id: 'v1', creado_en: '', version: 1, estado: 'disponible', marca: 'TOYOTA', modelo: 'HILUX', ...x
})
const op = (x: Partial<Operacion> = {}): Operacion => ({
  id: 'o1', numero: 'VTA-0001', estado: 'presupuesto', vehiculo_id: 'v1', vehiculo_desc: '', cliente_nombre: 'Ana',
  cliente_dni: '30111222', cliente_telefono: null, cliente_email: null, vendedor: null, moneda: 'ARS', precio: 1000, descuento: 0,
  gastos_transferencia: 0, permuta: null, permuta_vehiculo_id: null, financiado: 0, cuotas: null, tna: null, entidad: null,
  pagos: [], reserva_vence: null, fecha_entrega: null, foto_entrega: null, publicar_entrega: false, tramite_id: null,
  notas: null, historial: [], creado_en: '', version: 1, ...x
})
const pago = (monto: number) => ({ id: 'p', fecha: '2026-12-14', medio: 'efectivo' as const, monto, nota: '' })

describe('cuenta de la operación', () => {
  it('descuenta permuta, financiado y pagos del total con gastos', () => {
    const permuta = { marca: 'F', modelo: 'P', anio: 2010, dominio: '', km: 1, valor: 400 }
    const c = cuenta(op({ descuento: 50, gastos_transferencia: 30, permuta, financiado: 300, pagos: [pago(100)] }))
    assert.deepEqual(c, { total: 980, permuta: 400, financiado: 300, cobrado: 100, saldo: 180 })
  })
})

describe('pasos de la operación', () => {
  it('no reserva sin seña ni una unidad tomada', () => {
    assert.match(impedimento(op(), 'reservada', v())!, /seña/)
    assert.match(impedimento(op({ pagos: [pago(10)] }), 'reservada', v({ estado: 'reservado' }))!, /no está disponible/)
    assert.equal(impedimento(op({ pagos: [pago(10)] }), 'reservada', v()), null)
  })
  it('un 0 km de catálogo se puede reservar muchas veces', () => {
    const cat = v({ origen: 'catalogo' })
    assert.equal(impedimento(op({ pagos: [pago(10)] }), 'reservada', cat), null)
    assert.equal(estadoVehiculoPara('presupuesto', 'reservada', cat), null)
  })
  it('no entrega con saldo, ni saltea pasos', () => {
    assert.match(impedimento(op({ estado: 'facturada', pagos: [pago(900)] }), 'entregada', v())!, /Falta cobrar \$ 100/)
    assert.equal(impedimento(op({ estado: 'facturada', pagos: [pago(1000)] }), 'entregada', v()), null)
    assert.ok(impedimento(op(), 'entregada', v()))
  })
  it('avisa si se cobró de más', () => {
    assert.match(impedimento(op({ estado: 'facturada', pagos: [pago(1100)] }), 'entregada', v())!, /de más/)
  })
  it('al caerse libera la unidad solo si la tenía tomada', () => {
    assert.equal(estadoVehiculoPara('reservada', 'caida', v()), 'disponible')
    assert.equal(estadoVehiculoPara('presupuesto', 'caida', v()), null)
    assert.equal(estadoVehiculoPara('facturada', 'entregada', v()), 'vendido')
  })
})

describe('resolverPaso', () => {
  it('abre un solo trámite, del tipo que corresponde', () => {
    const r = resolverPaso(op({ estado: 'reservada', pagos: [pago(10)] }), v({ estado: 'reservado' }), 'documentacion', 'Ana')
    assert.equal(r.tramite!.tipo, 'transferencia')
    assert.equal(r.operacion.tramite_id, r.tramite!.id)
    assert.ok(r.tramite!.items.length > 5)
    assert.equal(resolverPaso(op({ estado: 'reservada', tramite_id: 't' }), v(), 'documentacion', 'Ana').tramite, null)
    assert.equal(resolverPaso(op({ estado: 'reservada' }), v({ condicion: '0km', origen: 'catalogo' }), 'documentacion', 'Ana').tramite!.tipo, 'patentamiento')
  })
  it('al entregar vende la unidad e ingresa la permuta', () => {
    const permuta = { marca: 'Fiat', modelo: 'Uno', anio: 2012, dominio: '', km: 9, valor: 400 }
    const r = resolverPaso(op({ estado: 'facturada', permuta, pagos: [pago(600)] }), v({ estado: 'reservado' }), 'entregada', 'Ana', new Date(2026, 11, 14, 22))
    assert.deepEqual(r.vehiculo, { estado: 'vendido', fecha_venta: '2026-12-14' })
    assert.equal(r.ingreso!.costo_compra, 400)
    assert.equal(r.operacion.permuta_vehiculo_id, r.ingreso!.id)
    assert.equal(r.operacion.historial.length, 1)
  })
  it('explica por qué no avanza', () => assert.throws(() => resolverPaso(op(), v(), 'reservada', 'Ana'), /seña/))
})

describe('margen', () => {
  it('propio: precio menos costo y gastos', () => {
    const x = v({ costo_compra: 700, gastos: [{ id: 'g', fecha: '', concepto: '', monto: 100 }] })
    assert.deepEqual(margen(x, 1000), { monto: 200, pct: 20 })
  })
  it('consignación: gana la comisión, no el precio', () => {
    assert.equal(margen(v({ origen: 'consignacion', comision_pct: 5 }), 1000)!.monto, 50)
  })
  it('sin costo cargado no inventa ganancia', () => assert.equal(margen(v(), 1000), null))
})

describe('varios', () => {
  it('cuota francesa', () => {
    const cuota = cuotaFrancesa(1_000_000, 60, 12)
    // El valor presente de las 12 cuotas al 5 % mensual devuelve el capital.
    let vp = 0
    for (let k = 1; k <= 12; k++) vp += cuota / 1.05 ** k
    assert.ok(Math.abs(vp - 1_000_000) < 0.01)
    assert.equal(cuotaFrancesa(1200, 0, 12), 100)
    assert.equal(cuotaFrancesa(1000, 50, 0), 0)
  })
  it('números correlativos', () => {
    assert.equal(siguienteNumero([]), 'VTA-0001')
    assert.equal(siguienteNumero([{ numero: 'VTA-0009' }, { numero: 'VTA-0010' }]), 'VTA-0011')
  })
  it('whatsapp con los formatos de acá', () => {
    for (const t of ['2645488440', '+5492645488440', '0264 5488440', '0264 15 5488440', '+54 264 548-8440'])
      assert.equal(linkWhatsApp(t), 'https://wa.me/5492645488440', t)
    assert.equal(linkWhatsApp('123'), null)
  })
  it('fechas sin corrimiento', () => {
    assert.equal(sumarDias('2026-12-30', 3), '2027-01-02')
    assert.equal(diasEntre('2026-12-01', '2026-12-14'), 13)
  })
  it('la web nunca recibe dominio, costos ni notas', () => {
    const p = aPublico(v({ dominio: 'AB123CD', costo_compra: 5, notas: 'x', consignante_nombre: 'Juan' })) as Record<string, unknown>
    for (const k of ['dominio', 'costo_compra', 'gastos', 'notas', 'consignante_nombre', 'consignante_telefono', 'comision_pct', 'motor_nro', 'chasis_nro'])
      assert.ok(!(k in p), k)
  })
  it('detecta precios y kilometrajes dudosos', () => {
    assert.equal(alertasVehiculo(v({ tipo: 'MOTO ELÉCTRICA', precio: 800 }), '2026-12-14').length, 1)
    assert.equal(alertasVehiculo(v({ precio: 39e6, anio: 2018, km: 1 }), '2026-12-14').length, 1)
    assert.equal(alertasVehiculo(v({ precio: 39e6, anio: 2026, km: 400 }), '2026-12-14').length, 0)
  })
  it('filtra sin acentos y ordena dejando «Consultar» al final', () => {
    const l = [v({ id: 'a' }), v({ id: 'b', precio: 20 }), v({ id: 'c', precio: 10, tipo: 'MOTO ELÉCTRICA' }), v({ id: 'd', precio: 5, moneda: 'USD' })]
    assert.deepEqual(filtrarVehiculos(l, { orden: 'precio_asc' }).map((x) => x.id), ['c', 'b', 'd', 'a'])
    assert.deepEqual(filtrarVehiculos(l, { texto: 'electrica toyota' }).map((x) => x.id), ['c'])
  })
  it('la permuta entra a preparación, sin publicar y con su costo', () => {
    const n = vehiculoDesdePermuta({ marca: 'Fiat', modelo: 'Uno', anio: 2012, dominio: 'abc123', km: 9, valor: 500 }, op())
    assert.deepEqual([n.estado, n.publicado, n.costo_compra, n.dominio], ['preparacion', false, 500, 'ABC123'])
  })
})

it('la copia del servidor es idéntica', async () => {
  const { readFileSync } = await import('node:fs')
  for (const f of ['areas', 'tipos', 'logica', 'permisos', 'taller'])
    assert.equal(readFileSync(`api/_lib/concesionaria/${f}.ts`, 'utf8'), readFileSync(`src/features/concesionaria/${f}.ts`, 'utf8'), f)
})

describe('días en stock', () => {
  it('cuenta desde el ingreso solo las unidades físicas sin vender', () => {
    assert.equal(diasEnStock(v({ fecha_ingreso: '2026-10-01' }), '2026-12-21'), 81)
    assert.equal(diasEnStock(v({ fecha_ingreso: '2026-10-01', estado: 'vendido' }), '2026-12-21'), null)
    assert.equal(diasEnStock(v({ fecha_ingreso: '2026-10-01', origen: 'catalogo' }), '2026-12-21'), null)
    assert.equal(diasEnStock(v({ fecha_ingreso: null }), '2026-12-21'), null)
  })
  it('marca quieto desde 60 días y crítico desde 90', () => {
    assert.deepEqual([nivelStock(null), nivelStock(59), nivelStock(60), nivelStock(89), nivelStock(90)], ['', '', 'quieto', 'quieto', 'critico'])
  })
  it('ordena por antigüedad con los que no tienen fecha al final', () => {
    const l = [v({ id: 'a', fecha_ingreso: null }), v({ id: 'b', fecha_ingreso: '2026-11-01' }), v({ id: 'c', fecha_ingreso: '2026-09-01' })]
    assert.deepEqual(filtrarVehiculos(l, { orden: 'antiguedad' }).map((x) => x.id), ['c', 'b', 'a'])
  })
})
