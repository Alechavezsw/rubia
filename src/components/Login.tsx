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
      setError('Error de conexión. Verifica que el backend esté funcionando.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <img
            src="/rubia-icono.png"
            alt="Rubia Motors Logo"
            className="login-logo"
          />
          <h1>Rubia Motors</h1>
          <p>Inicia sesión para continuar</p>
        </div>
        
        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="usuario">Usuario</label>
            <input
              id="usuario"
              type="text"
              placeholder="Ingresa tu usuario"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              placeholder="Ingresa tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          
          {error && (
            <div className="error-message">
              <span>⚠️</span> {error}
            </div>
          )}
          
          <button 
            type="submit" 
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default Login

