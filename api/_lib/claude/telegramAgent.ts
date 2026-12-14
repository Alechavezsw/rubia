import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { StaffJwtPayload } from '../staffJwt'
import { AGENTS, canUseAgent, type AgentDefinition, type AgentId } from './agents'
import { describeAnthropicError } from './client'
import { runAgent } from './runner'
import { getAgentSupabase } from './supabase'
import { presupuestoDisponible, type IaQuien } from './usage'

/** Busca el usuario de Rubia Motors vinculado (id → nombre y rol). */
export async function usuarioPlotLab(id: number): Promise<StaffJwtPayload | null> {
  const { data, error } = await getAgentSupabase().from('usuarios').select('id,nombre,rol').eq('id', id).maybeSingle()
  if (error || !data) return null
  return { sub: Number(data.id), nombre: String(data.nombre || `Usuario ${data.id}`), rol: String(data.rol || ''), typ: 'staff', iat: 0, exp: 0 }
}

/** En Telegram no hay botón de confirmar: el agente queda en solo lectura. */
function soloLectura(agent: AgentDefinition, extra = ''): AgentDefinition {
  return {
    ...agent,
    tools: agent.tools.filter((t) => !t.confirm && !t.abre),
    // Sin búsqueda web por Telegram: solo datos internos.
    serverTools: undefined,
    system: `${agent.system}

Estás respondiendo por Telegram: texto plano, sin tablas ni markdown (podés usar guiones para listas y emojis con moderación), respuestas cortas. Por este canal no podés guardar ni modificar datos; si te piden una carga, explicá que se hace desde Rubia Motors → Agentes.${extra}`
  }
}

export function agentesTelegram(user: StaffJwtPayload | null): AgentId[] {
  return (['general', 'erp', 'rrhh'] as AgentId[]).filter((id) => {
    const a = AGENTS[id]
    return id === 'general' || (user != null && canUseAgent(a, user.rol))
  })
}

/** Corre un agente (sin streaming) y devuelve el texto final. */
export async function respuestaAgente(opts: {
  agentId: AgentId
  user: StaffJwtPayload | null
  texto: string
  /** Mensaje del bot al que el usuario respondió (contexto de una sola vuelta). */
  previo?: string
  quien: IaQuien
  extraSystem?: string
  effort?: AgentDefinition['effort']
}): Promise<string> {
  const base = AGENTS[opts.agentId]
  const agent = { ...soloLectura(base, opts.extraSystem), ...(opts.effort ? { effort: opts.effort } : {}) }

  const presupuesto = await presupuestoDisponible(opts.quien, opts.user?.rol)
  if (!presupuesto.ok) {
    return opts.quien.usuarioId == null
      ? 'RubiaAI llegó al límite de uso de hoy. Probá mañana.'
      : `Llegaste al tope diario de IA (US$ ${presupuesto.gastado} de ${presupuesto.limite}). Se renueva a la medianoche.`
  }

  const history: BetaMessageParam[] = []
  if (opts.previo?.trim()) {
    history.push({ role: 'user', content: '(conversación anterior por Telegram)' }, { role: 'assistant', content: opts.previo.slice(0, 4000) })
  }
  history.push({ role: 'user', content: opts.texto.slice(0, 4000) })

  let texto = ''
  let error = ''
  try {
    await runAgent({
      agent,
      ctx: { user: opts.user, agentId: base.id },
      history,
      quien: opts.quien,
      emit: (e) => {
        if (e.type === 'text') texto += e.delta
        else if (e.type === 'error') error = e.message
      }
    })
  } catch (err) {
    error = describeAnthropicError(err).message
  }
  return texto.trim() || (error ? `⚠️ ${error}` : 'No pude armar una respuesta. Probá reformular la pregunta.')
}

/** Telegram no interpreta **negrita** en texto plano y corta en 4096 caracteres. */
export function partesTelegram(texto: string, max = 4000): string[] {
  const limpio = texto.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^#{1,6}\s+/gm, '').trim()
  const partes: string[] = []
  let resto = limpio
  while (resto.length > max) {
    let corte = resto.lastIndexOf('\n', max)
    if (corte < max * 0.5) corte = max
    partes.push(resto.slice(0, corte).trim())
    resto = resto.slice(corte).trim()
  }
  if (resto) partes.push(resto)
  return partes.length ? partes : ['(sin texto)']
}
