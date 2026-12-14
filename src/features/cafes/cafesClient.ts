import { staffAuthHeaders } from '../../services/staffSession'
import { plotLabFetch } from '../../utils/plotLabApiOrigin'

/** Cliente de /api/cafes (todo pasa por el servidor con sesión del equipo). */

/** Fila de cafés vendidos a clientes: no es un empleado. */
export const ID_CLIENTES = 0

export type CeldaCafe = { id_usuario: number; fecha: string; cantidad: number; monto: number }
export type SemanaCafes = { precio: number; precioClientes: number; celdas: CeldaCafe[] }

export class SesionVencida extends Error {}

async function pedir<T>(path: string, init?: RequestInit): Promise<T> {
  let resp: Response
  try {
    resp = await plotLabFetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...staffAuthHeaders() }
    })
  } catch {
    throw new Error('No hay conexión. Revisá internet y probá de nuevo.')
  }
  if (resp.status === 401) throw new SesionVencida('Tu sesión venció.')
  const json = (await resp.json().catch(() => null)) as (T & { error?: string }) | null
  if (!resp.ok || !json) throw new Error(json?.error || 'No se pudo guardar o leer. Probá de nuevo.')
  return json
}

export const leerSemana = (lunes: string) => pedir<SemanaCafes>(`/api/cafes?lunes=${lunes}`)

export const marcarCafe = (accion: 'sumar' | 'deshacer', idUsuario: number, fecha: string) =>
  pedir<{ celda: CeldaCafe }>('/api/cafes', {
    method: 'POST',
    body: JSON.stringify({ accion, id_usuario: idUsuario, fecha })
  }).then((r) => r.celda)
