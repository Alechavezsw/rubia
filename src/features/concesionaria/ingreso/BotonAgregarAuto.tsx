import { lazy, Suspense, useState, type ReactNode } from 'react'
import type { AreaOrden } from '../areas'
import { useSesion } from '../almacen'
import { puedeEscribir } from '../permisos'
import './boton.css'

// El 3D pesa: se baja recién al tocar el botón.
const IngresoAuto = lazy(() => import('./IngresoAuto'))

/** Abre el auto en 3D. Con `recibir` es la recepción del taller: abre órdenes en vez de sumar el auto al stock. */
export default function BotonAgregarAuto({ className, children, recibir }: { className: string; children: ReactNode; recibir?: AreaOrden }) {
  const sesion = useSesion()
  const [abierto, setAbierto] = useState(false)
  if (!puedeEscribir(recibir ? 'ordenes' : 'vehiculos', sesion)) return null
  return (
    <>
      <button type="button" className={className} onClick={() => setAbierto(true)}>{children}</button>
      {abierto && <Suspense fallback={<p className="ing-espera" role="status">Preparando el auto…</p>}><IngresoAuto recibir={recibir} onCerrar={() => setAbierto(false)} /></Suspense>}
    </>
  )
}
