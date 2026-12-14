import type { VercelRequest, VercelResponse } from '@vercel/node'
import { handleOptions, isPlotLabSameOrigin, isProduction, setCorsRestricted } from '../_lib/security'
import { rateLimitIp } from '../_lib/claude/usage'
import { isPortalClienteJwtConfigured, signPortalClienteJwt } from '../_lib/portalClienteJwt'
import { getPortalSupabaseAdmin, PORTAL_CLIENTE_CAMPOS } from '../_lib/portalClienteAuth'

/**
 * Login del Portal de Clientes. Valida usuario y contraseña en el servidor y entrega
 * un token firmado con el id del cliente. Responde { success, token, cliente }.
 */

const FALLOS_MAX = 8
const FALLOS_VENTANA_MS = 15 * 60_000
const fallosPorUsuario = new Map<string, number[]>()

function fallosRecientes(usuario: string): number[] {
  const ahora = Date.now()
  const arr = (fallosPorUsuario.get(usuario) || []).filter((t) => ahora - t < FALLOS_VENTANA_MS)
  fallosPorUsuario.set(usuario, arr)
  return arr
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsRestricted(req, res, 'POST, OPTIONS')
  if (handleOptions(req, res)) return

  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Método no permitido' })
    return
  }
  if (isProduction() && !isPlotLabSameOrigin(req)) {
    res.status(403).json({ success: false, error: 'Forbidden' })
    return
  }
  if (!rateLimitIp(req, res, 'portal-login', 10)) return

  if (!isPortalClienteJwtConfigured()) {
    res.status(503).json({ success: false, error: 'PLOT_LAB_PORTAL_CLIENTE_JWT_SECRET no configurado' })
    return
  }
  const db = getPortalSupabaseAdmin()
  if (!db) {
    res.status(503).json({ success: false, error: 'Supabase no configurado en el servidor' })
    return
  }

  let body: Record<string, unknown> = {}
  try {
    body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) || {}
  } catch {
    res.status(400).json({ success: false, error: 'Datos inválidos' })
    return
  }
  const usuario = String(body.usuario || '').trim()
  const password = String(body.password || '')
  if (!usuario || !password) {
    res.status(400).json({ success: false, error: 'Completá usuario y contraseña' })
    return
  }

  const claveUsuario = usuario.toLowerCase()
  if (fallosRecientes(claveUsuario).length >= FALLOS_MAX) {
    res.status(429).json({
      success: false,
      error: 'Demasiados intentos fallidos. Esperá unos minutos y probá de nuevo.'
    })
    return
  }

  const { data, error } = await db.rpc('autenticar_cliente', { p_usuario: usuario, p_password: password })
  const fila = (Array.isArray(data) ? data[0] : data) as { id?: number } | null

  // autenticar_cliente lanza "Usuario o contraseña incorrectos" si no coincide o no está activo.
  const credencialesMal = (error && /incorrect/i.test(error.message || '')) || (!error && !fila?.id)
  if (credencialesMal) {
    fallosRecientes(claveUsuario).push(Date.now())
    res.status(401).json({ success: false, error: 'Usuario o contraseña incorrectos' })
    return
  }
  if (error || !fila?.id) {
    console.error('portal-login autenticar_cliente:', error)
    res.status(500).json({ success: false, error: 'No se pudo iniciar sesión. Probá de nuevo.' })
    return
  }

  const { data: cliente, error: errCliente } = await db
    .from('clientes_publico')
    .select(PORTAL_CLIENTE_CAMPOS)
    .eq('id', fila.id)
    .eq('es_cliente_web', true)
    .maybeSingle()
  if (errCliente || !cliente) {
    console.error('portal-login clientes_publico:', errCliente)
    res.status(500).json({ success: false, error: 'No se pudo iniciar sesión. Probá de nuevo.' })
    return
  }

  fallosPorUsuario.delete(claveUsuario)
  res.status(200).json({ success: true, token: signPortalClienteJwt(fila.id), cliente })
}
