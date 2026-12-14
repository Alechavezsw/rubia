import { callGeminiGenerateContent } from './geminiApiClient'
export type CvMetadataIa = {
  nombre_detectado?: string | null
  email_detectado?: string | null
  telefono_detectado?: string | null
  resumen?: string | null
  experiencia_anios?: number | null
  habilidades?: string[]
  educacion?: string | null
  idiomas?: string[]
  puesto_sugerido?: string | null
  score_plot?: number | null
  fortalezas_plot?: string[]
  gaps_plot?: string[]
  confidence?: number | null
  notas?: string | null
}

const PLOT_FILOSOFIA = `Filosofía Rubia Motors (San Juan, Argentina):
- Empresa gráfica e industrial multisector: diseño, imprenta, taller gráfico, instalaciones, metalúrgica, caja y atención al público.
- Valores: calidad, puntualidad, trabajo en equipo, proactividad, orientación al cliente y mejora continua.
- Perfil ideal: responsable, adaptable, comunicativo, con ganas de aprender y resolver problemas en entorno dinámico.`

function tryParseJsonFromModelText(text: string): Record<string, unknown> | null {
  const raw = String(text || '').trim()
  if (!raw) return null
  const stripFences = raw
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim()
  try {
    return JSON.parse(stripFences) as Record<string, unknown>
  } catch {
    // continue
  }
  const first = stripFences.indexOf('{')
  const last = stripFences.lastIndexOf('}')
  if (first >= 0 && last > first) {
    try {
      return JSON.parse(stripFences.slice(first, last + 1)) as Record<string, unknown>
    } catch {
      return null
    }
  }
  return null
}

function stripDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
  if (!m) return null
  const mimeType = m[1]
  const base64 = m[2]
  if (!mimeType || !base64) return null
  return { mimeType, base64 }
}

const MAX_CANDIDATES_IA = 80
const MAX_CV_BYTES = 4 * 1024 * 1024

export async function filterPostulacionesPlotAI(
  query: string,
  candidates: Array<{
    id: number
    nombre: string
    puesto: string
    resumen?: string | null
    habilidades?: string[]
    score_plot?: number | null
  }>
): Promise<Array<{ id: number; match_score: number; motivo: string }>> {
  if (!candidates.length) return []

  const list = candidates.slice(0, MAX_CANDIDATES_IA)
  const listText = list
    .map(
      (c) =>
        `- id=${c.id} | ${c.nombre} | puesto=${c.puesto} | score_plot=${c.score_plot ?? '—'} | skills=${(c.habilidades || []).slice(0, 8).join(', ')} | resumen=${(c.resumen || '').slice(0, 200)}`
    )
    .join('\n')

  const prompt = `Sos RubiaAI filtrando candidatos para Rubia Motors.

${PLOT_FILOSOFIA}

Consulta del reclutador: "${query}"

Candidatos:
${listText}

Devolvé SOLO JSON: { "resultados": [ { "id": number, "match_score": 0-100, "motivo": "frase corta" } ] }
Ordená por match_score descendente. Incluí solo candidatos con match_score >= 25.`

  const text = await callGeminiGenerateContent({
    model: 'gemini-2.5-flash',
    contents: prompt
  })

  const data = tryParseJsonFromModelText(text)
  const arr = (data?.resultados as Array<{ id: number; match_score: number; motivo: string }>) || []
  return arr.filter((r) => r?.id != null && Number.isFinite(r.match_score))
}

export async function extractCvMetadataPlotAI(
  dataUrl: string,
  puestoPostulado?: string
): Promise<CvMetadataIa> {
  const parsed = stripDataUrl(dataUrl)
  if (!parsed) throw new Error('No se pudo leer el archivo del CV.')

  const bytes = (parsed.base64.length * 3) / 4
  if (bytes > MAX_CV_BYTES) {
    throw new Error('El CV supera 4 MB. Probá con un PDF más liviano.')
  }

  const mime = parsed.mimeType.toLowerCase()
  if (
    !mime.includes('pdf') &&
    !mime.startsWith('image/') &&
    !mime.includes('word') &&
    !mime.includes('document')
  ) {
    throw new Error('Formato no soportado para análisis IA. Usá PDF si podés.')
  }

  const puestoCtx = puestoPostulado ? `El candidato se postuló para: ${puestoPostulado}.` : ''

  const system = `Sos RubiaAI, asistente de RRHH de Rubia Motors en Argentina. Analizá un CV.

${PLOT_FILOSOFIA}

${puestoCtx}

REGLAS:
- Devolvé SOLO JSON válido (sin markdown).
- No inventes datos: si no constan, usá null o [].
- score_plot: 0-100 según fit con la filosofía Rubia y el puesto postulado.
- fortalezas_plot y gaps_plot: arrays cortos en español rioplatense.

SCHEMA:
{
  "nombre_detectado": string|null,
  "email_detectado": string|null,
  "telefono_detectado": string|null,
  "resumen": string|null,
  "experiencia_anios": number|null,
  "habilidades": string[],
  "educacion": string|null,
  "idiomas": string[],
  "puesto_sugerido": string|null,
  "score_plot": number|null,
  "fortalezas_plot": string[],
  "gaps_plot": string[],
  "confidence": number|null,
  "notas": string|null
}`

  const text = await callGeminiGenerateContent({
    model: 'gemini-2.5-flash',
    contents: [
      {
        role: 'user',
        parts: [{ text: system }, { inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } }]
      }
    ]
  })

  const data = tryParseJsonFromModelText(text)
  if (!data) {
    throw new Error('RubiaAI no devolvió un análisis válido. Reintentá con un PDF.')
  }
  return data as CvMetadataIa
}

export type FormularioMetadataIa = CvMetadataIa & {
  recomendacion_rrhh?: string | null
}

export async function analyzeFormularioExternoPlotAI(input: {
  nombre: string
  email: string
  telefono?: string | null
  puesto: string
  respuestas: Record<string, string>
  respuestasLegibles: string
}): Promise<FormularioMetadataIa> {
  const prompt = `Sos RubiaAI, asistente de RRHH de Rubia Motors en Argentina. Analizá una postulación recibida por formulario extendido (sin CV adjunto en este envío).

${PLOT_FILOSOFIA}

Puesto al que se postula: ${input.puesto}

Datos del candidato:
- Nombre: ${input.nombre}
- Email: ${input.email}
- Teléfono: ${input.telefono || '—'}

Respuestas del formulario:
${input.respuestasLegibles}

REGLAS:
- Devolvé SOLO JSON válido (sin markdown).
- Basate solo en las respuestas; no inventes experiencia no mencionada.
- score_plot: 0-100 según fit con la filosofía Rubia y el puesto.
- recomendacion_rrhh: 1-2 frases accionables para el equipo de RRHH (entrevistar, descartar, pedir portfolio, etc.).

SCHEMA:
{
  "nombre_detectado": string|null,
  "email_detectado": string|null,
  "telefono_detectado": string|null,
  "resumen": string|null,
  "experiencia_anios": number|null,
  "habilidades": string[],
  "educacion": string|null,
  "idiomas": string[],
  "puesto_sugerido": string|null,
  "score_plot": number|null,
  "fortalezas_plot": string[],
  "gaps_plot": string[],
  "confidence": number|null,
  "notas": string|null,
  "recomendacion_rrhh": string|null
}`

  const text = await callGeminiGenerateContent({
    model: 'gemini-2.5-flash',
    contents: prompt
  })

  const data = tryParseJsonFromModelText(text)
  if (!data) {
    throw new Error('RubiaAI no devolvió un análisis válido. Reintentá.')
  }
  return data as FormularioMetadataIa
}
