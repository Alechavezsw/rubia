import { useEffect, useState } from 'react'
import { getStaffAuthToken } from '../../services/staffSession'
import { plotLabFetch } from '../../utils/plotLabApiOrigin'

/**
 * Configuraciones del sistema (Administración → Configuraciones) del lado del navegador.
 * - Se cargan una vez por sesión desde /api/admin/configuracion y quedan en caché (también en localStorage,
 *   para que las lecturas síncronas tengan el último valor conocido aun antes de la primera respuesta).
 * - Sin sesión del equipo (tótem, chat web) se piden solo los datos públicos de la empresa.
 * - Si no hay nada cargado rige el valor por defecto que pasa quien lee.
 */

export type TipoConfig = 'numero' | 'texto' | 'texto_largo' | 'booleano' | 'opcion' | 'lista' | 'hora'

export type ItemConfiguracion = {
  clave: string
  grupo: string
  titulo: string
  descripcion: string
  tipo: TipoConfig
  defecto: unknown
  unidad?: string
  min?: number
  max?: number
  paso?: number
  opciones?: Array<{ valor: string; label: string }>
  aplica: string
  valor: unknown
  modificado: boolean
  actualizado_por: string | null
  actualizado_at: string | null
}
export type GrupoConfiguracion = { id: string; titulo: string; descripcion: string; icono: string }
export type CambioHistorial = {
  id: number
  clave: string
  valor_anterior: unknown
  valor_nuevo: unknown
  usuario_nombre: string | null
  created_at: string
}
export type VariableServidor = { nombre: string; grupo: string; descripcion: string; secreto: boolean; cargada: boolean; valor: string | null }
export type RespuestaConfiguracion = {
  grupos: GrupoConfiguracion[]
  items: ItemConfiguracion[]
  puede_editar: boolean
  historial: CambioHistorial[]
  variables: VariableServidor[]
}

const LS_KEY = 'plotlab_config_sistema_v1'

let valores: Record<string, unknown> = (() => {
  try {
    const raw = localStorage.getItem(LS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
  } catch {
    return {}
  }
})()
let cargando: Promise<void> | null = null
let cargadoAt = 0
const oyentes = new Set<() => void>()

function publicar(nuevos: Record<string, unknown>) {
  valores = nuevos
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(nuevos))
  } catch {
    /* sin storage */
  }
  oyentes.forEach((f) => f())
}

async function pedir<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStaffAuthToken()
  const resp = await plotLabFetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers || {}) }
  })
  const raw = await resp.text()
  let json: unknown = null
  try {
    json = raw ? JSON.parse(raw) : null
  } catch {
    /* no JSON */
  }
  if (!resp.ok) throw new Error((json as { error?: string } | null)?.error || raw.slice(0, 200) || `Error ${resp.status}`)
  return json as T
}

/** Trae todo (catálogo, valores y, si es admin, historial y variables) y actualiza la caché. */
export async function obtenerConfiguracion(): Promise<RespuestaConfiguracion> {
  const r = await pedir<RespuestaConfiguracion>('/api/admin/configuracion')
  publicar(Object.fromEntries(r.items.map((i) => [i.clave, i.valor])))
  cargadoAt = Date.now()
  return r
}

/** Carga en segundo plano (una vez cada 10 minutos como mucho). */
export function asegurarConfiguracion(): Promise<void> {
  if (cargando) return cargando
  if (Date.now() - cargadoAt < 10 * 60 * 1000) return Promise.resolve()
  const conSesion = !!getStaffAuthToken()
  cargando = (
    conSesion
      ? obtenerConfiguracion().then(() => undefined)
      : pedir<{ valores: Record<string, unknown> }>('/api/admin/configuracion?publico=1').then((r) => {
          publicar({ ...valores, ...r.valores })
          cargadoAt = Date.now()
        })
  )
    .catch(() => undefined)
    .finally(() => {
      cargando = null
    })
  return cargando
}

export async function guardarConfiguracion(cambios: Record<string, unknown | null>): Promise<void> {
  await pedir('/api/admin/configuracion', { method: 'PUT', body: JSON.stringify({ cambios }) })
  cargadoAt = 0
  await obtenerConfiguracion()
}

/** Lectura síncrona: último valor conocido o el defecto. Dispara la carga si hace falta. */
export function valorConfig<T>(clave: string, defecto: T): T {
  void asegurarConfiguracion()
  const v = valores[clave]
  if (v === undefined || v === null) return defecto
  if (typeof defecto === 'number') {
    const n = Number(v)
    return (Number.isFinite(n) ? n : defecto) as T
  }
  if (Array.isArray(defecto)) return (Array.isArray(v) && v.length ? v : defecto) as T
  if (typeof defecto === 'string') return (typeof v === 'string' ? v : defecto) as T
  if (typeof defecto === 'boolean') return (typeof v === 'boolean' ? v : defecto) as T
  return v as T
}

/** Hook: valor de una configuración, que se actualiza solo cuando llega o cambia. */
export function useValorConfig<T>(clave: string, defecto: T): T {
  const [, setTick] = useState(0)
  useEffect(() => {
    const f = () => setTick((t) => t + 1)
    oyentes.add(f)
    void asegurarConfiguracion()
    return () => {
      oyentes.delete(f)
    }
  }, [])
  return valorConfig(clave, defecto)
}
