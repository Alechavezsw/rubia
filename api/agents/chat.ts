import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { BetaContentBlockParam, BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { AGENTS, canUseAgent, getAgent } from '../_lib/claude/agents'
import { describeAnthropicError, isAnthropicConfigured } from '../_lib/claude/client'
import { runAgent, type AgentEvent } from '../_lib/claude/runner'
import { clientIp, exigirPresupuesto, quienStaff, rateLimitIp, type IaQuien } from '../_lib/claude/usage'
import { beginCorsRequest, getBearerToken, isPlotLabSameOrigin, isProduction } from '../_lib/security'
import { verifyStaffJwt } from '../_lib/staffJwt'
import { esUsuarioSoloCafes } from '../_lib/staffAuth'

type InPart =
  | { type: 'text'; text: string }
  | { type: 'image'; media_type: string; data: string }
  | { type: 'document'; media_type: string; data: string }
type InMessage = { role: 'user' | 'assistant'; content: string | InPart[] }

const MAX_MESSAGES = 40
const MAX_TEXT = 20000
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

function toApiMessages(raw: unknown, allowImages: boolean): BetaMessageParam[] {
  if (!Array.isArray(raw) || !raw.length) throw new Error('messages es requerido')
  const msgs = (raw as InMessage[]).slice(-MAX_MESSAGES)
  const out: BetaMessageParam[] = []
  for (const m of msgs) {
    if (m?.role !== 'user' && m?.role !== 'assistant') continue
    if (typeof m.content === 'string') {
      const text = m.content.slice(0, MAX_TEXT)
      if (text.trim()) out.push({ role: m.role, content: text })
      continue
    }
    if (!Array.isArray(m.content)) continue
    const parts: BetaContentBlockParam[] = []
    for (const p of m.content) {
      if (p?.type === 'text' && typeof p.text === 'string' && p.text.trim()) {
        parts.push({ type: 'text', text: p.text.slice(0, MAX_TEXT) })
      } else if (p?.type === 'image' && allowImages && m.role === 'user' && IMAGE_TYPES.has(p.media_type) && typeof p.data === 'string') {
        parts.push({ type: 'image', source: { type: 'base64', media_type: p.media_type as 'image/png', data: p.data } })
      } else if (p?.type === 'document' && allowImages && m.role === 'user' && p.media_type === 'application/pdf' && typeof p.data === 'string') {
        parts.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: p.data } })
      }
    }
    if (parts.length) out.push({ role: m.role, content: parts } as BetaMessageParam)
  }
  // La API exige empezar por user.
  while (out.length && out[0].role !== 'user') out.shift()
  if (!out.length || out[out.length - 1].role !== 'user') throw new Error('El último mensaje debe ser del usuario.')
  return out
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res)) return

  const user = verifyStaffJwt(getBearerToken(req))
  if (esUsuarioSoloCafes(user)) {
    res.status(403).json({ error: 'Tu usuario solo puede usar Cafés.' })
    return
  }

  // GET: agentes disponibles para el usuario actual.
  if (req.method === 'GET') {
    const lista = Object.values(AGENTS)
      .filter((a) => !a.publico && canUseAgent(a, user?.rol))
      .map((a) => ({ id: a.id, nombre: a.nombre, descripcion: a.descripcion }))
    res.status(200).json({ configurado: isAnthropicConfigured(), agentes: user ? lista : [] })
    return
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  if (!isAnthropicConfigured()) {
    res.status(500).json({ error: 'ANTHROPIC_API_KEY no configurada en el servidor.' })
    return
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) as {
    agent?: string
    messages?: unknown
  }
  const agent = getAgent(body.agent)
  if (!agent) {
    res.status(400).json({ error: 'Agente inexistente.' })
    return
  }

  if (agent.publico) {
    if (isProduction() && !isPlotLabSameOrigin(req)) {
      res.status(403).json({ error: 'Origen no permitido.' })
      return
    }
    if (!rateLimitIp(req, res, 'agents/chat', 12)) return
  } else {
    if (!user) {
      res.status(401).json({ error: 'Sesión staff inválida o expirada' })
      return
    }
    if (!canUseAgent(agent, user.rol)) {
      res.status(403).json({ error: `Tu rol (${user.rol}) no tiene acceso al agente ${agent.nombre}.` })
      return
    }
  }

  const quien: IaQuien = agent.publico
    ? { usuarioId: null, origen: 'agente-' + agent.id, ip: clientIp(req) }
    : quienStaff(user!, 'agente-' + agent.id)
  if (!(await exigirPresupuesto(res, quien, user?.rol))) return

  let history: BetaMessageParam[]
  try {
    history = toApiMessages(body.messages, !agent.publico)
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'messages inválido' })
    return
  }

  res.status(200)
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()

  const abort = new AbortController()
  req.on('close', () => abort.abort())
  const emit = (e: AgentEvent) => {
    if (!res.writableEnded) res.write(`data: ${JSON.stringify(e)}\n\n`)
  }

  try {
    await runAgent({
      agent,
      ctx: { user: agent.publico ? null : user, agentId: agent.id },
      history,
      emit,
      signal: abort.signal,
      quien
    })
  } catch (err) {
    if (!abort.signal.aborted) {
      console.error('[agents/chat]', agent.id, err)
      emit({ type: 'error', message: describeAnthropicError(err).message })
    }
  } finally {
    res.end()
  }
}
