import { getAgentSupabase } from '../claude/supabase'
import { ITEM_POR_CLAVE } from './catalogo'

/**
 * Lectura de configuraciones del lado del servidor, con caché corto (las funciones de Vercel
 * se reutilizan entre pedidos: un cambio se ve en menos de un minuto sin redeploy).
 * Si la tabla no existe o falla la consulta, rigen los valores por defecto del catálogo.
 */

const TTL_MS = 60 * 1000
let cache: { at: number; valores: Map<string, unknown> } | null = null

export async function leerConfiguraciones(forzar = false): Promise<Map<string, unknown>> {
  if (!forzar && cache && Date.now() - cache.at < TTL_MS) return cache.valores
  const valores = new Map<string, unknown>()
  try {
    const { data, error } = await getAgentSupabase().from('configuracion_sistema').select('clave,valor')
    if (!error) for (const r of (data || []) as Array<{ clave: string; valor: unknown }>) valores.set(r.clave, r.valor)
  } catch {
    /* sin tabla o sin service role: defaults */
  }
  cache = { at: Date.now(), valores }
  return valores
}

export function invalidarConfiguraciones() {
  cache = null
}

/** Valor de una clave del catálogo (el guardado o, si no hay, el defecto). */
export async function cfg<T = unknown>(clave: string): Promise<T> {
  const valores = await leerConfiguraciones()
  if (valores.has(clave)) return valores.get(clave) as T
  return ITEM_POR_CLAVE.get(clave)?.defecto as T
}

/** Número de una clave, con respaldo si el guardado no fuera numérico. */
export async function cfgNum(clave: string): Promise<number> {
  const v = Number(await cfg(clave))
  if (Number.isFinite(v)) return v
  return Number(ITEM_POR_CLAVE.get(clave)?.defecto) || 0
}

/** Varias claves de una vez (una sola lectura). */
export async function cfgVarias(claves: string[]): Promise<Record<string, unknown>> {
  const valores = await leerConfiguraciones()
  const out: Record<string, unknown> = {}
  for (const k of claves) out[k] = valores.has(k) ? valores.get(k) : ITEM_POR_CLAVE.get(k)?.defecto
  return out
}

/**
 * Valor guardado (no el defecto) leído de la última carga en memoria, sin esperar a la base.
 * Para funciones síncronas (p. ej. el modelo de IA): quien las use debe haber llamado antes a leerConfiguraciones().
 */
export function cfgGuardadoSync<T = unknown>(clave: string): T | undefined {
  return cache?.valores.has(clave) ? (cache.valores.get(clave) as T) : undefined
}
