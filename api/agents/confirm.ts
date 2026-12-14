import crypto from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { verifyPendingAction } from '../_lib/claude/actionToken'
import { canUseAgent, getAgent } from '../_lib/claude/agents'
import { getAgentSupabase } from '../_lib/claude/supabase'
import { runToolSafely } from '../_lib/claude/tools'
import { beginCorsRequest } from '../_lib/security'
import { requireStaffSession } from '../_lib/staffAuth'

const TABLA = 'ia_acciones_confirmadas'

function tablaFaltante(code?: string): boolean {
  return code === '42P01' || code === 'PGRST205'
}

/** Ejecuta una acción de escritura que un agente propuso y el usuario confirmó en pantalla. Una sola vez por propuesta. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res, 'POST, OPTIONS')) return
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const user = requireStaffSession(req, res)
  if (!user) return

  const body = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) as { token?: string }
  const token = body.token || ''
  const action = verifyPendingAction(token)
  if (!action) {
    res.status(400).json({ error: 'La propuesta venció o no es válida. Pedile al agente que la vuelva a generar.' })
    return
  }
  if (action.sub !== user.sub) {
    res.status(403).json({ error: 'Esta acción fue propuesta para otro usuario.' })
    return
  }
  const agent = getAgent(action.agentId)
  if (!agent || !canUseAgent(agent, user.rol)) {
    res.status(403).json({ error: 'Sin acceso a este agente.' })
    return
  }
  const tool = agent.tools.find((t) => t.def.name === action.tool && t.confirm)
  if (!tool) {
    res.status(400).json({ error: 'Acción desconocida.' })
    return
  }

  // Reserva la propuesta antes de ejecutar: un segundo intento (doble clic, reenvío) choca con la clave primaria.
  const sb = getAgentSupabase()
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
  let reservada = false
  const { error: reservaError } = await sb
    .from(TABLA)
    .insert({ token_hash: tokenHash, usuario_id: user.sub, agente: agent.id, herramienta: tool.def.name })
  if (reservaError) {
    if (reservaError.code === '23505') {
      res.status(409).json({ error: 'Esta acción ya se confirmó antes. No se volvió a guardar.' })
      return
    }
    if (!tablaFaltante(reservaError.code)) {
      res.status(500).json({ error: `No se pudo registrar la confirmación: ${reservaError.message}` })
      return
    }
    console.warn('[agents/confirm] falta aplicar 2026-12-09_ia_uso.sql: sin protección contra doble confirmación')
  } else {
    reservada = true
  }

  const r = await runToolSafely(tool, action.input, { user, agentId: agent.id })
  if (r.isError) {
    // Falló sin guardar: se libera la reserva para que pueda reintentar.
    if (reservada) await sb.from(TABLA).delete().eq('token_hash', tokenHash)
    res.status(422).json({ ok: false, error: r.content })
    return
  }
  const result = JSON.parse(r.content)
  if (reservada) await sb.from(TABLA).update({ resultado: result }).eq('token_hash', tokenHash)
  res.status(200).json({ ok: true, result })
}
