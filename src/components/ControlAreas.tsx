import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ETIQUETA_AREA } from '../features/concesionaria/areas'
import { useAuth } from '../hooks/useAuth'
import { inicioPorArea, rutaPermitida } from '../utils/accesoAreas'
import './ControlAreas.css'

/** Corta las pantallas de otras áreas. Los datos de la concesionaria y el taller además los controla el servidor. */
export default function ControlAreas({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  const { pathname } = useLocation()
  const inicio = usuario && inicioPorArea(usuario)
  if (!usuario || !inicio) return <>{children}</>
  if (pathname === '/') return <Navigate to={inicio} replace />
  if (rutaPermitida(usuario, pathname)) return <>{children}</>
  return (
    <main className="sin-area">
      <h1>Esta pantalla es de otra área</h1>
      <p>Tenés asignado: {usuario.areas!.map((a) => ETIQUETA_AREA[a]).join(', ')}. Si necesitás entrar, pedíselo a gerencia o administración.</p>
      <Link to={inicio}>Ir a mi inicio</Link>
    </main>
  )
}
