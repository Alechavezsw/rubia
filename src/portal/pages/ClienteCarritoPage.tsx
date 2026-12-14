import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useClienteAuth } from '../hooks/useClienteAuth'
import { notifyClienteCarritoUpdated } from '../hooks/useClienteCarritoBadge'
import portalApi from '../services/portalApi'
import { cantidadMaximaVendible } from '../../services/commerceCatalogService'
import type { CarritoClientePayload } from '../services/commerceCartService'
import { getCarritoExtras, removeCarritoItemExtra } from '../../services/clienteCarritoExtras'
import ClientePageHeader from '../components/ClientePageHeader'
import ClientePageLayout from '../components/ClientePageLayout'
import ClientePageLoading from '../components/ClientePageLoading'
import './ClienteCarritoPage.css'
import { precioAR } from '../utils/formatoPortal'
import { AnimatePresence, motion } from 'motion/react'
import ClienteProductoImagen from '../components/ClienteProductoImagen'

export default function ClienteCarritoPage() {
  const { cliente, loading: authLoading } = useClienteAuth()
  const navigate = useNavigate()
  const [carrito, setCarrito] = useState<CarritoClientePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = useCallback(async () => {
    if (!cliente) return
    setLoading(true)
    setError('')
    const r = await portalApi.getCarritoCliente(cliente.id)
    if (r.success && r.data) {
      setCarrito(r.data)
    } else {
      setError(r.error || 'No se pudo cargar el carrito')
    }
    setLoading(false)
  }, [cliente])

  useEffect(() => {
    if (authLoading) return
    if (!cliente) {
      navigate('/cliente/login')
      return
    }
    void load()
  }, [cliente, authLoading, navigate, load])

  const setCantidad = async (idArticulo: number, cantidad: number) => {
    if (!cliente) return
    setBusyId(idArticulo)
    setError('')
    if (cantidad <= 0) {
      removeCarritoItemExtra(cliente.id, idArticulo)
    }
    const r = await portalApi.setCarritoItemCliente(cliente.id, idArticulo, cantidad)
    if (r.success && r.data) {
      setCarrito(r.data)
      notifyClienteCarritoUpdated()
    } else {
      setError(r.error || 'No se pudo actualizar')
    }
    setBusyId(null)
  }

  const vaciar = async () => {
    if (!cliente || !confirm('¿Vaciar el carrito?')) return
    const r = await portalApi.vaciarCarritoCliente(cliente.id)
    if (r.success) {
      await load()
      notifyClienteCarritoUpdated()
    } else setError(r.error || 'Error al vaciar')
  }

  if (authLoading || loading) {
    return <ClientePageLoading />
  }

  const items = carrito?.items ?? []
  const extras = cliente ? getCarritoExtras(cliente.id) : {}

  return (
    <ClientePageLayout className="cliente-carrito-page">
      <ClientePageHeader
        eyebrow="Tu compra"
        title="Tu carrito"
        subtitle={`${carrito?.cantidad_items ?? 0} artículo${(carrito?.cantidad_items ?? 0) !== 1 ? 's' : ''}`}
        actions={
          <button type="button" className="cliente-btn-outline" onClick={() => navigate('/cliente/catalogo')}>
            ← Seguir mirando
          </button>
        }
      />

        {error && <div className="cliente-page-alert cliente-page-alert--error">{error}</div>}

        {items.length === 0 ? (
          <div className="cliente-page-empty cl-carrito-vacio">
            <p className="cl-carrito-vacio__grande">Acá no hay nada… todavía.</p>
            <p>Un carrito vacío es un pliego en blanco. Vamos a llenarlo.</p>
            <button type="button" className="cliente-btn-primary" onClick={() => navigate('/cliente/catalogo')}>
              Ir a la tienda
            </button>
          </div>
        ) : (
          <>
            <ul className="cliente-carrito-list">
              <AnimatePresence initial={false}>
              {items.map((it) => {
                const max = cantidadMaximaVendible(it.articulo)
                const extra = extras[it.id_articulo]
                return (
                  <motion.li
                    key={it.id}
                    layout
                    className="cliente-page-card cliente-carrito-row"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -60, rotate: -3 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="cl-carrito-foto">
                      <ClienteProductoImagen articulo={it.articulo} />
                    </div>
                    <div className="cliente-carrito-row__info">
                      <strong>{it.articulo.nombre}</strong>
                      <span>{precioAR(it.precio_unitario)} c/u</span>
                      {extra && (
                        <span className="cliente-carrito-row__extra">
                          {extra.tieneDiseno
                            ? `✓ Diseño propio (${extra.archivos.length} archivo${extra.archivos.length !== 1 ? 's' : ''})`
                            : '✎ Brief de diseño adjunto'}
                        </span>
                      )}
                      {max != null && (
                        <span className="cliente-carrito-row__stock">
                          {max === 0 ? 'Sin stock' : `Máx. ${max} u.`}
                        </span>
                      )}
                    </div>
                    <div className="cliente-carrito-row__actions">
                      <button
                        type="button"
                        className="qty-btn"
                        disabled={busyId === it.id_articulo || it.cantidad <= 1}
                        onClick={() => void setCantidad(it.id_articulo, it.cantidad - 1)}
                      >
                        −
                      </button>
                      <span>{it.cantidad}</span>
                      <button
                        type="button"
                        className="qty-btn"
                        disabled={busyId === it.id_articulo || (max != null && it.cantidad >= max)}
                        onClick={() => void setCantidad(it.id_articulo, it.cantidad + 1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="qty-btn qty-btn--remove"
                        disabled={busyId === it.id_articulo}
                        onClick={() => void setCantidad(it.id_articulo, 0)}
                        title="Quitar"
                      >
                        ×
                      </button>
                    </div>
                    <div className="cliente-carrito-row__total">{precioAR(it.precio_total)}</div>
                  </motion.li>
                )
              })}
              </AnimatePresence>
            </ul>

            <footer className="cliente-carrito-foot">
              <div>
                <span>{carrito?.cantidad_items ?? 0} unidades</span>
                <strong>Total: {precioAR((carrito?.total ?? 0))}</strong>
              </div>
              <div className="cliente-carrito-foot__actions">
                <button type="button" className="cliente-btn-outline" onClick={() => void vaciar()}>
                  Vaciar
                </button>
                <button
                  type="button"
                  className="cliente-btn-primary"
                  onClick={() => navigate('/cliente/checkout')}
                >
                  Ir a pagar →
                </button>
              </div>
            </footer>
          </>
        )}
    </ClientePageLayout>
  )
}
