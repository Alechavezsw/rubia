import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vehiculoVacio } from '../../features/concesionaria/logica'
import { ordenVacia } from '../../features/concesionaria/taller'
import { avisosPorRuta, enTaller, pendientesInicio, proximasCitas, type DatosInicio } from './pendientes'

const HOY = '2026-12-23'
const vacio = (): DatosInicio => ({ vehiculos: [], operaciones: [], tramites: [], tasaciones: [], consultas: [], agenda: [], ordenes: [] })
const ids = (d: DatosInicio) => pendientesInicio(d, undefined, HOY).map((p) => p.id)

test('sin datos no hay pendientes', () => assert.deepEqual(ids(vacio()), []))

test('un solo caso abre su ficha y varios abren la lista', () => {
  const c = (id: string) => ({ id, estado: 'nueva', nombre: 'Ana', vehiculo_desc: null, proximo_contacto: null })
  const uno = { ...vacio(), consultas: [c('a')] } as unknown as DatosInicio
  const dos = { ...vacio(), consultas: [c('a'), c('b')] } as unknown as DatosInicio
  assert.equal(pendientesInicio(uno, undefined, HOY)[0].ruta, '/consultas?id=a')
  const p = pendientesInicio(dos, undefined, HOY)[0]
  assert.deepEqual([p.ruta, p.cantidad, p.detalle], ['/consultas', 2, 'Ana y 1 más'])
})

test('la reserva vence al día siguiente y lo vencido va primero', () => {
  const o = (id: string, reserva_vence: string) => ({ id, estado: 'reservada', reserva_vence, cliente_nombre: 'Luis', vehiculo_desc: 'Gol' })
  const d = { ...vacio(), consultas: [{ id: 'c', estado: 'nueva', nombre: 'Ana' }], operaciones: [o('hoy', HOY), o('ayer', '2026-12-22')] } as unknown as DatosInicio
  const p = pendientesInicio(d, undefined, HOY)
  assert.deepEqual(p.map((x) => [x.id, x.cantidad, x.urgente]), [['reservas', 1, true], ['consultas', 1, false]])
})

test('los autos vendidos no piden revisión', () => {
  const v = { ...vehiculoVacio(), id: 'v', creado_en: HOY, version: 1, publicado: true, fotos: [] }
  assert.ok(ids({ ...vacio(), vehiculos: [{ ...v, estado: 'disponible' }] }).includes('revisar'))
  assert.deepEqual(ids({ ...vacio(), vehiculos: [{ ...v, estado: 'vendido' }] }), [])
})

test('agenda desde hoy, ordenada; el turno sin auto no cuenta como en taller', () => {
  const e = (id: string, fecha: string, hora: string, estado = 'pendiente') => ({ id, fecha, hora, estado })
  const citas = proximasCitas([e('c', '2026-12-24', '09:00'), e('b', HOY, '18:00'), e('a', HOY, '10:00'), e('x', '2026-12-20', '10:00'), e('h', HOY, '08:00', 'hecho')] as never, HOY)
  assert.deepEqual(citas.map((x) => x.id), ['a', 'b', 'c'])
  const o = { ...ordenVacia(), id: '1', numero: '1', codigo: 'x', creado_en: HOY, version: 1 }
  assert.equal(enTaller([{ ...o, estado: 'turno' }, { ...o, estado: 'recibido' }, { ...o, estado: 'entregado' }]), 1)
})

test('los avisos se suman por pantalla y dejan afuera lo que no tiene apuro', () => {
  const p = (id: string, cantidad: number, ruta: string, urgente = false) => ({ id, cantidad, ruta, urgente, texto: '', detalle: '' })
  const a = avisosPorRuta([p('ordenes', 1, '/taller?id=x', true), p('turnos', 2, '/taller'), p('consultas', 4, '/consultas'), p('quietos', 9, '/vehiculos')])
  assert.deepEqual([...a], [['/taller', { cantidad: 3, urgente: true }], ['/consultas', { cantidad: 4, urgente: false }]])
})
