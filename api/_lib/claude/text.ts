import type { BetaContentBlockParam, BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { fallbackParams, getAgentModel, getAnthropic } from './client'
import { leerConfiguraciones } from '../configuracion'
import { registrarUsoIa, type IaQuien } from './usage'

/** Formato heredado de Gemini que todavía mandan los servicios del frontend. */
export type LegacyPart = { text?: string; inlineData?: { mimeType: string; data: string } }
export type LegacyMessage = { role: 'user' | 'model' | 'assistant'; parts: LegacyPart[] }
export type LegacyContents = string | LegacyMessage[]

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

function partToBlock(p: LegacyPart): BetaContentBlockParam | null {
  if (typeof p.text === 'string' && p.text.trim()) return { type: 'text', text: p.text }
  const d = p.inlineData
  if (!d?.data || !d.mimeType) return null
  const mime = d.mimeType.toLowerCase()
  if (IMAGE_TYPES.has(mime)) {
    if (d.data.length * 0.75 > 5 * 1024 * 1024) {
      throw new Error('La imagen supera 5 MB. Subila más liviana o en PDF.')
    }
    return { type: 'image', source: { type: 'base64', media_type: mime as 'image/png', data: d.data } }
  }
  if (mime === 'application/pdf') {
    return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: d.data } }
  }
  if (mime.startsWith('text/') || mime === 'application/json' || mime === 'text/csv') {
    return { type: 'text', text: Buffer.from(d.data, 'base64').toString('utf8') }
  }
  // HEIC, Word, audio, etc.: Claude no los lee directo.
  throw new Error(`Formato no soportado para lectura con IA (${d.mimeType}). Usá PDF, JPG o PNG.`)
}

/** Convierte contents estilo Gemini a mensajes de Claude (model → assistant, PDFs como document). */
export function legacyContentsToMessages(contents: LegacyContents): BetaMessageParam[] {
  if (typeof contents === 'string') return [{ role: 'user', content: contents }]
  const out: BetaMessageParam[] = []
  for (const m of contents) {
    const role = m.role === 'user' ? 'user' : 'assistant'
    const blocks = (m.parts || []).map(partToBlock).filter(Boolean) as BetaContentBlockParam[]
    if (!blocks.length) continue
    // Claude recomienda imágenes/documentos antes del texto.
    blocks.sort((a, b) => Number(a.type === 'text') - Number(b.type === 'text'))
    out.push({ role, content: blocks } as BetaMessageParam)
  }
  while (out.length && out[0].role !== 'user') out.shift()
  if (!out.length) throw new Error('contents vacío')
  return out
}

/**
 * Una llamada de texto/visión a Claude (sin herramientas): extracción, resúmenes,
 * clasificación. Reemplaza ai.models.generateContent de Gemini.
 */
export async function claudeGenerateText(opts: {
  contents: LegacyContents
  system?: string
  effort?: 'low' | 'medium' | 'high'
  maxTokens?: number
  /** Por defecto el de los agentes (ANTHROPIC_MODEL). */
  model?: string
  /** Quién origina el gasto (se registra en ia_uso). */
  quien: IaQuien
}): Promise<string> {
  await leerConfiguraciones() // modelo elegido en Configuraciones
  const model = opts.model || getAgentModel()
  const stream = getAnthropic().beta.messages.stream({
    model,
    max_tokens: opts.maxTokens ?? 32000,
    ...(opts.system ? { system: opts.system } : {}),
    messages: legacyContentsToMessages(opts.contents),
    output_config: { effort: opts.effort ?? 'low' },
    ...fallbackParams(model)
  })
  const msg = await stream.finalMessage()
  // Se registra también lo que se cobró aunque después falle el parseo.
  await registrarUsoIa(opts.quien, null, msg.model, msg.usage)
  if (msg.stop_reason === 'refusal') throw new Error('Claude rechazó la solicitud.')
  const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim()
  if (!text) throw new Error('Claude no devolvió texto.')
  return text
}
