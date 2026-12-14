import type { VercelRequest, VercelResponse } from '@vercel/node'
import { describeAnthropicError, isAnthropicConfigured } from '../_lib/claude/client'
import { claudeGenerateText, type LegacyContents } from '../_lib/claude/text'
import { beginPlotAiRequest } from './plotaiHttp'
import { requireStaffSession } from '../_lib/staffAuth'
import { exigirPresupuesto, quienStaff } from '../_lib/claude/usage'

type Body = {
  /** Ignorado: se mantiene por compatibilidad con llamadas que todavía mandan un modelo Gemini. */
  model?: string
  contents?: LegacyContents
  system?: string
}

/**
 * Texto/visión de PlotAI. Antes Gemini, ahora Claude (Anthropic).
 * Mantiene el contrato { contents } → { text } para no tocar a los llamadores.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginPlotAiRequest(req, res)) return

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  // Gasta en Claude: solo personal logueado.
  const user = requireStaffSession(req, res)
  if (!user) return

  if (!isAnthropicConfigured()) {
    res.status(500).json({ error: 'ANTHROPIC_API_KEY no configurada en el servidor.' })
    return
  }

  let body: Body
  try {
    body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as Body
  } catch {
    res.status(400).json({ error: 'JSON inválido' })
    return
  }
  const contents = body.contents
  if (contents == null || (typeof contents === 'string' && !contents.trim())) {
    res.status(400).json({ error: 'contents es requerido' })
    return
  }

  const quien = quienStaff(user, 'generate-content')
  if (!(await exigirPresupuesto(res, quien, user.rol))) return

  try {
    const text = await claudeGenerateText({ contents, system: body.system, quien })
    res.status(200).json({ text })
  } catch (error: unknown) {
    const { status, message } = describeAnthropicError(error)
    console.error('generate-content:', error)
    res.status(status).json({ error: message })
  }
}
