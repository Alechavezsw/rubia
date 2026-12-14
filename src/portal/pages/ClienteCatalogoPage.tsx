import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, Search, ShoppingCart, X } from 'lucide-react'
import { useClienteAuth } from '../hooks/useClienteAuth'
import { notifyClienteCarritoUpdated } from '../hooks/useClienteCarritoBadge'
import { portalPublicApi } from '../services/portalPublicApi'
import portalApi from '../services/portalApi'
import { cantidadMaximaVendible } from '../../services/commerceCatalogService'
import type { ArticuloEmpresaRecord } from '../../types/api'
import { getProductosMasVendidos } from '../utils/clienteCatalogoProductos'
import { precioAR } from '../utils/formatoPortal'
import ClientePageLayout from '../components/ClientePageLayout'
import ClientePageLoading from '../components/ClientePageLoading'
import ClienteProductoCard from '../components/ClienteProductoCard'
import ClienteCatalogoProductoModal from '../components/ClienteCatalogoProductoModal'
import ClienteCatalogoAgregarModal from '../components/ClienteCatalogoAgregarModal'
import ClienteCatalogoRelacionados from '../components/ClienteCatalogoRelacionados'
import '../components/ClienteCatalogoRelacionados.css'
import '../components/ClienteProductoCard.css'
import './ClienteCatalogoPage.css'

const CATEGORIAS_MAX = 6
const PRODUCTOS_POR_PAGINA = 24
const EASE = [0.22, 1, 0.36, 1] as const

type FiltroCatalogo = 'todos' | 'mas-vendidos' | string

