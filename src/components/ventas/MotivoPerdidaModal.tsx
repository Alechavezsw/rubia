import { useState } from 'react'
import { useValorConfig } from '../../features/configuracion/configSistema'
import './VentasCrm.css'

/** Motivos por defecto (se editan en Administración → Configuraciones → Ventas y CRM). */
export const MOTIVOS_PERDIDA = [
  'Precio',
  'Plazo de entrega',
  'Eligió otro proveedor',
  'No respondió',
  'Se cayó el proyecto',
  'Lo resolvió por su cuenta',
  'Otro'
] as const

type Props = {
  numero: string
  estado: 'rechazado' | 'cancelado'
  onConfirmar: (motivo: string) => void
  onCancelar: () => void
}

export default function MotivoPerdidaModal({ numero, estado, onConfirmar, onCancelar }: Props) {
  const [motivo, setMotivo] = useState<string>('')
  const [detalle, setDetalle] = useState('')
  const motivos = useValorConfig<string[]>('ventas.motivos_perdida', [...MOTIVOS_PERDIDA])
  const final = motivo === 'Otro' ? detalle.trim() || 'Otro' : motivo && detalle.trim() ? `${motivo}: ${detalle.trim()}` : motivo
  return (
    <div className="modal-overlay ficha360-overlay" onClick={onCancelar}>
      <div className="motivo-perdida" role="dialog" aria-modal="true" aria-label="Motivo de pérdida" onClick={(e) => e.stopPropagation()}>
        <h3>¿Por qué se {estado === 'rechazado' ? 'perdió' : 'canceló'} {numero}?</h3>
        <p>Con esto RubiaAI aprende por qué se caen los presupuestos y el tablero de rendimiento muestra los motivos.</p>
        <div className="motivo-perdida__opciones">
          {motivos.map((m) => (
            <button key={m} type="button" className={motivo === m ? 'is-on' : ''} onClick={() => setMotivo(m)}>
              {m}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={detalle}
          maxLength={200}
          placeholder={motivo === 'Eligió otro proveedor' ? '¿Cuál? ¿A qué precio?' : 'Detalle (opcional)'}
          onChange={(e) => setDetalle(e.target.value)}
        />
        <div className="motivo-perdida__botones">
          <button type="button" onClick={onCancelar}>
            Volver
          </button>
          <button type="button" className="is-primary" disabled={!motivo} onClick={() => onConfirmar(final)}>
            Guardar como {estado}
          </button>
        </div>
      </div>
    </div>
  )
}
