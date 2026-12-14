import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { coincideTelefono } from './telefonoBusqueda'

describe('coincideTelefono', () => {
  it('ignora espacios y guiones, de los dos lados', () => {
    assert.ok(coincideTelefono('2645 12-3456', '2645123456'))
    assert.ok(coincideTelefono('2645123456', '2645 12-3456'))
    assert.ok(coincideTelefono('2645 12-3456', '123456'))
  })

  it('ignora prefijos de país, 0 y 15', () => {
    assert.ok(coincideTelefono('2645 12-3456', '+54 9 2645 12-3456'))
    assert.ok(coincideTelefono('+54 9 2645 12-3456', '02645123456'))
    assert.ok(coincideTelefono('264 5123456', '264 15 512-3456'))
    assert.ok(coincideTelefono('2645 11-1111 - 2645 12-3456', '+5492645123456'))
  })

  it('no toma como teléfono textos, números cortos ni otros números', () => {
    assert.equal(coincideTelefono('2645 12-3456', 'FICHA-2645'), false)
    assert.equal(coincideTelefono('2645 12-3456', '264'), false)
    assert.equal(coincideTelefono('2645 12-3456', '2645999999'), false)
    assert.equal(coincideTelefono(undefined, '2645123456'), false)
    assert.equal(coincideTelefono('-', '2645'), false)
  })
})
