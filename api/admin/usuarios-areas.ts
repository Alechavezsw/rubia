import type { VercelRequest, VercelResponse } from '@vercel/node'
import { faltaTabla } from '../_lib/areasUsuario'
import { getAgentSupabase } from '../_lib/claude/supabase'
import { areasValidas } from '../_lib/concesionaria/areas'
import { beginCorsRequest } from '../_lib/security'
import { requireStaffSession } from '../_lib/staffAuth'

/**
 * Áreas asignadas a cada persona. Solo gerencia y administración.
 * - GET  → { areas: { [id_usuario]: AreaId[] } }
 * - POST { id_usuario, areas }   lista vacía = sin límite por área
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res)) return
  const sesion = requireStaffSession(req, res)
  if (!sesion) return
  const sb = getAgentSupabase()
  try {
    // El rol se lee de la base: el de la sesión puede tener hasta 12 horas.
    const { data: actor, error: errorActor } = await sb.from('usuarios').select('rol, activo').eq('id', sesion.sub).maybeSingle()
    if (errorActor) throw new Error(errorActor.message)
    if (!actor?.activo || !['gerencia', 'administracion'].includes(actor.rol))
      return res.status(403).json({ error: 'Solo gerencia y administración asignan áreas.' })

    if (req.method === 'GET') {
      const { data, error } = await sb.from('rm_usuario_areas').select('id_usuario, areas')
      if (error && faltaTabla(error)) return res.status(503).json({ error: 'Falta actualizar la base para usar las áreas (010_areas.sql).' })
      if (error) throw new Error(error.message)
      return res.status(200).json({ areas: Object.fromEntries((data ?? []).map((f) => [f.id_usuario, areasValidas(f.areas)])) })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' })

    const { id_usuario, areas } = (req.body ?? {}) as { id_usuario?: unknown; areas?: unknown }
    const validas = areasValidas(areas)
    // Un área desconocida no se descarta en silencio: una lista vacía quitaría el límite.
    if (!Number.isInteger(id_usuario) || !Array.isArray(areas) || validas.length !== new Set(areas).size)
      return res.status(400).json({ error: 'Pedido inválido.' })
    const { error } = await sb
      .from('rm_usuario_areas')
      .upsert({ id_usuario, areas: validas, actualizado_por: sesion.sub, actualizado_en: new Date().toISOString() })
    if (error && faltaTabla(error)) return res.status(503).json({ error: 'Falta actualizar la base para usar las áreas (010_areas.sql).' })
    if (error?.code === '23503') return res.status(404).json({ error: 'Ese usuario ya no existe.' })
    if (error) throw new Error(error.message)
    return res.status(200).json({ areas: validas })
  } catch (e) {
    console.error('[usuarios-areas]', (e as Error).message)
    return res.status(500).json({ error: 'No se pudo completar. Probá de nuevo.' })
  }
}
