import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getBearerToken, getSupabaseServerKey, getSupabaseServerUrl } from './security'
import { verifyPortalClienteJwt } from './portalClienteJwt'

export type PortalClienteSesion = { idCliente: number }

/** Campos del cliente que ve el portal (mismos que ClienteWebRecord del front). */
export const PORTAL_CLIENTE_CAMPOS =
  'id, usuario, nombre, apellido, empresa, telefono, email, dni_cuit, direccion, activo, created_at, updated_at'

let admin: SupabaseClient | null = null

/** Cliente Supabase del servidor (service role). null si falta configuración. */
export function getPortalSupabaseAdmin(): SupabaseClient | null {
  if (admin) return admin
  const url = getSupabaseServerUrl()
  const key = getSupabaseServerKey()
  if (!url || !key) return null
  admin = createClient(url, key, { auth: { persistSession: false } })
  return admin
}

/** Caché corto de "sigue habilitado", para no consultar la base en cada llamada. */
const HABILITADO_TTL_MS = 60_000
const habilitadoCache = new Map<number, { ok: boolean; hasta: number }>()

async function clienteSigueHabilitado(idCliente: number): Promise<boolean | null> {
  const cache = habilitadoCache.get(idCliente)
  if (cache && cache.hasta > Date.now()) return cache.ok

  const db = getPortalSupabaseAdmin()
  if (!db) return null
  const { data, error } = await db
    .from('clientes_publico')
    .select('id')
    .eq('id', idCliente)
    .eq('es_cliente_web', true)
    .eq('activo', true)
    .maybeSingle()
  if (error) {
    console.error('portal: chequeo cliente habilitado', error)
    return null
  }
  const ok = Boolean(data)
  habilitadoCache.set(idCliente, { ok, hasta: Date.now() + HABILITADO_TTL_MS })
  return ok
}

/**
 * Exige sesión del Portal de Clientes (Bearer). Devuelve { idCliente } o responde 401/503 y null.
 * El id sale del token firmado: nunca de lo que mande el navegador.
 * Si al cliente le sacaron el acceso (o lo desactivaron), corta en menos de un minuto.
 */
export async function requirePortalClienteSession(
  req: VercelRequest,
  res: VercelResponse
): Promise<PortalClienteSesion | null> {
  const payload = verifyPortalClienteJwt(getBearerToken(req))
  if (!payload) {
    res.status(401).json({ success: false, error: 'Sesión vencida. Volvé a ingresar.' })
    return null
  }
  const habilitado = await clienteSigueHabilitado(payload.sub)
  if (habilitado === null) {
    res.status(503).json({ success: false, error: 'No se pudo validar la sesión. Probá de nuevo.' })
    return null
  }
  if (!habilitado) {
    res.status(401).json({ success: false, error: 'Tu acceso al portal no está activo.' })
    return null
  }
  return { idCliente: payload.sub }
}
