import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signPortalClienteJwt, verifyPortalClienteJwt } from './portalClienteJwt.ts'
import { signStaffJwt, verifyStaffJwt } from './staffJwt.ts'

// Los secretos se leen en cada llamada, así que alcanza con setearlos antes de los tests.

process.env.PLOT_LAB_PORTAL_CLIENTE_JWT_SECRET = 'secreto-portal-test'
process.env.PLOT_LAB_STAFF_JWT_SECRET = 'secreto-staff-test'


test('firma y valida un token de cliente', () => {
  const token = signPortalClienteJwt(42)
  const payload = verifyPortalClienteJwt(token)
  assert.equal(payload?.sub, 42)
  assert.equal(payload?.typ, 'cliente')
})

test('un token vencido no sirve', () => {
  const ahora = 1_800_000_000
  const token = signPortalClienteJwt(7, 60, ahora)
  assert.ok(verifyPortalClienteJwt(token, ahora + 59))
  assert.equal(verifyPortalClienteJwt(token, ahora + 61), null)
})

test('un token con el contenido cambiado no sirve', () => {
  const token = signPortalClienteJwt(5)
  const [h, , s] = token.split('.')
  const otroBody = Buffer.from(
    JSON.stringify({ sub: 6, typ: 'cliente', iat: 1, exp: 9_999_999_999 })
  ).toString('base64url')
  assert.equal(verifyPortalClienteJwt(`${h}.${otroBody}.${s}`), null)
})

test('un token firmado con otro secreto no sirve', () => {
  const token = signPortalClienteJwt(5)
  process.env.PLOT_LAB_PORTAL_CLIENTE_JWT_SECRET = 'otro-secreto'
  try {
    assert.equal(verifyPortalClienteJwt(token), null)
  } finally {
    process.env.PLOT_LAB_PORTAL_CLIENTE_JWT_SECRET = 'secreto-portal-test'
  }
})

test('un token de staff no sirve como token de cliente', () => {
  const staff = signStaffJwt({ id: 1, nombre: 'Admin', rol: 'admin' })
  assert.equal(verifyPortalClienteJwt(staff), null)
})

test('un token de cliente no sirve como token de staff', () => {
  const cliente = signPortalClienteJwt(1)
  assert.equal(verifyStaffJwt(cliente), null)
})

test('aunque compartan secreto, el tipo los separa', () => {
  process.env.PLOT_LAB_PORTAL_CLIENTE_JWT_SECRET = 'secreto-staff-test'
  try {
    const staff = signStaffJwt({ id: 1, nombre: 'Admin', rol: 'admin' })
    assert.equal(verifyPortalClienteJwt(staff), null)
    assert.equal(verifyStaffJwt(signPortalClienteJwt(1)), null)
  } finally {
    process.env.PLOT_LAB_PORTAL_CLIENTE_JWT_SECRET = 'secreto-portal-test'
  }
})

test('basura o vacío no sirve', () => {
  assert.equal(verifyPortalClienteJwt(''), null)
  assert.equal(verifyPortalClienteJwt('a.b'), null)
  assert.equal(verifyPortalClienteJwt('a.b.c'), null)
})

test('no firma ids inválidos', () => {
  assert.throws(() => signPortalClienteJwt(0))
  assert.throws(() => signPortalClienteJwt(-3))
  assert.throws(() => signPortalClienteJwt(1.5))
})
