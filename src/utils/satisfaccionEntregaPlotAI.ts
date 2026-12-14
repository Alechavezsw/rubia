import type { SatisfaccionEntregaAnalisisPayload } from './satisfaccionEntregaAnalisisData'
import { staffAuthHeaders } from '../services/staffSession'
import { plotLabFetch } from './plotLabApiOrigin'

export async function fetchSatisfaccionEntregaInformeIA(
  analisis: SatisfaccionEntregaAnalisisPayload
): Promise<string> {
  const resp = await plotLabFetch('/api/plotai/satisfaccion-entrega-informe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...staffAuthHeaders() },
    body: JSON.stringify({ analisis })
  })

  const json = (await resp.json().catch(() => ({}))) as { report?: string; error?: string }

  if (!resp.ok) {
    throw new Error(json.error || 'Error al generar el informe con IA.')
  }

  const report = (json.report || '').trim()
  if (!report) {
    throw new Error('La IA no devolvió contenido para el informe.')
  }

  return report
}
