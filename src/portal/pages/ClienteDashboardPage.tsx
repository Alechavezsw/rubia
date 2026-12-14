import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight,
  Bot,
  FileText,
  Megaphone,
  MessageCircle,
  Palette,
  RotateCcw,
  Search,
  ShoppingBag
} from 'lucide-react'
import { useClienteAuth } from '../hooks/useClienteAuth'
import { useClienteMensajesBadge } from '../hooks/useClienteMensajesBadge'
import { portalPublicApi } from '../services/portalPublicApi'
import portalApi from '../services/portalApi'
import type { ArticuloEmpresaRecord, PedidoClienteRecord } from '../../types/api'
import { buildOpsListosRetiro, type OpListoRetiro } from '../utils/clientePortalOps'
import { getProductosDestacados, getProductosMasVendidos } from '../utils/clienteCatalogoProductos'
import {
  ESTADO_PEDIDO,
  PASOS_SEGUIMIENTO,
  pasoSeguimiento,
  textoEstadoOp,
  textoSeguimiento
} from '../utils/estadosPortal'
import { precioAR, primerNombre } from '../utils/formatoPortal'
import { emojiRating } from '../../data/satisfaccionRatings'
import ClientePageLayout from '../components/ClientePageLayout'
import ClienteProductoCard from '../components/ClienteProductoCard'
import ClienteProductoImagen from '../components/ClienteProductoImagen'
import './ClienteDashboardPage.css'

const PREVIEW_PEDIDOS = 4
const EASE = [0.22, 1, 0.36, 1] as const

type BriefResumen = {
  id: number
  token: string
  completado: boolean
  id_orden_asociada: number | null
  numero_op: string | null
  fecha_creacion: string | null
  fecha_completado: string | null
  es_urgencia: boolean | null
  objetivo_proyecto: string | null
  estado?: string | null
}

/** Lo que pasa en la cinta de la portada. */
const CINTA = ['Gran formato', 'Ploteo', 'Cartelería', 'Banners', 'Talonarios', 'Stickers', 'Diseño', 'Corte CNC']

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })

