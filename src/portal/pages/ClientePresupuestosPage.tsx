import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { useClienteAuth } from '../hooks/useClienteAuth'
import portalApi from '../services/portalApi'
import type { EstadoPresupuestoCliente, PresupuestoClienteRecord } from '../../types/api'
import ClientePageHeader from '../components/ClientePageHeader'
import ClientePageLayout from '../components/ClientePageLayout'
import ClientePageLoading from '../components/ClientePageLoading'
import { PresupuestoPasos, PresupuestoSello } from '../components/ClientePresupuestoEstado'
import { ESTADO_PRESUPUESTO } from '../utils/estadosPortal'
import { fechaAR, precioOCotizar } from '../utils/formatoPortal'
import './ClientePresupuestosPage.css'

type Filtro = 'todos' | EstadoPresupuestoCliente

const ESTADOS = Object.keys(ESTADO_PRESUPUESTO) as EstadoPresupuestoCliente[]

/** A dónde lleva el botón de cada presupuesto, según en qué está. */
function accionDe(p: PresupuestoClienteRecord): { texto: string; ruta: string } {
  if (p.estado === 'borrador') return { texto: 'Seguir armando', ruta: `/cliente/presupuesto/${p.id}/editar` }
  if (p.id_pedido_asociado) return { texto: 'Ver pedido', ruta: `/cliente/pedido/${p.id_pedido_asociado}` }
  return { texto: 'Ver detalle', ruta: `/cliente/presupuesto/${p.id}` }
}

export default function ClientePresupuestosPage() {
  const { cliente, loading: authLoading } = useClienteAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [presupuestos, setPresupuestos] = useState<PresupuestoClienteRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  // Aviso que dejó el formulario al guardar. Se lee una vez y se limpia del historial.
  const [aviso] = useState(() => (location.state as { aviso?: string } | null)?.aviso ?? '')

  useEffect(() => {
    if (aviso) navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const cargar = useCallback(async () => {
    setLoading(true)
    setError('')
    const r = await portalApi.getPresupuestosCliente()
    if (r.success && r.data) setPresupuestos(r.data)
    else setError(r.error || 'No pudimos cargar tus presupuestos.')
    setLoading(false)
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!cliente) {
      navigate('/cliente/login')
      return
    }
    void cargar()
  }, [cliente, authLoading, navigate, cargar])

  const cuentas = useMemo(() => {
    const m = new Map<EstadoPresupuestoCliente, number>()
    for (const p of presupuestos) m.set(p.estado, (m.get(p.estado) || 0) + 1)
    return m
  }, [presupuestos])

  if (authLoading || loading) return <ClientePageLoading />

  const visibles = filtro === 'todos' ? presupuestos : presupuestos.filter((p) => p.estado === filtro)
  const estadosPresentes = ESTADOS.filter((e) => cuentas.has(e))

  return (
    <ClientePageLayout className="cl-pre-lista-page">
      <ClientePageHeader
        title="Presupuestos"
        subtitle="Armá un pedido de precio, mandalo y seguí acá la respuesta."
        actions={
          presupuestos.length > 0 ? (
            <button type="button" className="cliente-btn-primary" onClick={() => navigate('/cliente/presupuesto/nuevo')}>
              <Plus size={18} strokeWidth={3} aria-hidden /> Nuevo presupuesto
            </button>
          ) : null
        }
      />

      {aviso && (
        <div className="cliente-page-alert cliente-page-alert--success" role="status">
          {aviso}
        </div>
      )}

      {error ? (
        <div className="cliente-page-alert cliente-page-alert--error cl-pre-error" role="alert">
          <span>{error}</span>
          <button type="button" className="cliente-btn-outline" onClick={() => void cargar()}>
            Reintentar
          </button>
        </div>
      ) : presupuestos.length === 0 ? (
        <section className="cl-pre-vacio">
          <h2>Todavía no pediste ningún presupuesto</h2>
          <p>Elegí productos, contanos medidas y detalles, y te respondemos por acá.</p>
          <button type="button" className="cliente-btn-primary" onClick={() => navigate('/cliente/presupuesto/nuevo')}>
            Armar mi primer presupuesto <ArrowRight size={18} strokeWidth={3} aria-hidden />
          </button>
        </section>
      ) : (
        <>
          {estadosPresentes.length > 1 && (
            <div className="cliente-page-pills cl-pre-filtros" role="group" aria-label="Filtrar por estado">
              {(['todos', ...estadosPresentes] as Filtro[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filtro === f}
                  className={`cliente-page-pill${filtro === f ? ' active' : ''}`}
                  onClick={() => setFiltro(f)}
                >
                  {f === 'todos' ? 'Todos' : ESTADO_PRESUPUESTO[f].filtro}{' '}
                  <span className="cl-pre-filtros__num">{f === 'todos' ? presupuestos.length : cuentas.get(f)}</span>
                </button>
              ))}
            </div>
          )}

          <ul className="cl-pre-lista">
            {visibles.map((p) => {
              const accion = accionDe(p)
              return (
                <li key={p.id} className="cl-pre-talon">
                  <div className="cl-pre-talon__cuerpo">
                    <div className="cl-pre-talon__cabeza">
                      <h2>
                        <Link to={`/cliente/presupuesto/${p.id}`}>{p.numero_presupuesto}</Link>
                      </h2>
                      <PresupuestoSello estado={p.estado} />
                    </div>
                    <p className="cl-pre-talon__detalle">{ESTADO_PRESUPUESTO[p.estado]?.detalle}</p>
                    <PresupuestoPasos estado={p.estado} />
                  </div>
                  <div className="cl-pre-talon__stub">
                    <div>
                      <span className="cl-pre-talon__total">{precioOCotizar(p.precio_total)}</span>
                      <span className="cl-pre-talon__fecha">
                        {p.fecha_envio ? `Enviado el ${fechaAR(p.fecha_envio)}` : `Creado el ${fechaAR(p.fecha_creacion)}`}
                      </span>
                    </div>
                    <Link
                      className={p.estado === 'borrador' ? 'cliente-btn-primary' : 'cliente-btn-outline'}
                      to={accion.ruta}
                      aria-label={`${accion.texto}: ${p.numero_presupuesto}`}
                    >
                      {accion.texto}
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </ClientePageLayout>
  )
}
