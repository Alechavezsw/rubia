import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import type { UsuarioRecord, UserRole } from '../types/api'
import { AREAS, DEPARTAMENTOS, ETIQUETA_AREA, type AreaId } from '../features/concesionaria/areas'
import apiService from '../services/api'
import { guardarAreasUsuario, leerAreasUsuarios } from '../services/areasUsuariosApi'
import { useAuth } from '../hooks/useAuth'
import { nombreVisibleDesdeRecord } from '../utils/usuarioDisplayName'
import './UsuariosPage.css'

const UsuariosPage = () => {
  const { isAdmin, loading, usuario: sesionUsuario } = useAuth()
  const navigate = useNavigate()
  const [usuarios, setUsuarios] = useState<UsuarioRecord[]>([])
  const [loadingUsuarios, setLoadingUsuarios] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const roleOptions: Array<{ value: UserRole; label: string; color: string }> = [
    { value: 'administracion', label: 'Administración', color: '#4a62b8' },
    { value: 'gerencia', label: 'Gerencia', color: '#0ea5e9' },
    { value: 'diseno', label: 'Peritaje', color: '#f97316' },
    { value: 'imprenta', label: 'Taller', color: '#38bdf8' },
    { value: 'taller-grafico', label: 'Estética y Lavado', color: '#6366f1' },
    { value: 'instalaciones', label: 'Gestoría', color: '#a855f7' },
    { value: 'metalurgica', label: 'Fotos y Publicación', color: '#ec4899' },
    { value: 'caja', label: 'Caja', color: '#facc15' },
    { value: 'mostrador', label: 'Salón de ventas', color: '#10b981' },
    { value: 'compras', label: 'Compras', color: '#8b5cf6' },
    { value: 'asesor-tecnico', label: 'Tasador', color: '#06b6d4' },
    { value: 'presupuestos', label: 'Asesor comercial', color: '#f59e0b' },
    { value: 'recursos-humanos', label: 'Recursos Humanos', color: '#f472b6' }
  ]

  const [formData, setFormData] = useState({
    nombre: '',
    password: '',
    confirmPassword: '',
    rol: 'diseno' as UserRole
  })
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [updatingRolId, setUpdatingRolId] = useState<number | null>(null)
  const [areasPorUsuario, setAreasPorUsuario] = useState<Record<number, AreaId[]> | null>(null)
  const [errorAreas, setErrorAreas] = useState<string | null>(null)
  const [guardandoAreasId, setGuardandoAreasId] = useState<number | null>(null)

  useEffect(() => {
    if (!loading && !isAdmin) {
      navigate('/')
    }
  }, [isAdmin, loading, navigate])

  useEffect(() => {
    if (isAdmin) {
      loadUsuarios()
    }
  }, [isAdmin])

  const loadAreas = async () => {
    try {
      setAreasPorUsuario(await leerAreasUsuarios())
      setErrorAreas(null)
    } catch (err) {
      setErrorAreas((err as Error).message)
    }
  }

  const handleToggleArea = async (target: UsuarioRecord, area: AreaId) => {
    const antes = areasPorUsuario?.[target.id] ?? []
    const ahora = AREAS.filter((a) => (a === area ? !antes.includes(a) : antes.includes(a)))
    if (antes.length && !ahora.length && !window.confirm(`Sin áreas, ${nombreVisibleDesdeRecord(target)} va a ver todo lo que su rol permite. ¿Seguir?`)) return
    setError(null)
    setSuccess(null)
    setGuardandoAreasId(target.id)
    try {
      const areas = await guardarAreasUsuario(target.id, ahora)
      setAreasPorUsuario((x) => ({ ...x, [target.id]: areas }))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setGuardandoAreasId(null)
    }
  }

  const loadUsuarios = async () => {
    setLoadingUsuarios(true)
    setError(null)
    void loadAreas()
    try {
      const response = await apiService.getUsuarios()
      if (response.success && response.data) {
        setUsuarios(response.data)
      } else {
        setError('Error al cargar usuarios')
      }
    } catch (err) {
      console.error('Error cargando usuarios:', err)
      setError('Error al cargar usuarios')
    } finally {
      setLoadingUsuarios(false)
    }
  }

  const handleCreateUsuario = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    // Validaciones
    if (!formData.nombre.trim()) {
      setError('El nombre de usuario es requerido')
      return
    }

    if (formData.password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres')
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Las contraseñas no coinciden')
      return
    }

    if (!sesionUsuario?.id) {
      setError('Sesión inválida: recargá e intentá de nuevo')
      return
    }

    setCreating(true)
    try {
      const response = await apiService.createUsuario({
        nombre: formData.nombre.trim(),
        password: formData.password,
        rol: formData.rol,
        actorId: sesionUsuario.id
      })

      if (response.success) {
        setSuccess(`Usuario "${formData.nombre}" creado exitosamente`)
        setFormData({
          nombre: '',
          password: '',
          confirmPassword: '',
          rol: 'diseno'
        })
        setShowCreateForm(false)
        await loadUsuarios()
      } else {
        setError(response.error || 'Error al crear usuario')
      }
    } catch (err) {
      console.error('Error creando usuario:', err)
      setError('Error al crear usuario. Por favor intenta nuevamente.')
    } finally {
      setCreating(false)
    }
  }

  const handleChangeRol = async (target: UsuarioRecord, newRol: UserRole) => {
    if (newRol === target.rol) return
    if (!sesionUsuario?.id) {
      setError('Sesión inválida: recargá e intentá de nuevo')
      return
    }
    setError(null)
    setSuccess(null)
    setUpdatingRolId(target.id)
    try {
      const response = await apiService.updateUsuario(target.id, { rol: newRol }, sesionUsuario.id)
      if (response.success) {
        setSuccess(`Rol de "${nombreVisibleDesdeRecord(target)}" actualizado a ${roleOptions.find((r) => r.value === newRol)?.label ?? newRol}`)
        await loadUsuarios()
      } else {
        setError(response.error || 'Error al actualizar rol')
      }
    } catch (err) {
      console.error('Error actualizando rol:', err)
      setError('Error al actualizar rol. Intenta de nuevo.')
    } finally {
      setUpdatingRolId(null)
    }
  }

  if (loading) {
    return (
      <div className="usuarios-page">
        <div style={{ padding: '40px', textAlign: 'center' }}>
          <p>Cargando...</p>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="usuarios-page">
        <div style={{ padding: '40px', textAlign: 'center' }}>
          <h2>Acceso Denegado</h2>
          <p>No tienes permisos para acceder a esta sección.</p>
          <button onClick={() => navigate('/board')} className="back-button" style={{ marginTop: '20px' }}>
            ← Volver al Tablero
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="usuarios-page">
      <header className="usuarios-header">
        <div className="header-content">
          <img 
            src="/rubia-icono.png" 
            alt="Rubia Motors Logo" 
            className="usuarios-logo"
          />
          <div className="header-text">
            <h1>Gestión de Usuarios</h1>
            <p>Administra usuarios del sistema (Taller y Mostrador)</p>
          </div>
          <button className="back-button" onClick={() => navigate('/board')}>
            ← Volver al Tablero
          </button>
        </div>
      </header>

      <div className="usuarios-container">
        <div className="usuarios-actions">
          <button
            className="create-button"
            onClick={() => {
              setShowCreateForm(!showCreateForm)
              setError(null)
              setSuccess(null)
            }}
          >
            {showCreateForm ? '−' : '+'} Crear Nuevo Usuario
          </button>
        </div>

        {error && (
          <div className="message error-message">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="message success-message">
            <span>✅</span>
            <span>{success}</span>
          </div>
        )}

        {showCreateForm && (
          <div className="create-form-card">
            <h3>Crear Nuevo Usuario</h3>
            <form onSubmit={handleCreateUsuario}>
              <div className="form-group">
                <label htmlFor="nombre">Nombre de Usuario *</label>
                <input
                  id="nombre"
                  type="text"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  placeholder="Ej: juan_perez"
                  required
                  disabled={creating}
                />
              </div>

              <div className="form-group">
                <label htmlFor="rol">Rol *</label>
                <select
                  id="rol"
                  value={formData.rol}
                  onChange={(e) => setFormData({ ...formData, rol: e.target.value as UserRole })}
                  disabled={creating}
                >
                  {roleOptions.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
                <small className="form-hint">Solo administradores pueden acceder a esta página y crear usuarios de cualquier rol.</small>
              </div>

              <div className="form-group">
                <label htmlFor="password">Contraseña *</label>
                <input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Mínimo 6 caracteres"
                  required
                  minLength={6}
                  disabled={creating}
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirmPassword">Confirmar Contraseña *</label>
                <input
                  id="confirmPassword"
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  placeholder="Repite la contraseña"
                  required
                  disabled={creating}
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => {
                    setShowCreateForm(false)
                    setFormData({
                      nombre: '',
                      password: '',
                      confirmPassword: '',
                      rol: 'diseno'
                    })
                    setError(null)
                    setSuccess(null)
                  }}
                  disabled={creating}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="submit-button"
                  disabled={creating}
                >
                  {creating ? 'Creando...' : 'Crear Usuario'}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="usuarios-list">
          <h2>Usuarios del Sistema ({usuarios.length})</h2>
          <p className="usuarios-areas-ayuda">
            El rol define qué puede hacer cada persona; las áreas, qué parte de la empresa ve. Sin áreas asignadas ve todo lo que su rol permite.
            {errorAreas && <strong role="alert"> No se pueden asignar áreas: {errorAreas}</strong>}
          </p>
          
          {loadingUsuarios ? (
            <div className="loading-state">
              <p>Cargando usuarios...</p>
            </div>
          ) : usuarios.length === 0 ? (
            <div className="empty-state">
              <p>No hay usuarios registrados</p>
              <p className="empty-hint">Crea el primer usuario usando el botón de arriba</p>
            </div>
          ) : (
            <div className="usuarios-grid">
              {usuarios.map((usuario) => {
                const display = nombreVisibleDesdeRecord(usuario)
                return (
                <div key={usuario.id} className="usuario-card">
                  <div className="usuario-header">
                    <div className="usuario-avatar">
                      {display.charAt(0).toUpperCase()}
                    </div>
                    <div className="usuario-info">
                      <h3>{display}</h3>
                      <div className="usuario-rol-edit">
                        <select
                          className="usuario-rol-select"
                          value={usuario.rol}
                          onChange={(e) => handleChangeRol(usuario, e.target.value as UserRole)}
                          disabled={updatingRolId === usuario.id}
                          title="Cambiar rol"
                        >
                          {roleOptions.map((role) => (
                            <option key={role.value} value={role.value}>
                              {role.label}
                            </option>
                          ))}
                        </select>
                        {updatingRolId === usuario.id && (
                          <span className="usuario-rol-saving">Guardando...</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {usuario.rol === 'gerencia' || usuario.rol === 'administracion' ? (
                    <p className="usuario-areas-todo">Ve todos los departamentos.</p>
                  ) : areasPorUsuario && (
                    <details className="usuario-areas">
                      <summary>Áreas: {areasPorUsuario[usuario.id]?.map((a) => ETIQUETA_AREA[a]).join(', ') || 'sin límite'}</summary>
                      {DEPARTAMENTOS.map((d) => (
                        <fieldset key={d.id} disabled={guardandoAreasId !== null}>
                          <legend>{d.label}</legend>
                          {d.areas.map((a) => (
                            <label key={a.id}>
                              <input type="checkbox" checked={areasPorUsuario[usuario.id]?.includes(a.id) ?? false} onChange={() => void handleToggleArea(usuario, a.id)} />
                              {a.label}
                            </label>
                          ))}
                        </fieldset>
                      ))}
                    </details>
                  )}
                  <div className="usuario-id">
                    <span className="id-label">ID:</span>
                    <span className="id-value">{usuario.id}</span>
                  </div>
                </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default UsuariosPage

