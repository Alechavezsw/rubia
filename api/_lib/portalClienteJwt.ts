import crypto from 'node:crypto'

/**
 * Token de sesión del Portal de Clientes (HS256).
 * Separado del token staff: otro secreto y `typ: 'cliente'`, así uno nunca sirve como el otro.
 */

function isProduction(): boolean {
  return process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production'
}

export type PortalClienteJwtPayload = {
  /** id del cliente (tabla clientes) */
  sub: number
  typ: 'cliente'
  iat: number
  exp: number
}

export const PORTAL_CLIENTE_JWT_TTL_SEC = 30 * 24 * 60 * 60 // 30 días

export function getPortalClienteJwtSecret(): string {
  const secret = (process.env.PLOT_LAB_PORTAL_CLIENTE_JWT_SECRET || '').trim()
  if (secret) return secret
  if (isProduction()) return ''
  return 'plotlab-dev-portal-cliente-jwt-not-for-production'
}

export function isPortalClienteJwtConfigured(): boolean {
  return Boolean(getPortalClienteJwtSecret())
}

function firmar(data: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url')
}

export function signPortalClienteJwt(
  idCliente: number,
  ttlSec = PORTAL_CLIENTE_JWT_TTL_SEC,
  nowSec = Math.floor(Date.now() / 1000)
): string {
  const secret = getPortalClienteJwtSecret()
  if (!secret) throw new Error('PLOT_LAB_PORTAL_CLIENTE_JWT_SECRET no configurado')
  if (!Number.isInteger(idCliente) || idCliente <= 0) throw new Error('id de cliente inválido')

  const payload: PortalClienteJwtPayload = {
    sub: idCliente,
    typ: 'cliente',
    iat: nowSec,
    exp: nowSec + ttlSec
  }
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const data = `${header}.${body}`
  return `${data}.${firmar(data, secret)}`
}

export function verifyPortalClienteJwt(
  token: string,
  nowSec = Math.floor(Date.now() / 1000)
): PortalClienteJwtPayload | null {
  const secret = getPortalClienteJwtSecret()
  if (!secret || !token) return null

  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [header, body, sig] = parts
  const expected = firmar(`${header}.${body}`, secret)
  if (sig.length !== expected.length) return null
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as PortalClienteJwtPayload
    if (payload.typ !== 'cliente') return null
    if (!Number.isInteger(payload.sub) || payload.sub <= 0) return null
    if (!payload.exp || payload.exp < nowSec) return null
    return payload
  } catch {
    return null
  }
}
