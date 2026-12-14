import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getAgentSupabase } from '../_lib/claude/supabase'
import { beginCorsRequest } from '../_lib/security'
import { requireStaffSession } from '../_lib/staffAuth'

type Fila = {
  created_at: string
  usuario_id: number | null
  usuario_nombre: string | null
  origen: string
  modelo: string
  input_tokens: number
  output_tokens: number
  cache_read_tokens: number
  costo_usd: number
}

type Grupo = { clave: string; llamadas: number; costo_usd: number; tokens: number }

function agrupar(filas: Fila[], key: (f: Fila) => string): Grupo[] {
  const m = new Map<string, Grupo>()
  for (const f of filas) {
    const k = key(f)
    const g = m.get(k) || { clave: k, llamadas: 0, costo_usd: 0, tokens: 0 }
    g.llamadas += 1
    g.costo_usd += Number(f.costo_usd) || 0
    g.tokens += (f.input_tokens || 0) + (f.output_tokens || 0) + (f.cache_read_tokens || 0)
    m.set(k, g)
  }
  return [...m.values()]
    .map((g) => ({ ...g, costo_usd: Math.round(g.costo_usd * 100) / 100 }))
    .sort((a, b) => b.costo_usd - a.costo_usd)
}

/** Fecha YYYY-MM-DD en Argentina (UTC-3). */
function diaAr(iso: string): string {
  return new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 10)
}

/** Resumen de uso y costo de IA. Solo gerencia y administración. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res, 'GET, OPTIONS')) return
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  const user = requireStaffSession(req, res)
  if (!user) return
  if (!['gerencia', 'administracion'].includes(user.rol)) {
    res.status(403).json({ error: 'Solo gerencia y administración.' })
    return
  }

  const dias = Math.min(Math.max(Number(req.query.dias) || 30, 1), 365)
  const desde = new Date(Date.now() - dias * 86400_000).toISOString()
  const { data, error } = await getAgentSupabase()
    .from('ia_uso')
    .select('created_at,usuario_id,usuario_nombre,origen,modelo,input_tokens,output_tokens,cache_read_tokens,costo_usd')
    .gte('created_at', desde)
    .order('created_at', { ascending: false })
    .limit(50000)
  if (error) {
    const falta = error.code === '42P01' || error.code === 'PGRST205'
    res.status(falta ? 503 : 500).json({
      error: falta ? 'Falta aplicar el patch 2026-12-09_ia_uso.sql en Supabase.' : error.message
    })
    return
  }
  const filas = (data || []) as Fila[]
  const hoy = diaAr(new Date().toISOString())
  const total = filas.reduce((a, f) => a + (Number(f.costo_usd) || 0), 0)
  const deHoy = filas.filter((f) => diaAr(f.created_at) === hoy)

  res.status(200).json({
    dias,
    total_usd: Math.round(total * 100) / 100,
    hoy_usd: Math.round(deHoy.reduce((a, f) => a + (Number(f.costo_usd) || 0), 0) * 100) / 100,
    llamadas: filas.length,
    limites: {
      por_usuario_usd: Number(process.env.IA_LIMITE_DIARIO_USD) || 5,
      publico_usd: Number(process.env.IA_LIMITE_DIARIO_PUBLICO_USD) || 10
    },
    por_dia: agrupar(filas, (f) => diaAr(f.created_at)).sort((a, b) => a.clave.localeCompare(b.clave)),
    por_usuario: agrupar(filas, (f) => (f.usuario_id == null ? 'Público / sin usuario' : f.usuario_nombre || `Usuario ${f.usuario_id}`)),
    por_origen: agrupar(filas, (f) => f.origen),
    por_modelo: agrupar(filas, (f) => f.modelo)
  })
}
