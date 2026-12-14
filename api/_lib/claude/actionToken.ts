import crypto from 'node:crypto'
import { getStaffJwtSecret } from '../staffJwt'

/** Acción de escritura propuesta por un agente, firmada para que solo el mismo usuario la confirme. */
export type PendingAction = {
  agentId: string
  tool: string
  input: Record<string, unknown>
  sub: number
  exp: number
}

const TTL_SEC = 15 * 60

function sign(data: string): string {
  const secret = getStaffJwtSecret()
  if (!secret) throw new Error('PLOT_LAB_STAFF_JWT_SECRET no configurado')
  return crypto.createHmac('sha256', `agent-action:${secret}`).update(data).digest('base64url')
}

export function signPendingAction(a: Omit<PendingAction, 'exp'>): string {
  const body = Buffer.from(JSON.stringify({ ...a, exp: Math.floor(Date.now() / 1000) + TTL_SEC }), 'utf8').toString('base64url')
  return `${body}.${sign(body)}`
}

export function verifyPendingAction(token: string): PendingAction | null {
  const [body, sig] = String(token || '').split('.')
  if (!body || !sig) return null
  const expected = sign(body)
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  try {
    const a = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as PendingAction
    if (!a.exp || a.exp < Math.floor(Date.now() / 1000)) return null
    return a
  } catch {
    return null
  }
}
