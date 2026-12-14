import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import apiService from '../services/api'
import type { SolicitudPermiso } from '../types/api'
import { formatArgentinaDate } from '../utils/dateUtils'
import './SolicitudPermisoModal.css'

interface SolicitudPermisoModalProps {
  onClose: () => void
  onSolicitudCreada?: () => void
  solicitudEditar?: SolicitudPermiso | null
}

const SolicitudPermisoModal = ({ onClose, onSolicitudCreada, solicitudEditar }: SolicitudPermisoModalProps) => {
  const { usuario } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedSolicitud, setSavedSolicitud] = useState<SolicitudPermiso | null>(null)
  const [historial, setHistorial] = useState<SolicitudPermiso[]>([])
  const [historialLoading, setHistorialLoading] = useState(false)
  const [historialError, setHistorialError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    tipo_solicitud: 'permiso' as 'turno' | 'ausencia' | 'vacaciones' | 'ropa' | 'permiso' | 'otro',
    titulo: '',
    descripcion: '',
    fecha_solicitud: new Date().toISOString().split('T')[0],
    fecha_inicio: '',
    fecha_fin: '',
    dias_solicitados: null as number | null,
    observaciones: '',
    archivo_adjunto_url: ''
  })

  useEffect(() => {
    if (solicitudEditar) {
      setSavedSolicitud(solicitudEditar)
      setFormData({
        tipo_solicitud: solicitudEditar.tipo_solicitud,
        titulo: solicitudEditar.titulo,
        descripcion: solicitudEditar.descripcion || '',
        fecha_solicitud: solicitudEditar.fecha_solicitud,
        fecha_inicio: solicitudEditar.fecha_inicio || '',
        fecha_fin: solicitudEditar.fecha_fin || '',
        dias_solicitados: solicitudEditar.dias_solicitados,
        observaciones: solicitudEditar.observaciones || '',
        archivo_adjunto_url: solicitudEditar.archivo_adjunto_url || ''
      })
    }
  }, [solicitudEditar])

  const resetNuevaSolicitud = () => {
    setSavedSolicitud(null)
    setError(null)
    setFormData({
      tipo_solicitud: 'permiso',
      titulo: '',
      descripcion: '',
      fecha_solicitud: new Date().toISOString().split('T')[0],
      fecha_inicio: '',
      fecha_fin: '',
      dias_solicitados: null,
      observaciones: '',
      archivo_adjunto_url: ''
    })
  }

  const estadoLabel = (s: SolicitudPermiso['estado']) => {
    switch (s) {
      case 'pendiente':
        return 'Pendiente'
      case 'aprobado':
        return 'Aprobada'
      case 'rechazado':
        return 'Rechazada'
      case 'cancelado':
        return 'Cancelada'
      default:
        return s
    }
  }

  const loadHistorial = async () => {
    if (!usuario?.id) return
    setHistorialLoading(true)
    setHistorialError(null)
    try {
      const r = await apiService.obtenerSolicitudesPermisos(usuario.id, null, null, null, null)
      if (r.success && r.data) {
        const ordered = [...r.data].sort((a, b) => {
          const da = new Date(a.fecha_solicitud).getTime()
          const db = new Date(b.fecha_solicitud).getTime()
          return db - da
        })
        setHistorial(ordered.slice(0, 50))
      } else {
        setHistorial([])
        setHistorialError(r.error || 'No se pudo cargar el historial')
      }
    } catch (e: any) {
      setHistorial([])
      setHistorialError(e?.message || 'No se pudo cargar el historial')
    } finally {
      setHistorialLoading(false)
    }
  }

  useEffect(() => {
    if (usuario?.id) void loadHistorial()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!usuario?.id) return

    setLoading(true)
    setError(null)

    try {
      const response = await apiService.crearSolicitudPermiso(
        usuario.id,
        formData.tipo_solicitud,
        formData.titulo,
        formData.descripcion || null,
        formData.fecha_solicitud || null,
        formData.fecha_inicio || null,
        formData.fecha_fin || null,
        formData.dias_solicitados,
        formData.observaciones || null,
        formData.archivo_adjunto_url || null
      )

      if (response.success && response.data) {
        setSavedSolicitud(response.data)
        onSolicitudCreada?.()
        void loadHistorial()
      } else {
        setError(response.error || 'Error al crear solicitud')
      }
    } catch (err: any) {
      setError(err.message || 'Error al crear solicitud')
    } finally {
      setLoading(false)
    }
  }

  const calcularDias = () => {
    if (formData.fecha_inicio && formData.fecha_fin) {
      const inicio = new Date(formData.fecha_inicio)
      const fin = new Date(formData.fecha_fin)
      const diffTime = Math.abs(fin.getTime() - inicio.getTime())
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
      setFormData({ ...formData, dias_solicitados: diffDays })
    }
  }

  useEffect(() => {
    if (formData.fecha_inicio && formData.fecha_fin) {
      calcularDias()
    }
  }, [formData.fecha_inicio, formData.fecha_fin])

  return (
    <div
      className="solicitud-modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onTouchStart={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="solicitud-modal" onClick={(e) => e.stopPropagation()}>
        <div className="solicitud-modal-header">
          <h2>📋 {savedSolicitud ? 'Solicitud' : 'Nueva Solicitud'}</h2>
          <button className="solicitud-modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="solicitud-form">
          {error && (
            <div className="solicitud-error">
              {error}
            </div>
          )}

          {savedSolicitud && (
            <div className="solicitud-status">
              <div className="solicitud-status-row">
                <div className="solicitud-status-label">Estado</div>
                <span className={`solicitud-status-badge estado-${savedSolicitud.estado}`}>
                  {estadoLabel(savedSolicitud.estado)}
                </span>
              </div>
              {savedSolicitud.estado === 'aprobado' && (
                <div className="solicitud-status-details">
                  <div>
                    <strong>Aprobó:</strong> {savedSolicitud.aprobado_por_nombre || 'RRHH'}
                  </div>
                  {savedSolicitud.fecha_aprobacion && (
                    <div>
                      <strong>Fecha:</strong>{' '}
                      {new Date(savedSolicitud.fecha_aprobacion).toLocaleString('es-AR')}
                    </div>
                  )}
                  {savedSolicitud.observaciones && (
                    <div>
                      <strong>Observaciones:</strong> {savedSolicitud.observaciones}
                    </div>
                  )}
                </div>
              )}
              {savedSolicitud.estado === 'rechazado' && (
                <div className="solicitud-status-details">
                  <div>
                    <strong>Rechazó:</strong> {savedSolicitud.aprobado_por_nombre || 'RRHH'}
                  </div>
                  {savedSolicitud.fecha_aprobacion && (
                    <div>
                      <strong>Fecha:</strong>{' '}
                      {new Date(savedSolicitud.fecha_aprobacion).toLocaleString('es-AR')}
                    </div>
                  )}
                  {savedSolicitud.motivo_rechazo && (
                    <div>
                      <strong>Motivo:</strong> {savedSolicitud.motivo_rechazo}
                    </div>
                  )}
                  {savedSolicitud.observaciones && (
                    <div>
                      <strong>Observaciones:</strong> {savedSolicitud.observaciones}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="form-group">
            <label>Tipo de Solicitud *</label>
            <select
              value={formData.tipo_solicitud}
              onChange={(e) => setFormData({ ...formData, tipo_solicitud: e.target.value as any })}
              required
              disabled={!!savedSolicitud}
            >
              <option value="turno">🕐 Turno</option>
              <option value="ausencia">❌ Ausencia</option>
              <option value="vacaciones">🏖️ Vacaciones</option>
              <option value="ropa">👕 Ropa de Trabajo</option>
              <option value="permiso">✅ Permiso</option>
              <option value="otro">📝 Otro</option>
            </select>
          </div>

          <div className="form-group">
            <label>Título *</label>
            <input
              type="text"
              value={formData.titulo}
              onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
              placeholder="Ej: Solicitud de vacaciones enero"
              required
              disabled={!!savedSolicitud}
            />
          </div>

          <div className="form-group">
            <label>Descripción</label>
            <textarea
              value={formData.descripcion}
              onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
              placeholder="Detalles adicionales de la solicitud..."
              rows={4}
              disabled={!!savedSolicitud}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Fecha de Inicio</label>
              <input
                type="date"
                value={formData.fecha_inicio}
                onChange={(e) => setFormData({ ...formData, fecha_inicio: e.target.value })}
                disabled={!!savedSolicitud}
              />
            </div>

            <div className="form-group">
              <label>Fecha de Fin</label>
              <input
                type="date"
                value={formData.fecha_fin}
                onChange={(e) => setFormData({ ...formData, fecha_fin: e.target.value })}
                disabled={!!savedSolicitud}
              />
            </div>
          </div>

          {formData.dias_solicitados && (
            <div className="form-group">
              <label>Días Solicitados</label>
              <input
                type="number"
                value={formData.dias_solicitados}
                readOnly
                className="readonly-input"
              />
            </div>
          )}

          <div className="form-group">
            <label>Observaciones</label>
            <textarea
              value={formData.observaciones}
              onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
              placeholder="Información adicional..."
              rows={3}
              disabled={!!savedSolicitud}
            />
          </div>

          <div className="form-actions">
            {savedSolicitud ? (
              <>
                <button type="button" className="btn-secondary" onClick={resetNuevaSolicitud} disabled={loading}>
                  Nueva solicitud
                </button>
                <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
                  Cerrar
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? 'Enviando...' : 'Enviar Solicitud'}
                </button>
              </>
            )}
          </div>

          <div className="solicitud-historial">
            <div className="solicitud-historial-head">
              <h3>📚 Historial de solicitudes</h3>
              <button type="button" className="solicitud-historial-refresh" onClick={loadHistorial} disabled={historialLoading}>
                {historialLoading ? 'Actualizando…' : 'Actualizar'}
              </button>
            </div>

            {historialError && <div className="solicitud-historial-error">⚠️ {historialError}</div>}

            {historialLoading ? (
              <div className="solicitud-historial-loading">Cargando…</div>
            ) : historial.length === 0 ? (
              <div className="solicitud-historial-empty">Aún no hay solicitudes.</div>
            ) : (
              <div className="solicitud-historial-table-wrap">
                <table className="solicitud-historial-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Tipo</th>
                      <th>Título</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historial.map((s) => (
                      <tr
                        key={s.id}
                        className={savedSolicitud?.id === s.id ? 'is-active' : undefined}
                        onClick={() => {
                          setSavedSolicitud(s)
                          setError(null)
                          setFormData({
                            tipo_solicitud: s.tipo_solicitud,
                            titulo: s.titulo,
                            descripcion: s.descripcion || '',
                            fecha_solicitud: s.fecha_solicitud,
                            fecha_inicio: s.fecha_inicio || '',
                            fecha_fin: s.fecha_fin || '',
                            dias_solicitados: s.dias_solicitados,
                            observaciones: s.observaciones || '',
                            archivo_adjunto_url: s.archivo_adjunto_url || ''
                          })
                        }}
                      >
                        <td>{formatArgentinaDate(s.fecha_solicitud)}</td>
                        <td>{s.tipo_solicitud}</td>
                        <td className="cell-clip" title={s.titulo}>
                          {s.titulo}
                        </td>
                        <td>
                          <span className={`solicitud-historial-badge estado-${s.estado}`}>{estadoLabel(s.estado)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

export default SolicitudPermisoModal

