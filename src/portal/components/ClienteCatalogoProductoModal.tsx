import { useEffect, useMemo, useState } from 'react'
import type { ArticuloEmpresaRecord, ArticuloEmpresaImagenRecord } from '../../types/api'
import { portalPublicApi } from '../services/portalPublicApi'
import { getProductosRelacionados } from '../utils/clienteCatalogoProductos'
import { useClienteModalLock } from '../hooks/useClienteModalLock'
import ClienteCatalogoRelacionados from './ClienteCatalogoRelacionados'
import ClienteModalPortal from './ClienteModalPortal'
import './ClienteCatalogoProductoModal.css'
import { precioAR } from '../utils/formatoPortal'
import { motion } from 'motion/react'
import ClienteProductoImagen from './ClienteProductoImagen'

type Props = {
  articulo: ArticuloEmpresaRecord
  catalogo: ArticuloEmpresaRecord[]
  masVendidosIds?: number[]
  onClose: () => void
  onAgregar: () => void
  onVerProducto?: (articulo: ArticuloEmpresaRecord) => void
  agregando?: boolean
  sinStock?: boolean
}

export default function ClienteCatalogoProductoModal({
  articulo,
  catalogo,
  masVendidosIds = [],
  onClose,
  onAgregar,
  onVerProducto,
  agregando,
  sinStock
}: Props) {
  const [galeria, setGaleria] = useState<ArticuloEmpresaImagenRecord[]>([])
  const [imagenActiva, setImagenActiva] = useState(0)
  const [cargandoGaleria, setCargandoGaleria] = useState(true)

  useClienteModalLock(true)

  useEffect(() => {
    let cancel = false
    void (async () => {
      setCargandoGaleria(true)
      const r = await portalPublicApi.obtenerImagenesArticuloPortal(articulo.id)
      if (!cancel) {
        setGaleria(r.success && r.data ? r.data : [])
        setCargandoGaleria(false)
      }
    })()
    return () => {
      cancel = true
    }
  }, [articulo.id])

  const imagenes = useMemo(() => {
    const urls: string[] = []
    if (articulo.imagen_url) urls.push(articulo.imagen_url)
    for (const img of galeria) {
      if (img.imagen_url && !urls.includes(img.imagen_url)) {
        urls.push(img.imagen_url)
      }
    }
    return urls
  }, [articulo.imagen_url, galeria])

  useEffect(() => {
    setImagenActiva(0)
  }, [articulo.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const imgPrincipal = imagenes[imagenActiva] || null

  const relacionados = useMemo(
    () => getProductosRelacionados(articulo, catalogo, masVendidosIds, 6),
    [articulo, catalogo, masVendidosIds]
  )

  const modal = (
    <div className="ccp-modal-overlay" role="presentation" onClick={onClose}>
      <motion.div
        className="ccp-modal"
        initial={{ opacity: 0, y: 40, rotate: -1.5, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ccp-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="ccp-modal__close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>

        <div className="ccp-modal__grid">
          <div className="ccp-modal__media">
            {imgPrincipal ? (
              <img src={imgPrincipal} alt={articulo.nombre} className="ccp-modal__hero" />
            ) : (
              <div className="ccp-modal__hero ccp-modal__hero--empty">
                <ClienteProductoImagen articulo={articulo} />
              </div>
            )}

            {imagenes.length > 1 && (
              <div className="ccp-modal__thumbs" aria-label="Galería de imágenes">
                {imagenes.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    className={`ccp-modal__thumb ${idx === imagenActiva ? 'is-active' : ''}`}
                    onClick={() => setImagenActiva(idx)}
                  >
                    <img src={url} alt="" />
                  </button>
                ))}
              </div>
            )}

            {cargandoGaleria && imagenes.length <= 1 && (
              <p className="ccp-modal__galeria-hint">Cargando galería…</p>
            )}
          </div>

          <div className="ccp-modal__info">
            {articulo.categoria && (
              <span className="ccp-modal__categoria">{articulo.categoria}</span>
            )}
            <h2 id="ccp-modal-title">{articulo.nombre}</h2>

            <div className="ccp-modal__precio-row">
              <span className="ccp-modal__precio">
                {precioAR(articulo.precio_base)}
              </span>
              {articulo.tiempo_estimado_dias ? (
                <span className="ccp-modal__tiempo">
                  Listo en {articulo.tiempo_estimado_dias} día
                  {articulo.tiempo_estimado_dias !== 1 ? 's' : ''}
                </span>
              ) : null}
            </div>

            {articulo.descripcion ? (
              <div className="ccp-modal__descripcion">
                <h3>Descripción</h3>
                <p title={articulo.descripcion}>{articulo.descripcion}</p>
              </div>
            ) : (
              <p className="ccp-modal__sin-desc">¿Dudas con medidas o terminaciones? Escribinos y te asesoramos.</p>
            )}

            <button
              type="button"
              className="cliente-btn-primary ccp-modal__btn-agregar"
              disabled={agregando || sinStock}
              onClick={onAgregar}
            >
              {sinStock ? 'Sin stock por ahora' : agregando ? 'Agregando…' : 'Lo quiero: al carrito'}
            </button>
          </div>
        </div>

        {relacionados.length > 0 && onVerProducto && (
          <ClienteCatalogoRelacionados
            productos={relacionados}
            onProductClick={onVerProducto}
            compact
          />
        )}
      </motion.div>
    </div>
  )

  return <ClienteModalPortal>{modal}</ClienteModalPortal>
}
