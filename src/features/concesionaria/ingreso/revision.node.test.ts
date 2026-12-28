import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vehiculoVacio } from '../logica'
import { ordenVacia } from '../taller'
import { prepararGuardado } from '../permisos'
import { alternarFalla, marcar, notaRevision, ordenDeRevision, ordenesDeRecepcion, PARTES, porArea, siluetaDeTipo, type Marcas } from './revision'

const v = { ...vehiculoVacio(), id: 'v1', marca: 'FIAT', modelo: 'CRONOS' }

test('las partes no se repiten', () => assert.equal(new Set(PARTES.map((p) => p.id)).size, PARTES.length))

test('una falla marca la parte para reparar y no pisa «revisar»', () => {
  assert.deepEqual(alternarFalla({}, 'capot', 'Rayón').capot, { estado: 'reparar', fallas: ['Rayón'] })
  const m = alternarFalla(marcar({}, 'motor', 'revisar'), 'motor', 'Ruido')
  assert.deepEqual(m.motor, { estado: 'revisar', fallas: ['Ruido'] })
  assert.deepEqual(alternarFalla(m, 'motor', 'Ruido').motor?.fallas, [])
  assert.deepEqual(marcar(m, 'motor', null), {})
})

test('sale una orden por área, con un ítem por parte, y el servidor la acepta', () => {
  let m: Marcas = alternarFalla({}, 'capot', 'Rayón')
  m = marcar(marcar(marcar(m, 'puerta-di', 'reparar'), 'motor', 'revisar'), 'piso', 'reparar')
  const grupos = porArea(m)
  assert.deepEqual(grupos.map((g) => [g.area, g.partes.length]), [['chapa-pintura', 2], ['mecanica', 1], ['lavadero', 1]])
  const orden = ordenDeRevision(v, grupos[0], m)
  assert.deepEqual(orden.items?.map((i) => i.descripcion), ['Reparar: capot (rayón)', 'Reparar: puerta delantera izquierda'])
  const guardada = prepararGuardado('ordenes', null, orden, { rol: 'gerencia', quien: 'Ana' })
  assert.equal(guardada.vehiculo_id, 'v1')
  assert.equal(guardada.estado, 'recibido')
})

test('recibir un vehículo de un cliente abre una orden por área y no toca el stock', () => {
  const r = { ...ordenVacia(), marca: 'FIAT', modelo: 'UNO', cliente_nombre: 'Ana Paz', motivo: 'Service' }
  const m = marcar(alternarFalla({}, 'capot', 'Rayón'), 'motor', 'revisar')
  const areas = (x: typeof r, g = porArea(m), puede = () => true as boolean) => ordenesDeRecepcion(x, g, m, puede)
  const dos = areas(r)
  assert.deepEqual(dos.map((o) => [o.area, o.items.length, o.motivo]), [['chapa-pintura', 1, 'Service'], ['mecanica', 1, 'Service']])
  for (const o of dos) assert.equal(prepararGuardado('ordenes', null, o, { rol: 'gerencia', quien: 'Ana' }).vehiculo_id, null)
  // Sin marcas, una sola en el área elegida.
  assert.deepEqual(areas({ ...r, area: 'lavadero' }, []).map((o) => o.area), ['lavadero'])
  // Equipamiento siempre abre la suya.
  assert.deepEqual(areas({ ...r, area: 'equipamiento' }).map((o) => o.area), ['equipamiento', 'chapa-pintura', 'mecanica'])
  // Lo de otras áreas queda anotado.
  const sola = ordenesDeRecepcion(r, porArea(m), m, (a) => a === 'mecanica')
  assert.equal(sola.length, 1)
  assert.match(sola[0].notas ?? '', /Chapa y pintura: Reparar: capot/)
})

test('la nota queda vacía si no hay nada marcado', () => {
  assert.equal(notaRevision({}), '')
  assert.equal(notaRevision(marcar({}, 'motor', 'revisar'), '2026-12-28'), 'Revisión de ingreso 28/12/2026:\n- Revisar: motor en general')
})

test('la silueta sale del tipo', () => assert.deepEqual(['PICK UP', 'SUV', 'SEDAN (4P)', null].map(siluetaDeTipo), ['pickup', 'suv', 'auto', 'auto']))
