import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getBearerToken } from './security'
import { verifyStaffJwt, type StaffJwtPayload } from './staffJwt'

/** Logins que solo pueden usar /cafes. Misma lista que src/features/cafes/soloCafes.ts. */
const LOGINS_SOLO_CAFES = new Set<string>()

export const esUsuarioSoloCafes = (usuario: { nombre?: string } | null): boolean =>
  LOGINS_SOLO_CAFES.has((usuario?.nombre ?? '').trim().toLowerCase())

/** Valida JWT staff (Bearer). Devuelve payload o null y responde 401. */
export function requireStaffSession(
  req: VercelRequest,
  res: VercelResponse,
  opciones: { permiteSoloCafes?: boolean } = {}
): StaffJwtPayload | null {
  const token = getBearerToken(req)
  const payload = verifyStaffJwt(token)
  if (!payload) {
    res.status(401).json({ error: 'Sesión staff inválida o expirada' })
    return null
  }
  if (esUsuarioSoloCafes(payload) && !opciones.permiteSoloCafes) {
    res.status(403).json({ error: 'Tu usuario solo puede usar Cafés.' })
    return null
  }
  return payload
}
