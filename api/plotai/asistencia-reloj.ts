import type { VercelRequest, VercelResponse } from '@vercel/node'
import { beginPlotAiRequest } from './plotaiHttp'
import { claudeGenerateText } from '../_lib/claude/text'
import { isAnthropicConfigured } from '../_lib/claude/client'
import { requireStaffSession } from '../_lib/staffAuth'
import { exigirPresupuesto, quienStaff } from '../_lib/claude/usage'

type SesionResumen = {
  fecha: string
  dia: string
  entrada: string
  salida: string
  horas: number
  extra: number
  anomalia: string | null
}

type EmpleadoResumen = {
  nombre: string
  departamento: string
  totalHoras: number
  totalExtra: number
  diasTrabajados: number
  anomalias: number
  sesionesAnomalas?: SesionResumen[]
}

type Body = {
  empleados?: EmpleadoResumen[]
  periodo?: string
  config?: {
    jornadaLunVie?: number
    jornadaSab?: number
    domingoTodoExtra?: boolean
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginPlotAiRequest(req, res, 'POST, OPTIONS')) return

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  // Gasta en Claude: solo personal logueado y con tope diario.
  const staff = requireStaffSession(req, res)
  if (!staff) return
  const quien = quienStaff(staff, 'asistencia-reloj')
  if (!(await exigirPresupuesto(res, quien, staff.rol))) return

  const apiKey = isAnthropicConfigured()
  if (!apiKey) {
    res.status(500).json({ error: 'ANTHROPIC_API_KEY no configurada en el servidor.' })
    return
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as Body
  const empleados = Array.isArray(body?.empleados) ? body.empleados : []
  if (!empleados.length) {
    res.status(400).json({ error: 'empleados es requerido' })
    return
  }

  const periodo = (body?.periodo || '').trim()
  const cfg = body?.config || {}
  const reglaJornada = `Jornada normal: ${cfg.jornadaLunVie ?? 9}h lun-vie, ${cfg.jornadaSab ?? 5}h sábado${cfg.domingoTodoExtra ? ', domingo todo extra' : ''}.`

  const tabla = empleados
    .map((e) => {
      const anomalas = (e.sesionesAnomalas || [])
        .slice(0, 8)
        .map((s) => `    · ${s.fecha} (${s.dia}): ${s.anomalia || 'ok'} [${s.entrada || '—'} → ${s.salida || '—'}]`)
        .join('\n')
      return `- ${e.nombre} (${e.departamento || 's/d'}): ${e.totalHoras}h totales, ${e.totalExtra}h extra, ${e.diasTrabajados} días, ${e.anomalias} anomalías${anomalas ? `\n${anomalas}` : ''}`
    })
    .join('\n')

  const prompt = `Sos analista de Recursos Humanos de Rubia Motors (San Juan, Argentina). Analizá la asistencia del reloj biométrico${periodo ? ` del período ${periodo}` : ''}.

${reglaJornada}
Las horas y horas extra YA están calculadas; no recalcules números, usá los dados.

DATOS POR EMPLEADO:
${tabla}

Generá un informe profesional en español rioplatense, en markdown, con:
1. **Resumen general** (cantidad de empleados, horas y extras totales aproximadas, panorama).
2. **Horas extra** — quiénes acumulan más y posibles motivos.
3. **Anomalías a revisar** — empleados que olvidan marcar entrada/salida o tienen turnos raros; priorizá los que más anomalías tienen.
4. **Recomendaciones** accionables para el área de RRHH.

Sé concreto y breve. No inventes datos que no estén arriba.`

  try {
    const response = { text: await claudeGenerateText({ quien, contents: [{ role: 'user', parts: [{ text: prompt }] }] }) }

    const text =
      (response as { text?: string })?.text ??
      (response as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
        ?.candidates?.[0]?.content?.parts?.map((p) => p?.text)
        .filter(Boolean)
        .join('\n') ??
      ''

    const informe = String(text || '').trim()
    if (!informe) {
      res.status(502).json({ error: 'La IA no devolvió contenido.' })
      return
    }
    res.status(200).json({ informe })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al generar con IA'
    res.status(500).json({ error: message })
  }
}
