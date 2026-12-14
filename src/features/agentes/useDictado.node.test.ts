import assert from 'node:assert/strict'
import test from 'node:test'
import { errorDictado, unirDictado } from './useDictado'

test('lo dictado se suma a lo escrito con un solo espacio', () => {
  assert.equal(unirDictado('', ' hola  mundo '), 'hola mundo')
  assert.equal(unirDictado('Buscá al cliente ', 'Gráfica Sur'), 'Buscá al cliente Gráfica Sur')
  assert.equal(unirDictado('Venta para', 'Ana'), 'Venta para Ana')
  assert.equal(unirDictado('Venta para', '  '), 'Venta para')
})

test('cortar a propósito no es un error', () => {
  assert.equal(errorDictado('aborted'), '')
  assert.match(errorDictado('not-allowed'), /bloqueado/)
  assert.notEqual(errorDictado('cualquiera'), '')
})
