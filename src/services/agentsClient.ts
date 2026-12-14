import { plotLabFetch } from '../utils/plotLabApiOrigin'
import { getStaffAuthToken } from './staffSession'

/** Agentes Claude de Rubia Motors (server: /api/agents/*). */

export type AgentInfo = { id: string; nombre: string; descripcion: string }

export type AgentPart =
  | { type: 'text'; text: string }
  | { type: 'image'; media_type: string; data: string }
  | { type: 'document'; media_type: string; data: string }
export type AgentChatMessage = { role: 'user' | 'assistant'; content: string | AgentPart[] }

export type AgentStreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool'; name: string; input: unknown }
  | { type: 'tool_result'; name: string; ok: boolean }
  | { type: 'confirm'; token: string; tool: string; descripcion: string; input: unknown }
  | { type: 'formulario'; tipo: 'op' | 'venta' | 'presupuesto'; descripcion: string; datos: unknown; advertencias?: string[] }
  | { type: 'done'; stop_reason: string | null; model: string; usage: { input: number; output: number; cache_read: number } }
  | { type: 'error'; message: string }

function authHeaders(): Record<string, string> {
  const token = getStaffAuthToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function readError(resp: Response): Promise<string> {
  const raw = await resp.text()
  try {
    return (JSON.parse(raw) as { error?: string }).error || raw.slice(0, 200)
  } catch {
    return raw.slice(0, 200) || `Error ${resp.status}`
  }
}

export async function listAgents(): Promise<{ configurado: boolean; agentes: AgentInfo[] }> {
  const resp = await plotLabFetch('/api/agents/chat', { headers: authHeaders() })
  if (!resp.ok) throw new Error(await readError(resp))
  return resp.json()
}

/** Envía la conversación y va entregando eventos a medida que llegan por SSE. */
export async function streamAgent(opts: {
  agent: string
  messages: AgentChatMessage[]
  onEvent: (e: AgentStreamEvent) => void
  signal?: AbortSignal
}): Promise<void> {
  const resp = await plotLabFetch('/api/agents/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ agent: opts.agent, messages: opts.messages }),
    signal: opts.signal
  })
  if (!resp.ok || !resp.body) throw new Error(await readError(resp))

  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let sep: number
    while ((sep = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, sep)
      buf = buf.slice(sep + 2)
      const line = chunk.split('\n').find((l) => l.startsWith('data: '))
      if (!line) continue
      try {
        opts.onEvent(JSON.parse(line.slice(6)) as AgentStreamEvent)
      } catch {
        /* evento malformado: se ignora */
      }
    }
  }
}

export async function confirmAgentAction(token: string): Promise<unknown> {
  const resp = await plotLabFetch('/api/agents/confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ token })
  })
  if (!resp.ok) throw new Error(await readError(resp))
  return ((await resp.json()) as { result?: unknown }).result
}
