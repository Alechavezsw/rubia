import { lazy, Suspense, useState, type ReactNode } from 'react'
import { useSesion } from '../almacen'
import { puedeEscribir } from '../permisos'
import './boton.css'

// El 3D pesa: se baja recién al tocar el botón.
const IngresoAuto = lazy(() => import('./IngresoAuto'))

export default function BotonAgregarAuto({ className, children }: { className: string; children: ReactNode }) {
  const sesion = useSesion()
  const [abierto, setAbierto] = useState(false)
  if (!puedeEscribir('vehiculos', sesion)) return null
  return (
    <>
      <button type="button" className={className} onClick={() => setAbierto(true)}>{children}</button>
      {abierto && <Suspense fallback={<p className="ing-espera" role="status">Preparando el auto…</p>}><IngresoAuto onCerrar={() => setAbierto(false)} /></Suspense>}
    </>
  )
}
