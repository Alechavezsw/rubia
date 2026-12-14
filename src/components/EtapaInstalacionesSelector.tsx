import { useState } from 'react'
import apiService from '../services/api'
import { useAuth } from '../hooks/useAuth'
import './EtapaInstalacionesSelector.css'

const ETAPAS_INSTALACIONES = [
  'Falta documentación',
  'Turno en el Registro',
  'Firmas completas',
  'Observados por el Registro',
  'Rehacer presentación',
  'Finalizado'
] as const

const ETAPAS_ICONOS: Record<string, string> = {
  'Falta documentación': '⚠️',
  'Turno en el Registro': '📅',
  'Firmas completas': '✅',
  'Observados por el Registro': '⏸️',
  'Rehacer presentación': '🔄',
  Finalizado: '🏁'
}

const ETAPAS_COLORES: Record<string, string> = {
  'Falta documentación': '#ef4444',
  'Turno en el Registro': '#3b82f6',
  'Firmas completas': '#10b981',
  'Observados por el Registro': '#f59e0b',
  'Rehacer presentación': '#ec4899',
  Finalizado: '#6366f1'
}

type EtapaInstalaciones = typeof ETAPAS_INSTALACIONES[number]

interface EtapaInstalacionesSelectorProps {
  ordenId: number
  etapaActual?: string | null
  onEtapaChange?: () => void
}

const EtapaInstalacionesSelector = ({ 
  ordenId, 
  etapaActual,
  onEtapaChange 
}: EtapaInstalacionesSelectorProps) => {
  const [cambiando, setCambiando] = useState(false)
  const { usuario } = useAuth()

  const handleCambiarEtapa = async (nuevaEtapa: EtapaInstalaciones) => {
    if (nuevaEtapa === etapaActual) return

    setCambiando(true)
    try {
      // Usar función RPC que acepta el nombre del usuario
      const response = await apiService.actualizarEtapaInstalaciones(
        ordenId, 
        nuevaEtapa,
        usuario?.nombre || 'Sistema'
      )

      if (response.success && response.data) {
        // Actualizar solo la tarea específica preservando su status actual
        window.dispatchEvent(new CustomEvent('update-task-etapa', {
          detail: {
            ordenId,
            etapa: nuevaEtapa,
            fechaInicio: response.data.etapa_instalaciones_fecha_inicio,
            tipo: 'instalaciones'
          }
        }))
        
        if (onEtapaChange) {
          onEtapaChange()
        }
      } else {
        alert(`Error al cambiar etapa: ${response.error}`)
      }
    } catch (error) {
      console.error('Error cambiando etapa:', error)
      alert('Error al cambiar la etapa')
    } finally {
      setCambiando(false)
    }
  }

  return (
    <div className="etapa-instalaciones-selector">
      <label className="etapa-label">Etapa en Gestoría:</label>
      <div className="etapas-grid">
        {ETAPAS_INSTALACIONES.map((etapa) => {
          const isActive = etapa === etapaActual
          const color = ETAPAS_COLORES[etapa] || '#6b7280'
          const icon = ETAPAS_ICONOS[etapa] || '📍'
          return (
            <button
              key={etapa}
              type="button"
              className={`etapa-button ${isActive ? 'active' : ''}`}
              data-etapa={etapa}
              onClick={() => handleCambiarEtapa(etapa)}
              disabled={cambiando}
              title={isActive ? 'Etapa actual' : `Cambiar a: ${etapa}`}
              style={isActive ? {
                borderLeftColor: color,
                borderLeftWidth: '3px'
              } : {
                borderLeftColor: color,
                borderLeftWidth: '2px',
                opacity: 0.7
              }}
            >
              <span className="etapa-icon">{icon}</span>
              <span className="etapa-text">{etapa}</span>
              {isActive && <span className="etapa-check">✓</span>}
            </button>
          )
        })}
      </div>
      {cambiando && (
        <div className="etapa-loading">
          <span>Cambiando etapa...</span>
        </div>
      )}
    </div>
  )
}

export default EtapaInstalacionesSelector

