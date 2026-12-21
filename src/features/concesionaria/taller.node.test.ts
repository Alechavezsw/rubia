import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { prepararGuardado } from './permisos'
import {
  aPublicoOrden, CODIGO_VALIDO, cuentaOrden, dominioOculto, impedimentoOrden, nuevoCodigo, ordenAtrasada, ordenVacia, pasarOrden, pasoOrden,
  responderPresupuesto, siguienteNumeroOrden
} from './taller'
import type { ItemOrden, OrdenTaller } from './tipos'

const item = (id: string, precio: number, aprobado: boolean | null = null, tipo: ItemOrden['tipo'] = 'mano_obra'): ItemOrden =>
  ({ id, tipo, descripcion: id, cantidad: 1, precio, aprobado })
const ot = (x: Partial<OrdenTaller> = {}): OrdenTaller => ({
  ...ordenVacia(), id: 'o1', numero: 'OT-0001', codigo: 'b2c3d4f5g6h7', creado_en: '2026-12-01T10:00:00Z', version: 1,
  marca: 'TOYOTA', modelo: 'HILUX', cliente_nombre: 'Ana Pérez', cliente_telefono: '2645551234', motivo: 'Ruido al frenar', dominio: 'AB123CD', ...x
})
const pago = (monto: number) => ({ id: 'p', fecha: '2026-12-14', medio: 'efectivo' as const, monto, nota: '' })

describe('cuenta de la orden', () => {
  it('suma lo aprobado y lo pendiente, no lo rechazado', () => {
    const c = cuentaOrden(ot({ items: [item('a', 100, true), item('b', 50, null, 'repuesto'), item('c', 999, false)], pagos: [pago(30)] }))
    assert.deepEqual(c, { manoObra: 100, repuestos: 50, total: 150, pendiente: 50, cobrado: 30, saldo: 120 })
  })
})

describe('cambios de estado', () => {
  it('no deja saltar pasos ni pedir aprobación sin ítems', () => {
    assert.match(impedimentoOrden(ot(), 'listo')!, /No se pasa/)
    assert.match(impedimentoOrden(ot({ estado: 'diagnostico' }), 'presupuesto')!, /al menos un ítem/)
  })
  it('no arranca la reparación con ítems sin respuesta del cliente', () => {
    assert.match(impedimentoOrden(ot({ estado: 'presupuesto', items: [item('a', 10)] }), 'reparacion')!, /sin respuesta/)
  })
  it('no entrega con saldo, salvo reacondicionamiento de stock', () => {
    const lista = ot({ estado: 'listo', items: [item('a', 100, true)] })
    assert.match(impedimentoOrden(lista, 'entregado')!, /saldo/)
    assert.equal(impedimentoOrden({ ...lista, tipo: 'stock' }, 'entregado'), null)
    assert.equal(impedimentoOrden({ ...lista, pagos: [pago(100)] }, 'entregado'), null)
  })
  it('deja la novedad pública y da por aprobado lo acordado en el salón', () => {
    const o = pasarOrden(ot({ estado: 'diagnostico', items: [item('a', 10)] }), 'reparacion', 'Juan', new Date('2026-12-02T12:00:00Z'))
    assert.equal(o.estado, 'reparacion')
    assert.equal(o.items[0].aprobado, true)
    assert.deepEqual(o.historial.at(-1), { fecha: '2026-12-02T12:00:00.000Z', quien: 'Juan', texto: 'Estamos trabajando en tu vehículo.', publico: true })
  })
  it('marca la fecha de entrega', () => {
    const o = pasarOrden(ot({ estado: 'listo', tipo: 'stock' }), 'entregado', 'Juan', new Date('2026-12-05T12:00:00'))
    assert.equal(o.fecha_entrega, '2026-12-05')
  })
  it('repuestos cuenta como reparación en el recorrido del cliente', () => {
    assert.equal(pasoOrden('repuestos'), pasoOrden('reparacion'))
    assert.equal(pasoOrden('turno'), -1)
  })
})

