
import type {
  BetaMessage,
  BetaMessageParam,
  BetaToolResultBlockParam,
  BetaToolUseBlock
} from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { signPendingAction } from './actionToken'
import type { AgentDefinition } from './agents'
import { fallbackParams, getAgentModel, getAnthropic } from './client'
import { leerConfiguraciones } from '../configuracion'
import { runToolSafely, type AgentContext } from './tools'
import { registrarUsoIa, type IaQuien } from './usage'

/** Eventos que el runner emite hacia el navegador (SSE). */
export type AgentEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool'; name: string; input: unknown }
  | { type: 'tool_result'; name: string; ok: boolean }
  | { type: 'confirm'; token: string; tool: string; descripcion: string; input: unknown }
  | { type: 'formulario'; tipo: 'op' | 'venta' | 'presupuesto'; descripcion: string; datos: unknown; advertencias: string[] }
  | { type: 'done'; stop_reason: string | null; model: string; usage: { input: number; output: number; cache_read: number } }
  | { type: 'error'; message: string }

const MAX_TURNS = 12
/** Qué ve el usuario después de cada preparar_*. */
const EN_PANTALLA = {
  op: 'el usuario ve un botón para abrir «Nueva OP» en el tablero con estos datos, y guarda desde ahí.',
  venta: 'el usuario ve la venta completa con el botón «Registrar venta» (ahí mismo elige o corrige el cobro) y la opción de editarla en el formulario.',
  presupuesto: 'el usuario ve el presupuesto completo con el botón «Guardar presupuesto» y la opción de editarlo en el formulario.'
} as const
/** Modelos con fallback server-side ante rechazos de seguridad. */
function contextNote(ctx: AgentContext): string {
  const ahora = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'full', timeStyle: 'short' })
  const quien = ctx.user ? `Usuario: ${ctx.user.nombre} (rol ${ctx.user.rol}, id ${ctx.user.sub}).` : 'Usuario: cliente anónimo.'
  return `Fecha y hora actual en Argentina: ${ahora}. ${quien}`
}

/**
 * Loop agéntico con streaming. Las tools de lectura se ejecutan en el servidor;
 * las de escritura se convierten en una propuesta firmada que el usuario confirma.
 */
type RunOpts = {
  agent: AgentDefinition
  ctx: AgentContext
  history: BetaMessageParam[]
  emit: (e: AgentEvent) => void
  signal?: AbortSignal
  /** Quién origina el gasto (se registra en ia_uso). */
  quien: IaQuien
}

type Acumulado = { input: number; output: number; cache_read: number; cache_write: number; model: string }

export async function runAgent(opts: RunOpts): Promise<void> {
  await leerConfiguraciones() // modelo elegido en Configuraciones
  const acc: Acumulado = { input: 0, output: 0, cache_read: 0, cache_write: 0, model: getAgentModel() }
  try {
    await runAgentLoop(opts, acc)
  } finally {
    // Se registra lo consumido aunque el usuario corte o haya un error a mitad de camino.
    if (acc.input || acc.output) {
      await registrarUsoIa(opts.quien, opts.agent.id, acc.model, {
        input_tokens: acc.input,
        output_tokens: acc.output,
        cache_read_input_tokens: acc.cache_read,
        cache_creation_input_tokens: acc.cache_write
      })
    }
  }
}