export default function ClienteCatalogoPage() {
  const { cliente, loading: authLoading } = useClienteAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [articulos, setArticulos] = useState<ArticuloEmpresaRecord[]>([])
  const [masVendidosIds, setMasVendidosIds] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState<{ nombre: string; precio: number | null | undefined } | null>(null)
  const [cartCount, setCartCount] = useState(0)
  const [cartTotal, setCartTotal] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const [filtroActivo, setFiltroActivo] = useState<FiltroCatalogo>('todos')
  const [productosVisibles, setProductosVisibles] = useState(PRODUCTOS_POR_PAGINA)

  const [articuloDetalle, setArticuloDetalle] = useState<ArticuloEmpresaRecord | null>(null)
  const [articuloAgregar, setArticuloAgregar] = useState<ArticuloEmpresaRecord | null>(null)

  const refreshCartCount = useCallback(async () => {
    if (!cliente) return
    const r = await portalApi.getCarritoCliente(cliente.id)
    if (r.success && r.data) {
      setCartCount(r.data.cantidad_items ?? r.data.items?.length ?? 0)
      setCartTotal(r.data.total ?? 0)
      notifyClienteCarritoUpdated()
    }
  }, [cliente])

  const loadArticulos = useCallback(async () => {
    setLoading(true)
    try {
      const [catalogoRes, vendidosRes] = await Promise.all([
        portalPublicApi.getCatalogoComercial({ canal: 'portal', limite: 500 }),
        portalPublicApi.getArticulosMasVendidosPortal(24)
      ])
      if (catalogoRes.success && catalogoRes.data) setArticulos(catalogoRes.data.items)
      else setError('No pudimos cargar la tienda. Probá de nuevo en un rato.')
      if (vendidosRes.success && vendidosRes.data) setMasVendidosIds(vendidosRes.data)
    } catch {
      setError('No pudimos cargar la tienda. Probá de nuevo en un rato.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!cliente) {
      navigate('/cliente/login')
      return
    }
    void loadArticulos()
    void refreshCartCount()
  }, [cliente, authLoading, navigate, refreshCartCount, loadArticulos])

  // Desde el inicio se puede llegar con un producto para abrir directo.
  const abrirProductoId = (location.state as { abrirProducto?: number } | null)?.abrirProducto
  useEffect(() => {
    if (!abrirProductoId || articulos.length === 0) return
    const a = articulos.find((x) => x.id === abrirProductoId)
    if (a) setArticuloDetalle(a)
    navigate(location.pathname, { replace: true, state: null })
  }, [abrirProductoId, articulos, navigate, location.pathname])

  useEffect(() => {
    setProductosVisibles(PRODUCTOS_POR_PAGINA)
  }, [busqueda, filtroActivo])

  const categorias = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of articulos) {
      if (a.categoria) counts.set(a.categoria, (counts.get(a.categoria) || 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
      .slice(0, CATEGORIAS_MAX)
      .map(([categoria]) => categoria)
  }, [articulos])

  const masVendidosSet = useMemo(() => new Set(masVendidosIds), [masVendidosIds])
  const sinFiltros = !busqueda.trim() && filtroActivo === 'todos'
  const destacados = useMemo(() => getProductosMasVendidos(articulos, masVendidosIds, 4), [articulos, masVendidosIds])

  const articulosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    let lista = articulos.filter(
      (a) =>
        !q ||
        a.nombre.toLowerCase().includes(q) ||
        a.descripcion?.toLowerCase().includes(q) ||
        a.categoria?.toLowerCase().includes(q)
    )
    if (filtroActivo === 'mas-vendidos') {
      if (masVendidosIds.length > 0) {
        const orden = new Map(masVendidosIds.map((id, idx) => [id, idx]))
        lista = lista
          .filter((a) => masVendidosSet.has(a.id))
          .sort((a, b) => (orden.get(a.id) ?? 999) - (orden.get(b.id) ?? 999))
      } else {
        lista = lista.filter((a) => a.imagen_url).slice(0, 12)
      }
    } else if (filtroActivo !== 'todos') {
      lista = lista.filter((a) => a.categoria === filtroActivo)
    }
    return lista
  }, [articulos, busqueda, filtroActivo, masVendidosIds, masVendidosSet])

  const articulosMostrados = articulosFiltrados.slice(0, productosVisibles)
  const hayMasProductos = articulosFiltrados.length > productosVisibles

  const sugerenciasCrossSell = useMemo(() => {
    if (filtroActivo === 'todos' || filtroActivo === 'mas-vendidos' || busqueda.trim()) return []
    return getProductosMasVendidos(
      articulos.filter((a) => a.categoria !== filtroActivo),
      masVendidosIds,
      8
    )
  }, [articulos, filtroActivo, masVendidosIds, busqueda])

  const abrirAgregar = (articulo: ArticuloEmpresaRecord) => {
    if (cantidadMaximaVendible(articulo) === 0) return
    setArticuloDetalle(null)
    setArticuloAgregar(articulo)
  }

  const onAgregadoAlCarrito = () => {
    if (articuloAgregar) {
      setAviso({ nombre: articuloAgregar.nombre, precio: articuloAgregar.precio_base })
      window.setTimeout(() => setAviso(null), 3200)
    }
    setArticuloAgregar(null)
    void refreshCartCount()
  }

  const limpiar = () => {
    setBusqueda('')
    setFiltroActivo('todos')
  }

  if (authLoading || loading) return <ClientePageLoading />

  const tituloGrilla =
    filtroActivo === 'mas-vendidos'
      ? 'Los más vendidos'
      : filtroActivo !== 'todos'
        ? filtroActivo
        : busqueda.trim()
          ? `Resultados para «${busqueda.trim()}»`
          : 'Todo el catálogo'

  return (
    <ClientePageLayout className="cl-tienda">
      <header className="cl-tienda-hero">
        <div>
          <p className="cliente-eyebrow">Tienda Rubia Motors</p>
          <h1 className="cliente-heading-display cl-tienda-hero__titulo">
            La tienda
            <motion.span
              className="cl-tienda-hero__contador"
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 8 }}
              transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.25 }}
            >
              {articulos.length} productos
            </motion.span>
          </h1>
          <p className="cl-tienda-hero__bajada">
            Elegí, sumalo al carrito y pagá online. ¿No está lo que buscás? Te lo cotizamos igual.
          </p>
        </div>
        <label className="cl-tienda-buscar">
          <Search size={22} strokeWidth={2.75} aria-hidden />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscá banners, vinilos, carteles…"
            aria-label="Buscar productos"
          />
          {busqueda ? (
            <button type="button" onClick={() => setBusqueda('')} aria-label="Borrar búsqueda">
              <X size={18} strokeWidth={3} />
            </button>
          ) : null}
        </label>
      </header>

      <div className="cl-tienda-filtros" role="tablist" aria-label="Filtrar la tienda">
        {[
          { id: 'todos', texto: 'Todo' },
          { id: 'mas-vendidos', texto: '★ Más vendidos' },
          ...categorias.map((c) => ({ id: c, texto: c }))
        ].map((f) => (
          <button
            type="button"
            key={f.id}
            role="tab"
            aria-selected={filtroActivo === f.id}
            className={`cl-tienda-chip${filtroActivo === f.id ? ' activo' : ''}`}
            onClick={() => setFiltroActivo(f.id)}
          >
            {filtroActivo === f.id && (
              <motion.span
                layoutId="cl-tienda-chip-activo"
                className="cl-tienda-chip__fondo"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                aria-hidden
              />
            )}
            <span className="cl-tienda-chip__texto">{f.texto}</span>
          </button>
        ))}
      </div>

      {error && <div className="cliente-page-alert cliente-page-alert--error">{error}</div>}

      {sinFiltros && destacados.length > 0 && (
        <section className="cl-tienda-bloque">
          <h2 className="cl-tienda-titulo">
            Lo que <span className="cliente-marker">más sale</span>
          </h2>
          <div className="cl-prod-grid cl-tienda-destacados">
            {destacados.map((a, i) => (
              <ClienteProductoCard
                key={a.id}
                articulo={a}
                indice={i}
                sticker={`Top ${i + 1}`}
                sinStock={cantidadMaximaVendible(a) === 0}
                onVer={() => setArticuloDetalle(a)}
                onAgregar={() => abrirAgregar(a)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="cl-tienda-bloque">
        <div className="cl-tienda-titulo-fila">
          <h2 className="cl-tienda-titulo">{tituloGrilla}</h2>
          <span className="cl-tienda-cuenta">
            {articulosFiltrados.length} producto{articulosFiltrados.length !== 1 ? 's' : ''}
          </span>
        </div>

        {articulosFiltrados.length === 0 ? (
          <div className="cl-tienda-vacio">
            <p className="cl-tienda-vacio__grande">No lo encontramos… todavía.</p>
            <p>Contanos qué necesitás y te pasamos precio. Hacemos casi todo lo que se imprime.</p>
            <div className="cl-tienda-vacio__acciones">
              <button type="button" className="cliente-btn-primary" onClick={() => navigate('/cliente/presupuesto/nuevo')}>
                Pedir presupuesto
              </button>
              <button type="button" className="cliente-btn-outline" onClick={limpiar}>
                Ver todo
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="cl-prod-grid">
              {articulosMostrados.map((articulo, i) => (
                <ClienteProductoCard
                  key={articulo.id}
                  articulo={articulo}
                  indice={i % PRODUCTOS_POR_PAGINA}
                  sticker={masVendidosSet.has(articulo.id) && filtroActivo !== 'mas-vendidos' ? 'Top ventas' : null}
                  sinStock={cantidadMaximaVendible(articulo) === 0}
                  onVer={() => setArticuloDetalle(articulo)}
                  onAgregar={() => abrirAgregar(articulo)}
                />
              ))}
            </div>
            {hayMasProductos && (
              <div className="cl-tienda-mas">
                <button
                  type="button"
                  className="cliente-btn-outline"
                  onClick={() => setProductosVisibles((n) => n + PRODUCTOS_POR_PAGINA)}
                >
                  Mostrame más ({articulosFiltrados.length - productosVisibles})
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {sugerenciasCrossSell.length > 0 && (
        <div className="cliente-card cl-tienda-cross">
          <ClienteCatalogoRelacionados
            titulo="Y ya que estás…"
            productos={sugerenciasCrossSell}
            onProductClick={setArticuloDetalle}
          />
        </div>
      )}

      <section className="cl-tienda-cotiza">
        <p className="cliente-heading-display cl-tienda-cotiza__titulo">
          ¿Algo a medida? <span>Lo hacemos.</span>
        </p>
        <p className="cl-tienda-cotiza__texto">
          Medidas raras, materiales especiales o una idea medio loca: mandanos el pedido y te cotizamos.
        </p>
        <button type="button" className="cliente-btn-primary" onClick={() => navigate('/cliente/presupuesto/nuevo')}>
          Pedir presupuesto <ArrowRight size={18} strokeWidth={3} aria-hidden />
        </button>
      </section>

      {/* Carrito flotante: siempre a mano, rebota cuando sumás algo. */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.button
            type="button"
            className="cl-tienda-carrito"
            onClick={() => navigate('/cliente/carrito')}
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            whileHover={{ scale: 1.04, rotate: -2 }}
            whileTap={{ scale: 0.95 }}
            aria-label={`Ver carrito: ${cartCount} producto${cartCount !== 1 ? 's' : ''}`}
          >
            <motion.span
              key={cartCount}
              className="cl-tienda-carrito__num"
              initial={{ scale: 0.2, rotate: -40 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 13 }}
            >
              {cartCount}
            </motion.span>
            <ShoppingCart size={20} strokeWidth={2.75} aria-hidden />
            <span className="cl-tienda-carrito__texto">
              Ver carrito <b>{precioAR(cartTotal)}</b>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {aviso && (
          <motion.div
            className="cl-tienda-aviso"
            role="status"
            initial={{ y: -40, opacity: 0, rotate: -3 }}
            animate={{ y: 0, opacity: 1, rotate: -1 }}
            exit={{ y: -30, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <span className="cl-tienda-aviso__check" aria-hidden>
              <Check size={18} strokeWidth={3.5} />
            </span>
            <span>
              <b>¡Adentro!</b> {aviso.nombre} ya está en tu carrito.
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {articuloDetalle && (
        <ClienteCatalogoProductoModal
          articulo={articuloDetalle}
          catalogo={articulos}
          masVendidosIds={masVendidosIds}
          onClose={() => setArticuloDetalle(null)}
          onAgregar={() => abrirAgregar(articuloDetalle)}
          onVerProducto={(a) => setArticuloDetalle(a)}
          sinStock={cantidadMaximaVendible(articuloDetalle) === 0}
        />
      )}

      {articuloAgregar && cliente && (
        <ClienteCatalogoAgregarModal
          articulo={articuloAgregar}
          clienteId={cliente.id}
          onClose={() => setArticuloAgregar(null)}
          onConfirmado={onAgregadoAlCarrito}
        />
      )}
    </ClientePageLayout>
  )
}
