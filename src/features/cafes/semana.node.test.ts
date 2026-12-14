import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diaInicial, diasDeSemana, hoyArgentina, lunesDe, tituloSemana } from './semana'

test('la semana arranca el lunes, también mirando desde el domingo', () => {
  assert.equal(lunesDe('2026-12-14'), '2026-12-14')
  assert.equal(lunesDe('2026-12-19'), '2026-12-14')
  assert.equal(lunesDe('2026-12-20'), '2026-12-14')
  assert.equal(lunesDe('2027-01-01'), '2026-12-28')
})

test('hoy usa la hora argentina y no UTC', () => {
  assert.equal(hoyArgentina(new Date('2026-12-15T02:30:00Z')), '2026-12-14')
  assert.equal(hoyArgentina(new Date('2026-12-15T03:30:00Z')), '2026-12-15')
})

test('días y título, con cambio de mes y de año', () => {
  assert.deepEqual(diasDeSemana('2026-12-28').map((d) => d.numero), [28, 29, 30, 31, 1, 2])
  assert.equal(tituloSemana('2026-12-14'), '14 al 19 de diciembre')
  assert.equal(tituloSemana('2026-12-28'), '28 de diciembre al 2 de enero')
})

test('día inicial en celular', () => {
  assert.equal(diaInicial('2026-12-14', '2026-12-16'), '2026-12-16')
  assert.equal(diaInicial('2026-12-14', '2026-12-20'), '2026-12-19')
  assert.equal(diaInicial('2026-12-07', '2026-12-16'), '2026-12-12')
})
