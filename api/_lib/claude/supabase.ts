import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseServerKey, getSupabaseServerUrl } from '../security'

let sb: SupabaseClient | null = null

/**
 * Cliente Supabase del servidor (service role). Salta RLS: por eso cada tool
 * de agente valida rol y tabla en código antes de consultar.
 */
export function getAgentSupabase(): SupabaseClient {
  if (sb) return sb
  const url = getSupabaseServerUrl()
  const key = getSupabaseServerKey()
  if (!url || !key) throw new Error('Supabase no configurado en el servidor (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).')
  sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return sb
}

type ColumnInfo = { name: string; type: string; format?: string; description?: string }

let schemaCache: { at: number; tables: Record<string, ColumnInfo[]> } | null = null
const SCHEMA_TTL_MS = 10 * 60 * 1000

/**
 * Columnas reales de las tablas, leídas del OpenAPI de PostgREST. Así el agente
 * conoce el esquema vivo de Supabase sin depender de los 600+ patches.
 */
export async function getTableColumns(table: string): Promise<ColumnInfo[] | null> {
  const now = Date.now()
  if (!schemaCache || now - schemaCache.at > SCHEMA_TTL_MS) {
    const url = getSupabaseServerUrl()
    const key = getSupabaseServerKey()
    const resp = await fetch(`${url.replace(/\/$/, '')}/rest/v1/`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/openapi+json' }
    })
    // Sin service role el OpenAPI responde 401: se infiere de una fila de muestra.
    if (!resp.ok) return sampleColumns(table)
    const spec = (await resp.json()) as {
      definitions?: Record<string, { properties?: Record<string, { type?: string; format?: string; description?: string }> }>
    }
    const tables: Record<string, ColumnInfo[]> = {}
    for (const [name, def] of Object.entries(spec.definitions || {})) {
      tables[name] = Object.entries(def.properties || {}).map(([col, p]) => ({
        name: col,
        type: p.type || 'unknown',
        format: p.format,
        // PostgREST pone notas de PK/FK en description; las acortamos.
        description: p.description ? p.description.replace(/\s+/g, ' ').slice(0, 160) : undefined
      }))
    }
    schemaCache = { at: now, tables }
  }
  return schemaCache.tables[table] || null
}

const sampleCache = new Map<string, { at: number; cols: ColumnInfo[] | null }>()

/** Plan B: columnas a partir de una fila (tabla vacía → sin columnas conocidas). */
async function sampleColumns(table: string): Promise<ColumnInfo[] | null> {
  const hit = sampleCache.get(table)
  if (hit && Date.now() - hit.at < SCHEMA_TTL_MS) return hit.cols
  const { data, error } = await getAgentSupabase().from(table).select('*').limit(1)
  let cols: ColumnInfo[] | null
  if (error) {
    // Solo "tabla inexistente" se informa como tal; el resto (clave inválida, red) es error real.
    if (error.code === '42P01' || error.code === 'PGRST205') cols = null
    else throw new Error(`Supabase: ${error.message}`)
  } else if (!data?.length) cols = []
  else
    cols = Object.entries(data[0] as Record<string, unknown>).map(([name, v]) => ({
      name,
      type: v === null ? 'unknown' : Array.isArray(v) ? 'array' : typeof v
    }))
  sampleCache.set(table, { at: Date.now(), cols })
  return cols
}
