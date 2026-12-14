import Anthropic from '@anthropic-ai/sdk'
import { cfgGuardadoSync } from '../configuracion'

/** Modelo por defecto de los agentes de Rubia Motors: Sonnet 5.5 responde bastante más rápido que Opus. Se puede pisar con ANTHROPIC_MODEL. */
export const DEFAULT_AGENT_MODEL = 'claude-sonnet-5-5'

/** Orden: el elegido en Administración → Configuraciones, después ANTHROPIC_MODEL, después el por defecto. */
export function getAgentModel(): string {
  const elegido = cfgGuardadoSync<string>('plotai.modelo')
  return (typeof elegido === 'string' && elegido.trim()) || (process.env.ANTHROPIC_MODEL || '').trim() || DEFAULT_AGENT_MODEL
}

/** true si hay credencial Anthropic configurada en el servidor. */
export function isAnthropicConfigured(): boolean {
  return Boolean((process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || '').trim())
}

let client: Anthropic | null = null

/** Cliente único por instancia de función. Lee ANTHROPIC_API_KEY del entorno (nunca VITE_*). */
export function getAnthropic(): Anthropic {
  if (!client) client = new Anthropic({ maxRetries: 2 })
  return client
}

/** Mensaje de error legible para la UI a partir de errores tipados del SDK. */
export function describeAnthropicError(err: unknown): { status: number; message: string } {
  if (err instanceof Anthropic.RateLimitError) {
    return { status: 429, message: 'Claude está con mucha demanda. Probá de nuevo en unos segundos.' }
  }
  if (err instanceof Anthropic.AuthenticationError) {
    return { status: 500, message: 'ANTHROPIC_API_KEY inválida o ausente en el servidor.' }
  }
  if (err instanceof Anthropic.BadRequestError) {
    return { status: 400, message: `Solicitud inválida a Claude: ${err.message}` }
  }
  if (err instanceof Anthropic.APIError && typeof err.status === 'number') {
    return { status: err.status >= 500 ? 502 : err.status, message: `Error de Claude (${err.status}).` }
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return { status: 502, message: 'No se pudo conectar con Claude.' }
  }
  return { status: 500, message: err instanceof Error ? err.message : 'Error inesperado del agente.' }
}

/** Modelos con respaldo automático del lado del servidor (beta server-side-fallback). */
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-1', 'claude-fable-5-2'])

export function fallbackParams(model: string): { betas?: string[]; fallbacks?: 'default' } {
  return FALLBACK_MODELS.has(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}
}

/** Modelo para la atención al público (chat web, tótem): más rápido y barato que el de los agentes internos. */
export const DEFAULT_PUBLIC_MODEL = 'claude-sonnet-5-5'
export function getPublicModel(): string {
  return (process.env.ANTHROPIC_MODEL_PUBLICO || '').trim() || DEFAULT_PUBLIC_MODEL
}