async function runAgentLoop(opts: RunOpts, usage: Acumulado): Promise<void> {
  const { agent, ctx, emit } = opts
  const client = getAnthropic()
  const model = getAgentModel()
  const toolsByName = new Map(agent.tools.map((t) => [t.def.name, t]))

  // La nota de contexto va como mensaje de sistema al final: no rompe la caché del prompt fijo.
  // En el primer mensaje de la charla, el agente puede sumar contexto vivo (ej. alertas del día).
  const extra = opts.history.length <= 1 && agent.contextoInicial ? await agent.contextoInicial(ctx) : null
  const messages: BetaMessageParam[] = [...opts.history, { role: 'system', content: extra ? `${contextNote(ctx)}\n${extra}` : contextNote(ctx) }]
  let last: BetaMessage | null = null

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const stream = client.beta.messages.stream(
      {
        model,
        max_tokens: 16000,
        system: [{ type: 'text', text: agent.system }],
        tools: [...agent.tools.map((t) => t.def), ...(agent.serverTools || [])],
        messages,
        output_config: { effort: agent.effort },
        cache_control: { type: 'ephemeral' },
        ...fallbackParams(model)
      },
      { signal: opts.signal }
    )
    stream.on('text', (delta) => emit({ type: 'text', delta }))
    // Las server tools (búsqueda web) corren en Anthropic: solo se avisan para el chip de estado.
    stream.on('streamEvent', (ev) => {
      if (ev.type === 'content_block_start' && ev.content_block.type === 'server_tool_use') {
        emit({ type: 'tool', name: ev.content_block.name, input: {} })
      }
    })

    const message = await stream.finalMessage()
    last = message
    usage.input += message.usage.input_tokens || 0
    usage.output += message.usage.output_tokens || 0
    usage.cache_read += message.usage.cache_read_input_tokens || 0
    usage.cache_write += message.usage.cache_creation_input_tokens || 0
    usage.model = message.model

    if (message.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: message.content })
      continue
    }
    if (message.stop_reason !== 'tool_use') break

    const toolUses = message.content.filter((b): b is BetaToolUseBlock => b.type === 'tool_use')
    if (!toolUses.length) break
    messages.push({ role: 'assistant', content: message.content })

    // Todas las tool_result van en un único mensaje de usuario (mantiene las llamadas en paralelo).
    const results: BetaToolResultBlockParam[] = await Promise.all(
      toolUses.map(async (tu): Promise<BetaToolResultBlockParam> => {
        const tool = toolsByName.get(tu.name)
        const input = (tu.input || {}) as Record<string, unknown>
        if (!tool) {
          return { type: 'tool_result', tool_use_id: tu.id, is_error: true, content: `Herramienta desconocida: ${tu.name}` }
        }
        emit({ type: 'tool', name: tu.name, input })

        if (tool.confirm) {
          if (!ctx.user) {
            return { type: 'tool_result', tool_use_id: tu.id, is_error: true, content: 'Escrituras no permitidas en modo público.' }
          }
          const token = signPendingAction({ agentId: ctx.agentId, tool: tu.name, input, sub: ctx.user.sub })
          emit({ type: 'confirm', token, tool: tu.name, descripcion: tool.describe?.(input) || tu.name, input })
          return {
            type: 'tool_result',
            tool_use_id: tu.id,
            content:
              'Acción propuesta al usuario y PENDIENTE de confirmación en pantalla. Todavía no se guardó nada: explicale en una frase qué va a pasar cuando confirme.'
          }
        }

        if (tool.abre) {
          if (!ctx.user) {
            return { type: 'tool_result', tool_use_id: tu.id, is_error: true, content: 'No disponible en modo público.' }
          }
          try {
            const { advertencias: advRaw, ...datos } = (await tool.run(input, ctx)) as Record<string, unknown>
            const advertencias = Array.isArray(advRaw) ? advRaw.map(String).filter(Boolean) : []
            emit({ type: 'tool_result', name: tu.name, ok: true })
            emit({ type: 'formulario', tipo: tool.abre, descripcion: tool.describe?.(input) || tu.name, datos, advertencias })
            return {
              type: 'tool_result',
              tool_use_id: tu.id,
              content: `Listo: ${EN_PANTALLA[tool.abre]} Datos: ${JSON.stringify(datos)}. Todavía no se guardó nada. Decile en una o dos frases qué quedó armado y qué le falta definir, sin repetir las líneas.${advertencias.length ? ` Advertencias detectadas (el usuario también las ve en la tarjeta; comentá las importantes y qué harías): ${advertencias.join(' | ')}` : ''}`
            }
          } catch (e) {
            emit({ type: 'tool_result', name: tu.name, ok: false })
            return { type: 'tool_result', tool_use_id: tu.id, is_error: true, content: e instanceof Error ? e.message : String(e) }
          }
        }

        const r = await runToolSafely(tool, input, ctx)
        emit({ type: 'tool_result', name: tu.name, ok: !r.isError })
        return { type: 'tool_result', tool_use_id: tu.id, content: r.content, ...(r.isError ? { is_error: true } : {}) }
      })
    )
    messages.push({ role: 'user', content: results })
  }

  if (last?.stop_reason === 'refusal') {
    emit({ type: 'text', delta: '\n\nNo puedo ayudar con ese pedido.' })
  } else if (last?.stop_reason === 'max_tokens') {
    emit({ type: 'text', delta: '\n\n[Respuesta cortada por longitud.]' })
  } else if (last?.stop_reason === 'tool_use') {
    emit({ type: 'text', delta: '\n\n[Llegué al límite de pasos para esta consulta. Probá acotarla.]' })
  }
  emit({
    type: 'done',
    stop_reason: last?.stop_reason ?? null,
    model: last?.model || model,
    usage: { input: usage.input, output: usage.output, cache_read: usage.cache_read }
  })
}

