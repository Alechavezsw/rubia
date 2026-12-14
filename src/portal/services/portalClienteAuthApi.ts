import type { ClienteWebRecord } from '../../types/api'
import { plotLabFetch } from '../../utils/plotLabApiOrigin'

export type LoginPortalClienteResultado =
  | { success: true; cliente: ClienteWebRecord; token: string }
  | { success: false; error: string }

/**
 * Login del portal: valida en el servidor (/api/portal/login) y recibe el token del cliente.
 * Si el servidor no tiene configurado el secreto del portal responde 503 y no se puede entrar.
 */
export async function loginPortalCliente(
  usuario: string,
  password: string
): Promise<LoginPortalClienteResultado> {
  let resp: Response
  try {
    resp = await plotLabFetch('/api/portal/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, password })
    })
  } catch {
    return { success: false, error: 'Error de conexión. Intentá nuevamente.' }
  }

  if (resp.status === 503) {
    return { success: false, error: 'El portal no está disponible en este momento. Probá más tarde.' }
  }

  const json = (await resp.json().catch(() => ({}))) as {
    success?: boolean
    token?: string
    cliente?: ClienteWebRecord
    error?: string
  }
  if (!resp.ok || !json.success || !json.cliente || !json.token) {
    return { success: false, error: json.error || 'Usuario o contraseña incorrectos' }
  }
  return { success: true, cliente: json.cliente, token: json.token }
}
