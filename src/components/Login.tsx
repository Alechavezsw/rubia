import { Eye, EyeOff } from 'lucide-react'
import { flushSync } from 'react-dom'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { staffLogin } from '../services/staffAuthApi'
import {
  isOperarioExternoRol,
  OPERARIO_EXTERNO_LOGIN
} from '../features/work-pool/workPoolOperarioExterno'
import { adminStaffHomeRoute } from '../utils/adminStaffHome'
import { clearPlotlabAuthStorage, persistStaffSession } from '../utils/plotlabSession'
import './Login.css'

type LoginProps = {
  onLogin: (usuario: any) => void
}

function safeNextPath(raw: string | null): string | null {
  if (!raw) return null
  let decoded = raw
  try {
    decoded = decodeURIComponent(raw)
  } catch {
    /* keep raw */
  }
  if (!decoded.startsWith('/') || decoded.startsWith('//')) return null
  if (decoded.startsWith('/login')) return null
  return decoded
}

const Login = ({ onLogin }: LoginProps) => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [claveVisible, setClaveVisible] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await staffLogin(usuario, password)
      
      if (response.success && response.data) {
        const usuarioData = response.data.usuario

        if (isOperarioExternoRol(usuarioData.rol)) {
          clearPlotlabAuthStorage()
          navigate(OPERARIO_EXTERNO_LOGIN, { replace: true })
          return
        }

        persistStaffSession(usuarioData, {
          token: response.data.token,
          paseBase: response.data.paseBase,
          loginName: response.data.loginName ?? usuario.trim()
        })
        flushSync(() => onLogin(usuarioData))
        const next = safeNextPath(searchParams.get('next'))
        if (next) {
          navigate(next, { replace: true })
          return
        }
        const adminHome = adminStaffHomeRoute(usuarioData.rol)
        navigate(adminHome ?? '/', { replace: true })
      } else {
        setError(response.error || 'Error al iniciar sesión')
      }
    } catch (err) {
      setError('No pudimos conectarnos. Revisá tu conexión y probá de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-container">
      <div className="login-marca" aria-hidden="true">
        <img src="/rubia-logo-blanco.png" alt="" />
      </div>
      <main className="login-card">
        <div className="login-header">
          <img src="/rubia-icono.png" alt="" className="login-logo" />
          <h1>Ingresá al sistema</h1>
          <p>Rubia Motors, gestión de la concesionaria</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="usuario">Usuario</label>
            <input
              id="usuario"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Contraseña</label>
            <div className="login-clave">
              <input
                id="password"
                type={claveVisible ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
              <button type="button" aria-label={claveVisible ? 'Ocultar la contraseña' : 'Mostrar la contraseña'} onClick={() => setClaveVisible(!claveVisible)}>
                {claveVisible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error && <div className="error-message" role="alert">{error}</div>}

          <button type="submit" className="login-button" disabled={loading}>
            {loading ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </main>
    </div>
  )
}

export default Login
