import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coincide, limpiarConsulta } from './coincidencias'

test('encuentra sin importar acentos, mayúsculas ni orden', () => {
  assert.ok(coincide('corolla toyota', ['Toyota', 'Corolla XEi', 2021]))
  assert.ok(coincide('gomez', ['Gómez, Ana']))
  assert.ok(!coincide('toyota hilux', ['Toyota', 'Corolla']))
})

test('patente y teléfono con o sin espacios', () => {
  assert.ok(coincide('ab 123 cd', ['Ford', 'AB123CD']))
  assert.ok(coincide('ab123cd', ['AB 123 CD']))
  assert.ok(coincide('264 555-1234', ['2645551234']))
})

test('no une campos distintos ni busca vacío', () => {
  assert.ok(!coincide('12 34', ['x12', 'y99', '5']))
  assert.ok(!coincide('  ', ['algo']))
})

test('limpia lo que rompe el filtro de la base', () => {
  assert.equal(limpiarConsulta(' Pérez, Ana (hija) 50% '), 'Pérez Ana hija 50')
})
