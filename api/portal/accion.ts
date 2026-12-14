import type { VercelRequest, VercelResponse } from '@vercel/node'
import { handleOptions, setCorsRestricted } from '../_lib/security'
import { rateLimitIp } from '../_lib/claude/usage'
import { getPortalSupabaseAdmin, requirePortalClienteSession } from '../_lib/portalClienteAuth'
import { ejecutarAccion } from '../_lib/portal/acciones'

/**
 * Única puerta de datos privados del Portal de Clientes.
 * POST { accion, params } con Bearer del cliente. El id del cliente sale del token.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsRestricted(req, res, 'POST, OPTIONS')
  if (handleOptions(req, res)) return

  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Método no permitido' })
    return
  }
  if (!rateLimitIp(req, res, 'portal-accion', 180)) return

  const sesion = await requirePortalClienteSession(req, res)
  if (!sesion) return

  const db = getPortalSupabaseAdmin()
  if (!db) {
    res.status(503).json({ success: false, error: 'Supabase no configurado en el servidor' })
    return
  }

  let body: Record<string, unknown> = {}
  try {
    body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) || {}
  } catch {
    res.status(400).json({ success: false, error: 'Datos inválidos' })
    return
  }
  const accion = String(body.accion || '')
  const params = (body.params && typeof body.params === 'object' ? body.params : {}) as Record<string, unknown>

  try {
    const r = await ejecutarAccion({ db, idCliente: sesion.idCliente }, accion, params)
    const { status, ...resto } = r
    res.status(status ?? (r.success ? 200 : 400)).json(resto)
  } catch (e) {
    console.error(`portal-accion ${accion}:`, e)
    res.status(500).json({ success: false, error: 'Error inesperado. Probá de nuevo.' })
  }
}
