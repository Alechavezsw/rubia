import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { firmarPaseSupabase } from './supabasePase.ts'

const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' })
const jwk = { ...privateKey.export({ format: 'jwk' }), kid: 'prueba', alg: 'ES256' }
afterEach(() => { delete process.env.SUPABASE_JWT_PRIVATE_JWK })

const verifica = (token: string) => {
  const [h, p, f] = token.split('.')
  return crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(f, 'base64url'))
}

test('sin clave configurada no hay pase', () => assert.equal(firmarPaseSupabase(1, 2_000_000_000), null))

test('el pase lleva el usuario y una firma válida', () => {
  process.env.SUPABASE_JWT_PRIVATE_JWK = JSON.stringify(jwk)
  const token = firmarPaseSupabase(42, 2_000_000_000)!
  const [h, p] = token.split('.').map((x) => Buffer.from(x, 'base64url').toString())
  assert.equal(JSON.parse(h).kid, 'prueba')
  const datos = JSON.parse(p)
  assert.equal(datos.role, 'authenticated')
  assert.equal(datos.staff_id, 42)
  assert.equal(datos.exp, 2_000_000_000)
  assert.match(datos.sub, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.ok(verifica(token))
})

test('un pase con otro usuario no pasa la firma', () => {
  process.env.SUPABASE_JWT_PRIVATE_JWK = JSON.stringify(jwk)
  const [h, p, f] = firmarPaseSupabase(42, 2_000_000_000)!.split('.')
  const datos = { ...JSON.parse(Buffer.from(p, 'base64url').toString()), staff_id: 1 }
  assert.ok(!verifica(`${h}.${Buffer.from(JSON.stringify(datos)).toString('base64url')}.${f}`))
})

test('una clave mal cargada avisa en vez de ignorarse', () => {
  process.env.SUPABASE_JWT_PRIVATE_JWK = JSON.stringify(publicKey.export({ format: 'jwk' }))
  assert.throws(() => firmarPaseSupabase(1, 2_000_000_000), /clave privada/)
})
