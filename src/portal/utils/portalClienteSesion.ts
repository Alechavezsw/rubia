import type { ClienteWebRecord } from '../../types/api'

/**
 * Sesión del Portal de Clientes en el navegador.
 * Guarda el cliente y el token firmado por /api/portal/login (separado de la sesión staff).
 */

export const PORTAL_CLIENTE_SESION_KEY = 'portal_cliente_sesion'
/** Clave vieja (solo el registro del cliente, sin token). Se borra al cargar. */
const LEGACY_CLIENTE_WEB_KEY = 'cliente_web'

export type PortalClienteSesion = {
  cliente: ClienteWebRecord
  token: string
}

/** Vencimiento (segundos epoch) leído del token; null si no se puede leer. */
export function vencimientoToken(token: string): number | null {
  const body = token.split('.')[1]
  if (!body) return null
  try {
    const json = atob(body.replace(/-/g, '+').replace(/_/g, '/'))
    const exp = (JSON.parse(json) as { exp?: unknown }).exp
    return typeof exp === 'number' ? exp : null
  } catch {
    return null
  }
}

function tokenVencido(token: string, nowSec = Math.floor(Date.now() / 1000)): boolean {
  const exp = vencimientoToken(token)
  return exp == null || exp <= nowSec
}

export function leerSesionPortalCliente(): PortalClienteSesion | null {
  if (typeof window === 'undefined') return null
  // La sesión vieja no tiene token: se descarta y el cliente vuelve a ingresar una vez.
  localStorage.removeItem(LEGACY_CLIENTE_WEB_KEY)

  const raw = localStorage.getItem(PORTAL_CLIENTE_SESION_KEY)
  if (!raw) return null
  try {
    const sesion = JSON.parse(raw) as Partial<PortalClienteSesion>
    if (!sesion.cliente || typeof sesion.cliente.id !== 'number') throw new Error('sesión inválida')
    const token = typeof sesion.token === 'string' && sesion.token ? sesion.token : null
    // Sin token (sesiones viejas) o vencido: hay que volver a ingresar.
    if (!token || tokenVencido(token)) throw new Error('sesión vencida')
    return { cliente: sesion.cliente, token }
  } catch {
    localStorage.removeItem(PORTAL_CLIENTE_SESION_KEY)
    return null
  }
}

export function guardarSesionPortalCliente(sesion: PortalClienteSesion): void {
  localStorage.removeItem(LEGACY_CLIENTE_WEB_KEY)
  localStorage.setItem(PORTAL_CLIENTE_SESION_KEY, JSON.stringify(sesion))
}

export function borrarSesionPortalCliente(): void {
  localStorage.removeItem(LEGACY_CLIENTE_WEB_KEY)
  localStorage.removeItem(PORTAL_CLIENTE_SESION_KEY)
}