describe('respuesta del cliente', () => {
  it('aprueba lo elegido, rechaza el resto y sigue con la reparación', () => {
    const o = responderPresupuesto(ot({ estado: 'presupuesto', items: [item('a', 10), item('b', 20), item('c', 5, true)] }), ['a'])
    assert.deepEqual(o.items.map((i) => i.aprobado), [true, false, true])
    assert.equal(o.estado, 'reparacion')
    assert.equal(o.historial.at(-1)?.quien, 'Cliente (web)')
  })
  it('si rechaza todo, queda listo para retirar', () => {
    assert.equal(responderPresupuesto(ot({ estado: 'presupuesto', items: [item('a', 10)] }), []).estado, 'listo')
  })
  it('no responde dos veces', () => {
    assert.throws(() => responderPresupuesto(ot({ estado: 'reparacion' }), ['a']), /ya no espera/)
  })
})

describe('página pública', () => {
  it('no muestra teléfono, notas, mecánico ni novedades internas, y oculta el dominio', () => {
    const p = aPublicoOrden(ot({
      notas: 'cliente difícil', mecanico: 'Juan', anio: 2020,
      historial: [{ fecha: '1', quien: 'x', texto: 'interna', publico: false }, { fecha: '2', quien: 'x', texto: 'para vos', publico: true }]
    }))
    const texto = JSON.stringify(p)
    for (const prohibido of ['2645551234', 'cliente difícil', 'Juan', 'interna', 'AB123CD', 'Pérez']) assert.ok(!texto.includes(prohibido), prohibido)
    assert.equal(p.dominio, 'AB ••• CD')
    assert.equal(p.vehiculo, 'TOYOTA HILUX 2020')
    assert.deepEqual(p.novedades, [{ fecha: '2', texto: 'para vos' }])
  })
  it('no inventa dominio con datos cortos', () => {
    assert.equal(dominioOculto('AB1'), null)
    assert.equal(dominioOculto(null), null)
  })
})

describe('código y número', () => {
  it('genera códigos válidos', () => {
    for (let i = 0; i < 50; i++) assert.match(nuevoCodigo(), CODIGO_VALIDO)
  })
  it('numera OT-0001 en adelante sin mirar otras series', () => {
    assert.equal(siguienteNumeroOrden([{ numero: 'OT-0009' }, { numero: 'VTA-0050' }]), 'OT-0010')
    assert.equal(siguienteNumeroOrden([]), 'OT-0001')
  })
  it('atrasada: promesa vencida y el auto todavía en el taller', () => {
    assert.equal(ordenAtrasada(ot({ estado: 'reparacion', fecha_prometida: '2026-12-01' }), '2026-12-03'), true)
    assert.equal(ordenAtrasada(ot({ estado: 'listo', fecha_prometida: '2026-12-01' }), '2026-12-03'), false)
  })
})

describe('guardado de órdenes', () => {
  const ctx = { rol: 'mostrador', quien: 'Caro', ahora: new Date('2026-12-02T10:00:00Z') }
  it('una orden nueva empieza recibida, aunque pidan otro estado', () => {
    const d = prepararGuardado('ordenes', null, { ...ordenVacia(), estado: 'listo', marca: 'FORD', modelo: 'KA', cliente_nombre: 'Leo', motivo: 'Service' }, ctx)
    assert.equal(d.estado, 'recibido')
    assert.equal(d.historial?.length, 1)
  })
  it('el estado no cambia editando y la novedad se suma al historial', () => {
    const anterior = ot({ estado: 'reparacion' })
    const d = prepararGuardado('ordenes', anterior, { estado: 'entregado', novedad: { texto: ' Llegó el repuesto ', publico: true } } as never, ctx)
    assert.equal('estado' in d, false)
    assert.deepEqual(d.historial?.at(-1), { fecha: '2026-12-02T10:00:00.000Z', quien: 'Caro', texto: 'Llegó el repuesto', publico: true })
  })
  it('una edición no cambia lo que el cliente ya respondió', () => {
    const anterior = ot({ estado: 'reparacion', items: [item('a', 10, false)] })
    const d = prepararGuardado('ordenes', anterior, { items: [item('a', 10, true), item('b', 5)] }, ctx)
    assert.deepEqual(d.items?.map((i) => i.aprobado), [false, null])
  })
  it('una orden entregada solo cambia notas y fotos', () => {
    const d = prepararGuardado('ordenes', ot({ estado: 'entregado' }), { notas: 'ok', items: [], cliente_nombre: 'Otro' }, ctx)
    assert.deepEqual(Object.keys(d), ['notas'])
  })
  it('los externos no tocan el taller', () => {
    assert.throws(() => prepararGuardado('ordenes', null, ordenVacia(), { ...ctx, rol: 'operario-diseno' }), /no puede/)
  })
})
