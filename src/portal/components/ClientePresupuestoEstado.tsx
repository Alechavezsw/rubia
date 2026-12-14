import type { CSSProperties } from 'react'
import type { EstadoPresupuestoCliente } from '../../types/api'
import { ESTADO_PRESUPUESTO, PASOS_PRESUPUESTO } from '../utils/estadosPortal'
import './ClientePresupuestoEstado.css'

/** Sello de color con el estado del presupuesto. */
export function PresupuestoSello({ estado }: { estado: EstadoPresupuestoCliente }) {
  const info = ESTADO_PRESUPUESTO[estado]
  return (
    <span className="cl-pre-sello" style={{ '--sello': info?.color } as CSSProperties}>
      {info?.texto ?? estado}
    </span>
  )
}

/** Recorrido del presupuesto. Los rechazados y cancelados no siguen, así que no lo muestran. */
export function PresupuestoPasos({ estado }: { estado: EstadoPresupuestoCliente }) {
  const paso = ESTADO_PRESUPUESTO[estado]?.paso
  if (paso == null) return null
  return (
    <ol className="cl-pre-pasos" aria-label={`Paso ${paso + 1} de ${PASOS_PRESUPUESTO.length}: ${PASOS_PRESUPUESTO[paso]}`}>
      {PASOS_PRESUPUESTO.map((nombre, i) => (
        <li key={nombre} className={i < paso ? 'hecho' : i === paso ? 'actual' : ''}>
          {nombre}
        </li>
      ))}
    </ol>
  )
}
