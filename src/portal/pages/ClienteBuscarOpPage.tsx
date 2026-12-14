import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useClienteAuth } from '../hooks/useClienteAuth'
import { portalPublicApi } from '../services/portalPublicApi'
import portalApi from '../services/portalApi'
import { esEstadoListoParaRetiro } from '../utils/clientePortalOps'
import { emojiRating } from '../../data/satisfaccionRatings'
import ClientePageHeader from '../components/ClientePageHeader'
import ClientePageLayout from '../components/ClientePageLayout'
import ClientePageLoading from '../components/ClientePageLoading'
import './ClienteBuscarOpPage.css'

export default function ClienteBuscarOpPage() {
  const { numeroOp } = useParams<{ numeroOp: string }>()
  const { cliente, loading: authLoading } = useClienteAuth()
  const navigate = useNavigate()
  const [searchValue, setSearchValue] = useState(numeroOp || '')
  const [loading, setLoading] = useState(false)
  const [op, setOp] = useState<any>(null)
  const [error, setError] = useState('')
  const [satisfaccionOp, setSatisfaccionOp] = useState<{ rating: number; comentario: string | null } | null>(
    null
  )

  useEffect(() => {
    if (authLoading) return
    if (!cliente) {
      navigate('/cliente/login')
      return
    }
    if (numeroOp) {
      buscarOp(numeroOp)
    }
  }, [numeroOp, cliente, authLoading, navigate])

  const buscarOp = async (numero: string) => {
    if (!cliente || !numero.trim()) return

    setLoading(true)
    setError('')
    setOp(null)
    setSatisfaccionOp(null)

    try {
      const raw = numero.trim()
      const digits = raw.replace(/\D/g, '')

      // Intentar primero con número de OP normalizado (OP-000123)
      let intentoNumero = raw
      if (digits) {
        intentoNumero = `OP-${digits.padStart(6, '0')}`
      }

      let response = await portalApi.obtenerOpPorNumeroCliente(intentoNumero, cliente.id)

      // Si falla, probar con el valor tal cual lo escribió el cliente
      if (!response.success && raw !== intentoNumero) {
        response = await portalApi.obtenerOpPorNumeroCliente(raw, cliente.id)
      }

      // Como último recurso, si lo que escribió son solo dígitos, probar por ID interno
      if (!response.success && digits && /^\d+$/.test(digits)) {
        response = await portalApi.obtenerOpPorIdCliente(parseInt(digits, 10), cliente.id)
      }
      if (response.success && response.data) {
        setOp(response.data)
        const opNum = String(response.data.numero_op || intentoNumero || raw).trim()
        if (opNum) {
          const satRes = await portalPublicApi.getSatisfaccionEntregaPorOps([opNum])
          if (satRes.success && satRes.data?.[opNum]) setSatisfaccionOp(satRes.data[opNum])
        }
      } else {
        setError(response.error || 'OP no encontrada')
      }
    } catch (err) {
      setError('Error al buscar OP')
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => {
    if (searchValue.trim()) {
      buscarOp(searchValue.trim())
    }
  }

  const getEstadoColor = (estado: string) => {
    const colors: Record<string, string> = {
      pendiente: '#f59e0b',
      en_proceso: '#3b82f6',
      completado: '#10b981',
      cancelado: '#ef4444'
    }
    return colors[estado] || '#6b7280'
  }

  const getEstadoLabel = (estado: string) => {
    const labels: Record<string, string> = {
      pendiente: 'Pendiente',
      en_proceso: 'En Proceso',
      completado: 'Completado',
      cancelado: 'Cancelado'
    }
    return labels[estado] || estado
  }

  if (authLoading && !numeroOp) {
    return <ClientePageLoading />
  }

  return (
    <ClientePageLayout className="cliente-buscar-op-page">
      <ClientePageHeader
        eyebrow="Seguimiento"
        title="Buscar OP"
        subtitle="Consultá el estado de tu orden de trabajo por número"
      />

        <div className="cliente-card cliente-search-section">
          <h3 className="cliente-search-title">Número de OP</h3>
          <div className="search-input-group">
            <input
              type="text"
              className="cliente-input search-input"
              placeholder="Ingresa el número de OP (ej: OP-12345)"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            />
            <button type="button" className="cliente-btn-primary btn-search" onClick={handleSearch} disabled={loading}>
              {loading ? 'Buscando…' : 'Buscar'}
            </button>
          </div>
        </div>

        {error && <div className="cliente-page-alert cliente-page-alert--error">{error}</div>}

        {op && (
          <div className="cliente-page-card op-detail-card">
            <div className="op-detail-header">
              <div>
                <h2>{op.numero_op}</h2>
                <p className="op-titulo">{op.titulo}</p>
              </div>
              <div
                className="cliente-page-badge op-estado-badge"
                style={{ backgroundColor: getEstadoColor(op.estado) }}
              >
                {getEstadoLabel(op.estado)}
              </div>
            </div>

            <div className="op-detail-body">
              <div className="op-info-grid">
                <div className="op-info-item">
                  <span className="op-info-label">Sector:</span>
                  <span className="op-info-value">{op.sector_asignado || 'Sin asignar'}</span>
                </div>
                <div className="op-info-item">
                  <span className="op-info-label">Fecha creación:</span>
                  <span className="op-info-value">
                    {new Date(op.fecha_creacion).toLocaleDateString('es-AR')}
                  </span>
                </div>
                {op.fecha_limite && (
                  <div className="op-info-item">
                    <span className="op-info-label">Fecha límite:</span>
                    <span className="op-info-value">
                      {new Date(op.fecha_limite).toLocaleDateString('es-AR')}
                    </span>
                  </div>
                )}
                {op.origen_pedido_web && (
                  <div className="op-info-item">
                    <span className="op-info-label">Origen:</span>
                    <span className="op-info-value badge badge-delivery">Pedido Web</span>
                  </div>
                )}
              </div>

              {op.id_pedido_cliente && (
                <div className="op-pedido-link">
                  <button
                    type="button"
                    className="cliente-btn-primary"
                    onClick={() => navigate(`/cliente/pedido/${op.id_pedido_cliente}`)}
                  >
                    Ver Pedido Original
                  </button>
                </div>
              )}

              {(esEstadoListoParaRetiro(op.estado) || esEstadoListoParaRetiro(op.sector_asignado)) && (
                <div className="op-entrega-cta">
                  <h3>Retiro en mostrador</h3>
                  {satisfaccionOp ? (
                    <p className="op-entrega-sat">
                      {emojiRating(satisfaccionOp.rating)} Ya dejaste tu calificación ({satisfaccionOp.rating}/5)
                    </p>
                  ) : (
                    <p>Firmá y contanos cómo estuvo el trabajo al retirarlo.</p>
                  )}
                  <div className="op-entrega-actions">
                    <a
                      href={`/firma-cliente/${encodeURIComponent(op.numero_op || searchValue)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cliente-btn-primary"
                    >
                      Firmar y calificar
                    </a>
                    <button
                      type="button"
                      className="cliente-btn-outline"
                      onClick={() => navigate('/cliente/reclamos')}
                    >
                      Hacer un reclamo
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
    </ClientePageLayout>
  )
}

