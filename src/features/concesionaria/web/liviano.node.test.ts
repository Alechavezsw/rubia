import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ANCHOS, equipoModesto, foto, original } from './liviano'

const URL_FOTO = 'https://gestion.rubiamotors.com/images/vehiculos/1786207444.jpeg'

test('la foto se pide del tamaño que se ve, y se puede volver a la original', () => {
  const f = foto(URL_FOTO, 380, 2, true)
  assert.match(f, /&w=828&q=75$/)
  assert.equal(original(`https://rubia.test${f}`), URL_FOTO)
  assert.match(foto(URL_FOTO, 5000, 3, true), /&w=1920&/)
})

test('no se tocan las fotos de otros sitios ni las de desarrollo', () => {
  for (const u of ['https://otro.com/a.jpg', '/rubia-logo.png', 'data:image/png;base64,AA', 'https://gestion.rubiamotors.com.otro.com/images/a.jpg']) assert.equal(foto(u, 300, 1, true), u)
  assert.equal(foto(URL_FOTO, 300, 1, false), URL_FOTO)
  assert.equal(original(URL_FOTO), null)
})

test('vercel.json acepta justo esos tamaños y ese origen', () => {
  const { images } = JSON.parse(readFileSync('vercel.json', 'utf8'))
  assert.deepEqual(images.sizes, ANCHOS)
  assert.deepEqual(images.qualities, [75])
  assert.deepEqual(images.remotePatterns, [{ protocol: 'https', hostname: 'gestion.rubiamotors.com', pathname: '/images/**' }])
})

test('modo liviano: pocos núcleos, poca memoria o ahorro de datos', () => {
  assert.equal(equipoModesto({ hardwareConcurrency: 4, deviceMemory: 8 }), true)
  assert.equal(equipoModesto({ hardwareConcurrency: 8, deviceMemory: 4 }), true)
  assert.equal(equipoModesto({ hardwareConcurrency: 8, connection: { saveData: true } }), true)
  assert.equal(equipoModesto({ hardwareConcurrency: 8, deviceMemory: 8 }), false)
  assert.equal(equipoModesto({ hardwareConcurrency: 6 }), false)
  assert.equal(equipoModesto({}), false)
})
