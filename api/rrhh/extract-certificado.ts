import type { VercelRequest, VercelResponse } from '@vercel/node'
import { claudeGenerateText } from '../_lib/claude/text'
import { isAnthropicConfigured } from '../_lib/claude/client'
import { requireStaffSession } from '../_lib/staffAuth'
import { exigirPresupuesto, quienStaff } from '../_lib/claude/usage'


type Body = {
  mimeType?: string
  dataUrl?: string
}

function stripDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
  if (!m) return null
  const mimeType = m[1]
  const base64 = m[2]
  if (!mimeType || !base64) return null
  return { mimeType, base64 }
}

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
    const candidate = stripFences.slice(first, last + 1)
    try {
      return JSON.parse(candidate) as Record<string, unknown>
    } catch {
      return null
    }
  }
  return null
}

/**
 * Extrae fechas de reposo / certificación desde certificado médico o constancia de alumno (imagen o PDF).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Method not allowed' })
    return
  }

  // Gasta en Claude: solo personal logueado y con tope diario.
  const staff = requireStaffSession(req, res)
  if (!staff) return
  const quien = quienStaff(staff, 'extract-certificado')
  if (!(await exigirPresupuesto(res, quien, staff.rol))) return

  const apiKey = isAnthropicConfigured()
  if (!apiKey) {
    res.status(500).json({ success: false, error: 'ANTHROPIC_API_KEY no configurada.' })
    return
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as Body
  const dataUrl = (body?.dataUrl || '').trim()
  if (!dataUrl) {
    res.status(400).json({ success: false, error: 'dataUrl requerido' })
    return
  }

  const parsed = stripDataUrl(dataUrl)
  if (!parsed) {
    res.status(400).json({ success: false, error: 'dataUrl inválido (se espera base64 data:...)' })
    return
  }

  try {
    const isPdf = parsed.mimeType === 'application/pdf'
    const system = `Sos un asistente de RRHH en Argentina. Analizá ${isPdf ? 'un PDF' : 'una imagen'} de certificado médico de reposo o constancia de alumno regular / examen.

REGLAS:
- Devolvé SOLO JSON válido (sin markdown, sin texto extra).
- No inventes fechas: si no se leen, usá null.
- Fechas en formato YYYY-MM-DD.
- dias_reposo_sugeridos: número entero de días de reposo indicados en el documento, si constan; si no, null.
- tipo_documento: "certificado_medico" | "estudiante" | "otro" | null

SCHEMA JSON:
{
  "fecha_inicio": string|null,
  "fecha_fin": string|null,
  "dias_reposo_sugeridos": number|null,
  "tipo_documento": string|null,
  "titulo_detectado": string|null,
  "confidence": number|null,
  "notas": string|null
}

notas: una frase corta con lo que interpretaste (ej. "Reposo 3 días desde 12/03").`

    const response = { text: await claudeGenerateText({ quien, contents: [
        {
          role: 'user',
          parts: [
            { text: system },
            { inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } }
          ]
        }
      ] }) }

    const text = String((response as any)?.text ?? '').trim()
    const data = tryParseJsonFromModelText(text)
    if (!data) {
      res.status(502).json({
        success: false,
        error: 'La IA no devolvió JSON válido. Probá con otra foto más nítida.',
        debug_preview: text.slice(0, 240)
      })
      return
    }
    res.status(200).json({ success: true, data })
  } catch (e) {
    res.status(500).json({
      success: false,
      error: e instanceof Error ? e.message : 'Error extrayendo certificado'
    })
  }
}
