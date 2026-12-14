import { Suspense, useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { apiService } from '../../services/api'
import { PORTAL_BANDEJA_REFRESCAR } from '../../utils/portalBandejaEventos'
import './PortalClientesLayout.css'

const PESTANAS: Array<{ ruta: string; texto: string; activaCon?: string[] }> = [
  { ruta: '/clientes-web/bandeja', texto: 'Bandeja' },
  { ruta: '/clientes-web/pedidos', texto: 'Pedidos' },
  { ruta: '/clientes-web/presupuestos', texto: 'Presupuestos' },
  { ruta: '/clientes-web/gestion', texto: 'Clientes' },
  { ruta: '/clientes-web/articulos', texto: 'Catálogo', activaCon: ['/clientes-web/categorias'] },
  { ruta: '/clientes-web/dashboard', texto: 'Resumen' }
]

/**
 * Marco de la sección Portal de Clientes en Rubia Motors: título, pestañas y contador de la bandeja.
 */
export default function PortalClientesLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [pendientes, setPendientes] = useState<number | null>(null)

  const contar = useCallback(async () => {
    const res = await apiService.getBandejaPortalClientes()
    if (res.success) setPendientes(res.data?.length ?? 0)
  }, [])

  useEffect(() => {
    void contar()
  }, [contar, pathname])

  useEffect(() => {
    const id = window.setInterval(() => void contar(), 60_000)
    const alRefrescar = () => void contar()
    window.addEventListener(PORTAL_BANDEJA_REFRESCAR, alRefrescar)
    return () => {
      window.clearInterval(id)
      window.removeEventListener(PORTAL_BANDEJA_REFRESCAR, alRefrescar)
    }
  }, [contar])

  return (
    <div className="pcl-marco">
      <header className="pcl-barra">
        <div className="pcl-barra__fila">
          <button type="button" className="pcl-volver" onClick={() => navigate('/')}>
            ← Rubia Motors
          </button>
          <div className="pcl-titulo">
            <span className="pcl-titulo__icono" aria-hidden>🌐</span>
            <div>
              <h1>Portal de Clientes</h1>
              <p>Lo que los clientes hacen en el portal llega acá. Lo que respondas les llega como aviso.</p>
            </div>
          </div>
          <a className="pcl-ver-portal" href="/cliente/login" target="_blank" rel="noreferrer">
            Abrir el portal ↗
          </a>
        </div>
        <nav className="pcl-pestanas" aria-label="Secciones del Portal de Clientes">
          {PESTANAS.map((p) => {
            const activa = pathname.startsWith(p.ruta) || (p.activaCon ?? []).some((r) => pathname.startsWith(r))
            return (
              <NavLink
                key={p.ruta}
                to={p.ruta}
                className={`pcl-pestana${activa ? ' pcl-pestana--activa' : ''}`}
              >
                {p.texto}
                {p.ruta === '/clientes-web/bandeja' && pendientes !== null && pendientes > 0 && (
                  <span className="pcl-contador" aria-label={`${pendientes} pendientes`}>
                    {pendientes > 99 ? '99+' : pendientes}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>
      </header>
      <Suspense fallback={<div className="pcl-cargando">Cargando…</div>}>
        <Outlet />
      </Suspense>
    </div>
  )
}
