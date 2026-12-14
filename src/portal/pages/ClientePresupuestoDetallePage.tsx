import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useClienteAuth } from '../hooks/useClienteAuth'
import portalApi from '../services/portalApi'
import type { PresupuestoClienteItemRecord, PresupuestoClienteRecord } from '../../types/api'
import ClientePageHeader from '../components/ClientePageHeader'
import ClientePageLayout from '../components/ClientePageLayout'
import ClientePageLoading from '../components/ClientePageLoading'
import ClienteProductoImagen from '../components/ClienteProductoImagen'
import ClientePresupuestoEnviarDialog from '../components/ClientePresupuestoEnviarDialog'
import { PresupuestoPasos, PresupuestoSello } from '../components/ClientePresupuestoEstado'
import { ESTADO_PRESUPUESTO } from '../utils/estadosPortal'
import { fechaAR, fechaLocal, precioAR, precioOCotizar } from '../utils/formatoPortal'
import './ClientePresupuestoDetallePage.css'

type Detalle = { presupuesto: PresupuestoClienteRecord; items: PresupuestoClienteItemRecord[] }

function yaVencio(fecha: string): boolean {
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  return fechaLocal(fecha) < hoy
}

export default function ClientePresupuestoDetallePage() {
  const { id } = useParams<{ id: string }>()
  const { cliente, loading: authLoading } = useClienteAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detalle, setDetalle] = useState<Detalle | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState('')
  // Recién enviado desde el formulario. Se lee una vez y se limpia del historial.
  const [recienEnviado, setRecienEnviado] = useState(
    () => (location.state as { enviado?: boolean } | null)?.enviado === true
  )

  useEffect(() => {
    if (recienEnviado) navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const cargar = useCallback(async () => {
    setLoading(true)
    setError('')
    const r = await portalApi.getDetallePresupuestoCliente(Number(id))
    if (r.success && r.data) setDetalle(r.data)
    else {
      setDetalle(null)
      setError(r.error || 'No pudimos cargar el presupuesto.')
    }
    setLoading(false)
  }, [id])

  useEffect(() => {
    if (authLoading) return
    if (!cliente) {
      navigate('/cliente/login')
      return
    }
    void cargar()
  }, [cliente, authLoading, navigate, cargar])

  const enviar = async () => {
    setEnviando(true)
    setErrorEnvio('')
    const r = await portalApi.enviarPresupuestoCliente(Number(id))
    setEnviando(false)
    if (!r.success) {
      setErrorEnvio(r.error || 'No pudimos enviarlo. Probá de nuevo.')
      return
    }
    setConfirmando(false)
    setRecienEnviado(true)
    void cargar()
  }

  if (authLoading || loading) return <ClientePageLoading />

  const volver = (
    <button type="button" className="cliente-btn-outline" onClick={() => navigate('/cliente/presupuestos')}>
      <ArrowLeft size={18} strokeWidth={3} aria-hidden /> Mis presupuestos
    </button>
  )

  if (!detalle) {
    return (
      <ClientePageLayout>
        <div className="cliente-page-empty">
          <p>{error || 'No encontramos este presupuesto.'}</p>
          {volver}
        </div>
      </ClientePageLayout>
    )
  }

  const { presupuesto, items } = detalle
  const { estado } = presupuesto
  const hayACotizar = items.some((it) => !(Number(it.precio_unitario) > 0))
  const fechas = [
    { nombre: 'Creado', valor: presupuesto.fecha_creacion },
    { nombre: 'Enviado', valor: presupuesto.fecha_envio },
    { nombre: 'Respondido', valor: presupuesto.fecha_respuesta },
    {
      nombre: presupuesto.fecha_vencimiento && yaVencio(presupuesto.fecha_vencimiento) ? 'Venció' : 'Válido hasta',
      valor: presupuesto.fecha_vencimiento
    }
  ].filter((f) => f.valor)

  return (
    <ClientePageLayout className="cl-pre-detalle">
      <ClientePageHeader title={presupuesto.numero_presupuesto} actions={volver} />

      {recienEnviado && estado !== 'borrador' && (
        <div className="cliente-page-alert cliente-page-alert--success" role="status">
          ¡Listo! Ya recibimos tu presupuesto.
        </div>
      )}

      <section className="cl-pre-estado">
        <div className="cl-pre-estado__texto">
          <PresupuestoSello estado={estado} />
          <p>{ESTADO_PRESUPUESTO[estado]?.detalle}</p>
        </div>
        <PresupuestoPasos estado={estado} />
      </section>

      <div className="cl-pre-detalle__columnas">
        <div className="cl-pre-detalle__principal">
          <section className="cl-pre-hoja">
            <h2>Qué pediste</h2>
            <ul className="cl-pre-items">
              {items.map((it) => (
                <li key={it.id}>
                  <div className="cl-pre-items__foto">
                    <ClienteProductoImagen
                      articulo={{
                        id: it.id_articulo,
                        nombre: it.articulo?.nombre || 'Producto',
                        imagen_url: it.articulo?.imagen_url
                      }}
                    />
                  </div>
                  <div className="cl-pre-items__info">
                    <strong>{it.articulo?.nombre || 'Producto'}</strong>
                    {it.descripcion_personalizada ? <p>{it.descripcion_personalizada}</p> : null}
                    <span>
                      {it.cantidad} × {precioOCotizar(it.precio_unitario)}
                    </span>
                  </div>
                  <span className="cl-pre-items__total">{precioOCotizar(it.precio_total)}</span>
                </li>
              ))}
            </ul>
          </section>

          {presupuesto.observaciones_cliente ? (
            <section className="cl-pre-hoja">
              <h2>Tus comentarios</h2>
              <p className="cl-pre-comentarios">{presupuesto.observaciones_cliente}</p>
            </section>
          ) : null}
        </div>

        <aside className="cl-pre-resumen" aria-label="Resumen del presupuesto">
          <span className="cl-pre-resumen__etiqueta">Total estimado</span>
          <span className="cl-pre-resumen__total">{precioAR(presupuesto.precio_total)}</span>
          {hayACotizar && <p className="cl-pre-resumen__nota">No incluye los productos a cotizar.</p>}

          <dl>
            {fechas.map((f) => (
              <div key={f.nombre}>
                <dt>{f.nombre}</dt>
                <dd>{fechaAR(f.valor)}</dd>
              </div>
            ))}
          </dl>

          {estado === 'borrador' && (
            <div className="cl-pre-resumen__acciones">
              <button type="button" className="cliente-btn-primary" onClick={() => setConfirmando(true)} disabled={items.length === 0}>
                Enviar presupuesto
              </button>
              <button
                type="button"
                className="cliente-btn-outline"
                onClick={() => navigate(`/cliente/presupuesto/${presupuesto.id}/editar`)}
              >
                Editar
              </button>
            </div>
          )}
          {presupuesto.id_pedido_asociado ? (
            <div className="cl-pre-resumen__acciones">
              <button
                type="button"
                className="cliente-btn-primary"
                onClick={() => navigate(`/cliente/pedido/${presupuesto.id_pedido_asociado}`)}
              >
                Ver pedido
              </button>
            </div>
          ) : null}
          {(estado === 'rechazado' || estado === 'cancelado') && (
            <div className="cl-pre-resumen__acciones">
              <button type="button" className="cliente-btn-primary" onClick={() => navigate('/cliente/presupuesto/nuevo')}>
                Armar otro
              </button>
            </div>
          )}
        </aside>
      </div>

      {confirmando && (
        <ClientePresupuestoEnviarDialog
          cantidad={items.length}
          total={presupuesto.precio_total}
          enviando={enviando}
          error={errorEnvio}
          onConfirmar={() => void enviar()}
          onCerrar={() => {
            setConfirmando(false)
            setErrorEnvio('')
          }}
        />
      )}
    </ClientePageLayout>
  )
}
