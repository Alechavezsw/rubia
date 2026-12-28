import type { AreaId } from '../features/concesionaria/areas'
import { plotLabFetch } from '../utils/plotLabApiOrigin'
import { staffAuthHeaders } from './staffSession'

async function pedir<T>(cuerpo?: unknown): Promise<T> {
  const r = await plotLabFetch('/api/admin/usuarios-areas', {
    method: cuerpo ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...staffAuthHeaders() },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  })
  const datos = (await r.json().catch(() => ({}))) as { areas?: T; error?: string }
  if (!r.ok || !datos.areas) throw new Error(datos.error || 'No se pudo completar. Probá de nuevo.')
  return datos.areas
}

export const leerAreasUsuarios = () => pedir<Record<number, AreaId[]>>()
export const guardarAreasUsuario = (id_usuario: number, areas: AreaId[]) => pedir<AreaId[]>({ id_usuario, areas })
