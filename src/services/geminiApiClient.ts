import { plotLabFetch } from '../utils/plotLabApiOrigin'
import { staffAuthHeaders } from './staffSession'

/**
 * Cliente de texto/visión de PlotAI. El servidor (/api/plotai/generate-content)
 * ahora usa Claude (Anthropic); se conserva el formato de contents heredado de
 * Gemini para no tocar a los llamadores. La clave nunca viaja al navegador.
 */

export type GeminiContentPart = {
  text?: string
  inlineData?: { mimeType: string; data: string }
}

export type GeminiContentMessage = {
  role: 'user' | 'model'
  parts: GeminiContentPart[]
}

export type GeminiContents = string | GeminiContentMessage[]

export async function callPlotAIText(opts: { contents: GeminiContents; system?: string }): Promise<string> {
  const resp = await plotLabFetch('/api/plotai/generate-content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...staffAuthHeaders() },
    body: JSON.stringify({ contents: opts.contents, system: opts.system })
  })
  if (resp.status === 404) {
    throw new Error('RubiaAI no disponible en este entorno (falta /api/plotai/generate-content).')
  }
  const raw = await resp.text()
  let json: { text?: string; error?: string } = {}
  try {
    json = raw ? (JSON.parse(raw) as { text?: string; error?: string }) : {}
  } catch {
    if (!resp.ok) throw new Error(raw.slice(0, 200) || `Error RubiaAI (${resp.status})`)
  }
  if (!resp.ok) throw new Error(json.error || raw.slice(0, 200) || `Error RubiaAI (${resp.status})`)
  const text = (json.text || '').trim()
  if (!text) throw new Error('RubiaAI no devolvió texto.')
  return text
}

/** @deprecated Nombre heredado; usa Claude por detrás. El parámetro model se ignora. */
export async function callGeminiGenerateContent(opts: { model?: string; contents: GeminiContents }): Promise<string> {
  return callPlotAIText({ contents: opts.contents })
}

export function isGeminiApiAvailable(): boolean {
  return typeof window !== 'undefined'
}
