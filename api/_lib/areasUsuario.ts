import { getAgentSupabase } from './claude/supabase'
import { areasValidas, type AreaId } from './concesionaria/areas'

/** La tabla se crea con supabase/010_areas.sql. Hasta entonces nadie tiene áreas y vale solo el rol. */
export const faltaTabla = (e: { code?: string }): boolean => e.code === '42P01' || e.code === 'PGRST205'

/** Áreas de una persona, leídas en cada pedido: un cambio rige al instante. Cualquier otro error corta el pedido. */
export async function leerAreas(idUsuario: number): Promise<AreaId[]> {
  const { data, error } = await getAgentSupabase().from('rm_usuario_areas').select('areas').eq('id_usuario', idUsuario).maybeSingle()
  if (error) {
    if (faltaTabla(error)) return []
    throw new Error(error.message)
  }
  return areasValidas(data?.areas)
}
