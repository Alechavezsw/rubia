import type { VercelRequest, VercelResponse } from '@vercel/node'
import { beginCorsRequest } from '../_lib/security'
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

  // Fallback: find the biggest {...} block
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res, 'POST, OPTIONS')) return

  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Method not allowed' })
    return
  }

  // Gasta en Claude: solo personal logueado y con tope diario.
  const staff = requireStaffSession(req, res)
  if (!staff) return
  const quien = quienStaff(staff, 'extract-ticket')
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
    const system = `Sos un asistente contable. Extraé datos de un ticket/factura/recibo a partir de ${isPdf ? 'un PDF' : 'una imagen'}.

REGLAS:
- Devolvé SOLO JSON válido (sin markdown, sin texto extra).
- Si un campo no está, usá null.
- Números: usá punto decimal. No inventes.
- Fecha en formato YYYY-MM-DD si se puede inferir; si no, null.

SCHEMA JSON:
{
  "fecha": string|null,
  "proveedor": string|null,
  "categoria": string|null,
  "descripcion": string|null,
  "total": number|null,
  "iva": number|null,
  "neto": number|null,
  "moneda": string|null,
  "metodo_pago": string|null,
  "numero_comprobante": string|null,
  "cuit": string|null,
  "letra": string|null,
  "punto_venta": number|null,
  "iva_porcentaje": number|null,
  "tipo_comprobante": string|null,
  "cae": string|null,
  "confidence": number|null,
  "raw_text_hint": string|null
}

Categoria: intentá elegir una etiqueta corta tipo: Combustible, Limpieza, Insumos, Servicios, Repuestos, Transporte, Comida, Otros.
Descripcion: una frase corta con lo principal (ej. "Nafta", "Insumos de oficina", "Service", etc.).
numero_comprobante: punto de venta y número si se ve (ej. 0001-00001234), o el n° de recibo/ticket.
cuit: CUIT del emisor (11 dígitos) si se ve.
letra: A, B o C si el comprobante lo indica.
punto_venta: número de PV si se ve aparte.
iva_porcentaje: 21, 10.5, 27, 0, etc. si se infiere.
tipo_comprobante: Factura, Ticket, Recibo, Nota de Crédito o Nota de Débito.
cae: código CAE/CAEA si aparece.
El IVA extraído (campo iva) es el monto de IVA del comprobante, no el porcentaje.`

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
        error: 'La IA devolvió una respuesta que no es JSON válido. Probá con otra foto/PDF más nítido.',
        debug_preview: text.slice(0, 240)
      })
      return
    }
    res.status(200).json({ success: true, data })
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : 'Error extrayendo ticket' })
  }
}

