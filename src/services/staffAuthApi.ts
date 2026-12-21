import { plotLabFetch } from '../utils/plotLabApiOrigin'
import { clearPlotlabAuthStorage } from '../utils/plotlabSession'
import { supabase } from './supabaseClient'
import type { UsuarioRecord } from '../types/api'

type ApiResponse<T> = {
  success: boolean
  data?: T
  error?: string
}

const LEGACY_API_BASE_URL = import.meta.env.VITE_API_BASE_URL
const hasLegacyBackend = Boolean(LEGACY_API_BASE_URL)

type DatosLogin = { usuario: UsuarioRecord; token?: string; paseBase?: string | null; loginName?: string }

/** La contraseña la comprueba el servidor: el navegador no consulta usuarios en la base. */
async function loginServidor(usuario: string, password: string): Promise<ApiResponse<DatosLogin>> {
  try {
    const resp = await plotLabFetch('/api/auth/staff-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, password })
    })
    const json = (await resp.json().catch(() => ({}))) as Partial<DatosLogin> & { error?: string }
    if (!resp.ok || !json.usuario || !json.token)
      return { success: false, error: json.error || 'No se pudo iniciar sesión. Probá de nuevo en un rato.' }
    return {
      success: true,
      data: { usuario: json.usuario, token: json.token, paseBase: json.paseBase, loginName: usuario.trim() }
    }
  } catch {
    return { success: false, error: 'Sin conexión con el servidor. Revisá internet y probá de nuevo.' }
  }
}

async function legacyRequest<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  if (!LEGACY_API_BASE_URL) {
    return { success: false, error: 'Backend legacy no configurado' }
  }

  const token = localStorage.getItem('auth_token')

  try {
    const response = await fetch(`${LEGACY_API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers
      }
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => null)
      throw new Error(
        errorData?.error || errorData?.message || `HTTP ${response.status}: ${response.statusText}`
      )
    }

    return (await response.json()) as ApiResponse<T>
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error de conexión'
    }
  }
}

export async function staffLogin(usuario: string, password: string): Promise<ApiResponse<DatosLogin>> {
  if (supabase) return loginServidor(usuario, password)

  if (hasLegacyBackend) {
    return legacyRequest<{ usuario: UsuarioRecord }>('/auth/login.php', {
      method: 'POST',
      body: JSON.stringify({ usuario, password })
    })
  }

  const mockUsuario: UsuarioRecord = {
    id: 1,
    nombre: usuario || 'Dev',
    rol: 'administracion'
  }

  return { success: true, data: { usuario: mockUsuario, loginName: usuario.trim() } }
}

export async function staffLogout(): Promise<ApiResponse<void>> {
  clearPlotlabAuthStorage()

  if (supabase) {
    await supabase.rpc('logout_usuario')
    return { success: true }
  }

  if (hasLegacyBackend) {
    return legacyRequest<void>('/auth/logout.php', { method: 'POST' })
  }

  return { success: true }
}