export default function ClienteDashboardPage() {
  const { cliente, loading: authLoading } = useClienteAuth()
  const { noLeidos: mensajesNoLeidos } = useClienteMensajesBadge()
  const navigate = useNavigate()
  const [pedidos, setPedidos] = useState<PedidoClienteRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [briefs, setBriefs] = useState<BriefResumen[]>([])
  const [opsListos, setOpsListos] = useState<OpListoRetiro[]>([])
  const [satisfaccionPorOp, setSatisfaccionPorOp] = useState<
    Record<string, { rating: number; comentario: string | null }>
  >({})
  const [verMasPedidos, setVerMasPedidos] = useState(false)
  const [repetirBusyId, setRepetirBusyId] = useState<number | null>(null)
  const [articulos, setArticulos] = useState<ArticuloEmpresaRecord[]>([])
  const [masVendidosIds, setMasVendidosIds] = useState<number[]>([])

  const loadOpsListosYSatisfaccion = useCallback(
    async (pedidosData: PedidoClienteRecord[], briefsData: BriefResumen[]) => {
      const listos = buildOpsListosRetiro({
        pedidos: pedidosData.map((p) => ({
          id: p.id,
          numero_op: p.numero_op,
          estado_op: p.estado_op,
          descripcion: p.observaciones_cliente,
          objetivo_proyecto: p.objetivo_proyecto
        })),
        briefs: briefsData.map((b) => ({
          id: b.id,
          numero_op: b.numero_op,
          estado: b.estado,
          objetivo_proyecto: b.objetivo_proyecto,
          completado: b.completado
        }))
      })
      setOpsListos(listos)
      if (listos.length === 0) {
        setSatisfaccionPorOp({})
        return
      }
      const res = await portalPublicApi.getSatisfaccionEntregaPorOps(listos.map((o) => o.numero_op))
      setSatisfaccionPorOp(res.success && res.data ? res.data : {})
    },
    []
  )

  useEffect(() => {
    if (authLoading) return
    if (!cliente) {
      navigate('/cliente/login')
      return
    }
    void (async () => {
      setLoading(true)
      setError('')
      try {
        const [pedRes, briefRes] = await Promise.all([
          portalApi.getPedidosCliente(cliente.id),
          portalApi.listarBriefsPorCliente(cliente.id)
        ])
        const pedidosData = pedRes.success && pedRes.data ? pedRes.data : []
        const briefsData = briefRes.success && briefRes.data ? (briefRes.data as BriefResumen[]) : []
        if (!pedRes.success) setError(pedRes.error || 'No pudimos traer tus pedidos')
        setPedidos(pedidosData)
        setBriefs(briefsData)
        await loadOpsListosYSatisfaccion(pedidosData, briefsData)
      } catch {
        setError('Error de conexión')
      } finally {
        setLoading(false)
      }
    })()
    // El catálogo es público y no frena la pantalla: llega cuando llega.
    void (async () => {
      const [cat, vend] = await Promise.all([
        portalPublicApi.getCatalogoComercial({ canal: 'portal', limite: 80 }),
        portalPublicApi.getArticulosMasVendidosPortal(12)
      ])
      if (cat.success && cat.data) setArticulos(cat.data.items)
      if (vend.success && vend.data) setMasVendidosIds(vend.data)
    })()
  }, [cliente, authLoading, navigate, loadOpsListosYSatisfaccion])

  const enMarcha = useMemo(
    () =>
      [...pedidos]
        .filter((p) => pasoSeguimiento(p) !== null)
        .sort((a, b) => new Date(b.fecha_pedido).getTime() - new Date(a.fecha_pedido).getTime())
        .slice(0, 3),
    [pedidos]
  )

  const masVendidos = useMemo(() => getProductosMasVendidos(articulos, masVendidosIds, 8), [articulos, masVendidosIds])
  const collage = useMemo(() => getProductosDestacados(articulos, 3).filter((a) => a.imagen_url), [articulos])

  const abrirProducto = (a: ArticuloEmpresaRecord) =>
    navigate('/cliente/catalogo', { state: { abrirProducto: a.id } })

  const buscar = () => {
    const q = busqueda.trim()
    if (!q) return
    const pedido = pedidos.find(
      (p) => p.numero_pedido.toLowerCase().includes(q.toLowerCase()) || String(p.id) === q
    )
    if (pedido) navigate(`/cliente/pedido/${pedido.id}`)
    else navigate(`/cliente/buscar-op/${encodeURIComponent(q)}`)
  }

  const volverAPedir = async (pedidoId: number) => {
    if (!cliente) return
    setRepetirBusyId(pedidoId)
    setError('')
    try {
      const det = await portalApi.getDetallePedidoCliente(pedidoId)
      if (!det.success || !det.data?.items.length) {
        setError(det.error || 'No se pudieron cargar los productos del pedido')
        return
      }
      for (const item of det.data.items) {
        if (!item.id_articulo) continue
        const carrito = await portalApi.getCarritoCliente(cliente.id)
        const enCarrito = carrito.data?.items.find((i) => i.id_articulo === item.id_articulo)
        const r = await portalApi.setCarritoItemCliente(
          cliente.id,
          item.id_articulo,
          (enCarrito?.cantidad || 0) + item.cantidad
        )
        if (!r.success) {
          setError(r.error || 'No se pudo agregar un producto al carrito')
          return
        }
      }
      navigate('/cliente/carrito')
    } catch {
      setError('Error al repetir el pedido')
    } finally {
      setRepetirBusyId(null)
    }
  }

  if (loading) {
    return (
      <div className="cliente-loading-wrap">
        <div className="cliente-spinner" />
      </div>
    )
  }

  const nombre = primerNombre(cliente?.nombre) || 'che'
  const pedidosVisibles = verMasPedidos ? pedidos : pedidos.slice(0, PREVIEW_PEDIDOS)

  const atajos = [
    { titulo: 'Comprar', texto: 'Elegí y pagá online', Icon: ShoppingBag, ruta: '/cliente/catalogo', tinta: 'brand' },
    { titulo: 'Presupuesto', texto: 'Contanos qué necesitás', Icon: FileText, ruta: '/cliente/presupuestos', tinta: 'cyan' },
    { titulo: 'Diseño', texto: 'Te lo diseñamos', Icon: Palette, ruta: '/cliente/disenos', tinta: 'magenta' },
    {
      titulo: 'Mensajes',
      texto: 'Hablá con el equipo',
      Icon: MessageCircle,
      ruta: '/cliente/mensajes',
      tinta: 'yellow',
      badge: mensajesNoLeidos
    },
    { titulo: 'RubiaAI', texto: 'Preguntá lo que sea', Icon: Bot, ruta: '/cliente/chat', tinta: 'lime' },
    { titulo: 'Reclamos', texto: 'Si algo salió mal', Icon: Megaphone, ruta: '/cliente/reclamos', tinta: 'paper' }
  ] as const

  return (
    <ClientePageLayout className="cl-home">
      {/* —— Portada —— */}
      <section className="cl-home-hero">
        <span className="cl-crop cl-crop--tl" aria-hidden />
        <span className="cl-crop cl-crop--tr" aria-hidden />
        <span className="cl-crop cl-crop--bl" aria-hidden />
        <span className="cl-crop cl-crop--br" aria-hidden />

        <div className="cl-home-hero__texto">
          <p className="cliente-eyebrow">Portal de clientes · Rubia Motors</p>
          <h1 className="cliente-heading-display cl-home-hero__titulo">
            {['¿Qué', 'imprimimos', 'hoy,'].map((palabra, i) => (
              <motion.span
                key={palabra}
                className="cl-home-hero__palabra"
                initial={{ opacity: 0, y: 40, rotate: -6 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ duration: 0.55, delay: 0.08 * i, ease: EASE }}
              >
                {palabra}
              </motion.span>
            ))}
            <motion.span
              className="cl-home-hero__palabra cl-home-hero__nombre"
              initial={{ opacity: 0, scale: 0.6, rotate: 8 }}
              animate={{ opacity: 1, scale: 1, rotate: -2 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.3 }}
            >
              {nombre}?
            </motion.span>
          </h1>
          <motion.p
            className="cl-home-hero__bajada"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.5 }}
          >
            Banners, ploteos, carteles y todo lo que se te ocurra. Vos elegís, nosotros ponemos la tinta.
          </motion.p>
          <motion.div
            className="cl-home-hero__ctas"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.45, ease: EASE }}
          >
            <button type="button" className="cliente-btn-primary cl-home-hero__cta" onClick={() => navigate('/cliente/catalogo')}>
              Ir a la tienda
              <ArrowRight size={18} strokeWidth={3} aria-hidden />
            </button>
            <button type="button" className="cliente-btn-outline" onClick={() => navigate('/cliente/presupuesto/nuevo')}>
              Pedir presupuesto
            </button>
          </motion.div>
          {cliente?.empresa ? <p className="cl-home-hero__empresa">Cuenta de {cliente.empresa}</p> : null}
        </div>

        <div className="cl-home-hero__collage" aria-hidden={collage.length === 0}>
          {collage.map((a, i) => (
            <motion.button
              type="button"
              key={a.id}
              className={`cl-home-hero__foto cl-home-hero__foto--${i}`}
              onClick={() => abrirProducto(a)}
              initial={{ opacity: 0, y: 60, rotate: 0 }}
              animate={{ opacity: 1, y: 0, rotate: [-7, 5, -3][i] }}
              transition={{ type: 'spring', stiffness: 140, damping: 16, delay: 0.25 + i * 0.12 }}
              whileHover={{ scale: 1.06, rotate: 0, zIndex: 5 }}
              aria-label={`Ver ${a.nombre}`}
            >
              <ClienteProductoImagen articulo={a} />
              <span className="cl-home-hero__foto-precio">{precioAR(a.precio_base)}</span>
            </motion.button>
          ))}
          <svg className="cl-home-hero__sello" viewBox="0 0 120 120" aria-hidden>
            <defs>
              <path id="cl-sello-circulo" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
            </defs>
            <circle cx="60" cy="60" r="58" />
            <text>
              <textPath href="#cl-sello-circulo">TINTA FRESCA ★ TINTA FRESCA ★ TINTA FRESCA ★</textPath>
            </text>
            <text x="60" y="70" textAnchor="middle" className="cl-home-hero__sello-centro">
              ★
            </text>
          </svg>
        </div>
      </section>

      {/* —— Cinta —— */}
      <div className="cl-cinta" aria-hidden>
        <div className="cl-cinta__pista">
          {[0, 1].map((copia) => (
            <span key={copia} className="cl-cinta__grupo">
              {CINTA.map((c) => (
                <span key={c}>
                  {c} <b>✦</b>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {error && <div className="cliente-page-alert cliente-page-alert--error">{error}</div>}

      {/* —— Pedidos en marcha —— */}
      {enMarcha.length > 0 && (
        <section className="cl-home-bloque">
          <h2 className="cl-home-titulo">
            Tus trabajos <span className="cliente-marker">en marcha</span>
          </h2>
          <div className="cl-marcha">
            {enMarcha.map((p, i) => {
              const paso = pasoSeguimiento(p) ?? 0
              return (
                <motion.button
                  type="button"
                  key={p.id}
                  className="cl-marcha__card"
                  onClick={() => navigate(`/cliente/pedido/${p.id}`)}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08, duration: 0.45, ease: EASE }}
                >
                  <div className="cl-marcha__cabeza">
                    <span className="cl-marcha__num">{p.numero_pedido}</span>
                    {p.numero_op ? <span className="cl-marcha__op">OP {p.numero_op}</span> : null}
                    <span className="cl-marcha__monto">{precioAR(p.precio_total)}</span>
                  </div>
                  <p className="cl-marcha__estado">{textoSeguimiento(p)}</p>
                  <ol className="cl-marcha__pasos" aria-label={`Paso ${paso + 1} de ${PASOS_SEGUIMIENTO.length}`}>
                    {PASOS_SEGUIMIENTO.map((nombrePaso, idx) => (
                      <li
                        key={nombrePaso}
                        className={idx < paso ? 'hecho' : idx === paso ? 'actual' : ''}
                      >
                        <span className="cl-marcha__punto" />
                        <span className="cl-marcha__texto">{nombrePaso}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="cl-marcha__barra" aria-hidden>
                    <motion.span
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(paso / (PASOS_SEGUIMIENTO.length - 1)) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.9, delay: 0.2 + i * 0.08, ease: EASE }}
                    />
                  </div>
                </motion.button>
              )
            })}
          </div>
        </section>
      )}

      {/* —— Listos para retirar —— */}
      {opsListos.length > 0 && (
        <section className="cl-home-bloque cl-listos">
          <h2 className="cl-home-titulo">
            ¡Ya está! <span className="cliente-marker">Pasá a buscarlo</span>
          </h2>
          <p className="cl-home-sub">Retiralo por mostrador. Cuando lo recibas, firmá y contanos qué tal salió.</p>
          <ul className="cl-listos__lista">
            {opsListos.map((item) => {
              const sat = satisfaccionPorOp[item.numero_op]
              return (
                <li key={item.numero_op} className="cl-listos__card">
                  <div>
                    <strong>OP {item.numero_op}</strong>
                    {item.titulo ? <p className="cl-listos__titulo">{item.titulo}</p> : null}
                    <span className="cl-listos__estado">{item.estado}</span>
                    {sat ? (
                      <span className="cl-listos__sat">
                        {emojiRating(sat.rating)} Ya calificaste ({sat.rating}/5)
                      </span>
                    ) : null}
                  </div>
                  <div className="cl-listos__acciones">
                    <a
                      href={`/firma-cliente/${encodeURIComponent(item.numero_op)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cliente-btn-primary"
                    >
                      {sat ? 'Ver / actualizar firma' : 'Firmar y calificar'}
                    </a>
                    <button
                      type="button"
                      className="cliente-btn-outline"
                      onClick={() => navigate(`/cliente/buscar-op/${encodeURIComponent(item.numero_op)}`)}
                    >
                      Ver la OP
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* —— Atajos —— */}
      <section className="cl-home-bloque">
        <h2 className="cl-home-titulo">
          ¿Qué <span className="cliente-marker">necesitás</span>?
        </h2>
        <nav className="cl-atajos" aria-label="Accesos rápidos">
          {atajos.map((a, i) => {
            const Icon = a.Icon
            const badge = 'badge' in a ? a.badge : 0
            return (
              <motion.button
                type="button"
                key={a.ruta}
                className={`cl-atajo cl-atajo--${a.tinta}`}
                onClick={() => navigate(a.ruta)}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05, duration: 0.4, ease: EASE }}
                whileHover={{ y: -6, rotate: i % 2 ? 2 : -2 }}
                whileTap={{ scale: 0.96 }}
              >
                <span className="cl-atajo__icono" aria-hidden>
                  <Icon size={22} strokeWidth={2.5} />
                </span>
                <span className="cl-atajo__titulo">{a.titulo}</span>
                <span className="cl-atajo__texto">{a.texto}</span>
                {badge > 0 ? (
                  <span className="cl-atajo__badge">
                    {badge > 9 ? '9+' : badge} nuevo{badge !== 1 ? 's' : ''}
                  </span>
                ) : null}
                <ArrowRight className="cl-atajo__flecha" size={18} strokeWidth={3} aria-hidden />
              </motion.button>
            )
          })}
        </nav>
      </section>

      {/* —— Lo que más sale —— */}
      {masVendidos.length > 0 && (
        <section className="cl-home-bloque">
          <div className="cl-home-titulo-fila">
            <h2 className="cl-home-titulo">
              Lo que <span className="cliente-marker">más sale</span>
            </h2>
            <button type="button" className="cl-link-flecha" onClick={() => navigate('/cliente/catalogo')}>
              Ver toda la tienda <ArrowRight size={16} strokeWidth={3} aria-hidden />
            </button>
          </div>
          <div className="cl-prod-grid">
            {masVendidos.map((a, i) => (
              <ClienteProductoCard
                key={a.id}
                articulo={a}
                indice={i}
                sticker={i < 3 ? `Top ${i + 1}` : null}
                onVer={() => abrirProducto(a)}
                onAgregar={() => abrirProducto(a)}
              />
            ))}
          </div>
        </section>
      )}

      {/* —— Mis pedidos —— */}
      <section className="cl-home-bloque">
        <div className="cl-home-titulo-fila">
          <h2 className="cl-home-titulo">Mis pedidos</h2>
          <form
            className="cl-buscador"
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              buscar()
            }}
          >
            <Search size={17} strokeWidth={2.5} aria-hidden />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Número de pedido u OP"
              aria-label="Buscar un pedido o una OP"
            />
            <button type="submit">Buscar</button>
          </form>
        </div>

        {pedidos.length === 0 ? (
          <div className="cl-vacio">
            <p className="cl-vacio__grande">Todavía no pediste nada.</p>
            <p>¿Arrancamos? La primera impresión es la que cuenta.</p>
            <button type="button" className="cliente-btn-primary" onClick={() => navigate('/cliente/catalogo')}>
              Ver la tienda
            </button>
          </div>
        ) : (
          <>
            <ul className="cl-pedidos">
              {pedidosVisibles.map((pedido) => {
                const estado = ESTADO_PEDIDO[pedido.estado] ?? { texto: pedido.estado, color: '#b3ab9c' }
                return (
                  <li key={pedido.id} className={`cl-pedido${pedido.es_urgente ? ' cl-pedido--urgente' : ''}`}>
                    <button
                      type="button"
                      className="cl-pedido__principal"
                      onClick={() => navigate(`/cliente/pedido/${pedido.id}`)}
                    >
                      <span className="cl-pedido__num">{pedido.numero_pedido}</span>
                      <time className="cl-pedido__fecha" dateTime={pedido.fecha_pedido}>
                        {formatDate(pedido.fecha_pedido)}
                      </time>
                      <span className="cl-pedido__estado" style={{ background: estado.color }}>
                        {pedido.numero_op && pedido.estado.startsWith('convertido')
                          ? textoEstadoOp(pedido.estado_op)
                          : estado.texto}
                      </span>
                      <span className="cl-pedido__monto">{precioAR(pedido.precio_total)}</span>
                      {pedido.es_urgente ? <span className="cl-pedido__tag">⚡ Urgente</span> : null}
                      {pedido.requiere_delivery ? <span className="cl-pedido__tag">🚚 Envío</span> : null}
                    </button>
                    <button
                      type="button"
                      className="cl-pedido__repetir"
                      disabled={repetirBusyId === pedido.id}
                      onClick={() => void volverAPedir(pedido.id)}
                      title="Pone los mismos productos en el carrito"
                    >
                      <RotateCcw size={15} strokeWidth={2.75} aria-hidden />
                      {repetirBusyId === pedido.id ? 'Agregando…' : 'Repetir'}
                    </button>
                  </li>
                )
              })}
            </ul>
            {pedidos.length > PREVIEW_PEDIDOS && (
              <button type="button" className="cl-link-flecha cl-link-flecha--centro" onClick={() => setVerMasPedidos((v) => !v)}>
                {verMasPedidos ? 'Ver menos' : `Ver los ${pedidos.length - PREVIEW_PEDIDOS} que faltan`}
              </button>
            )}
          </>
        )}
      </section>

      {/* —— Diseños —— */}
      {briefs.length > 0 && (
        <section className="cl-home-bloque">
          <div className="cl-home-titulo-fila">
            <h2 className="cl-home-titulo">Pedidos de diseño</h2>
            {briefs.length > 3 && (
              <button type="button" className="cl-link-flecha" onClick={() => navigate('/cliente/disenos')}>
                Ver todos <ArrowRight size={16} strokeWidth={3} aria-hidden />
              </button>
            )}
          </div>
          <div className="cl-disenos">
            {briefs.slice(0, 3).map((brief) => (
              <button
                type="button"
                key={brief.id}
                className="cl-diseno"
                onClick={() => navigate(`/cliente/brief/${brief.token}`)}
              >
                <span className="cl-diseno__num">Brief #{brief.id}</span>
                <span className="cl-diseno__estado">
                  {!brief.completado
                    ? 'Sin terminar: completalo'
                    : brief.id_orden_asociada
                      ? textoEstadoOp(brief.estado)
                      : 'Lo estamos asignando'}
                </span>
                {brief.objetivo_proyecto ? (
                  <span className="cl-diseno__texto">
                    {brief.objetivo_proyecto.length > 90
                      ? `${brief.objetivo_proyecto.slice(0, 90)}…`
                      : brief.objetivo_proyecto}
                  </span>
                ) : null}
                {brief.es_urgencia ? <span className="cl-pedido__tag">⚡ Urgente</span> : null}
              </button>
            ))}
          </div>
        </section>
      )}
    </ClientePageLayout>
  )
}
