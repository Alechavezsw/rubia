import { motion } from 'motion/react'
import { Plus, Timer } from 'lucide-react'
import type { ArticuloEmpresaRecord } from '../../types/api'
import { precioAR } from '../utils/formatoPortal'
import ClienteProductoImagen from './ClienteProductoImagen'
import './ClienteProductoCard.css'

type Props = {
  articulo: ArticuloEmpresaRecord
  onVer: () => void
  /** Sin esto, la tarjeta solo abre el detalle. */
  onAgregar?: () => void
  /** Etiqueta tipo sticker sobre la foto, por ejemplo «Top ventas». */
  sticker?: string | null
  sinStock?: boolean
  /** Índice en la grilla, para que entren de a una. */
  indice?: number
}

export default function ClienteProductoCard({ articulo, onVer, onAgregar, sticker, sinStock = false, indice = 0 }: Props) {
  return (
    <motion.article
      className={`cl-prod-card${sinStock ? ' cl-prod-card--sin-stock' : ''}`}
      initial={{ opacity: 0, y: 24, rotate: indice % 2 ? 1.5 : -1.5 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: Math.min(indice, 8) * 0.05, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6, rotate: indice % 2 ? 0.8 : -0.8 }}
    >
      <button type="button" className="cl-prod-card__foto" onClick={onVer} aria-label={`Ver ${articulo.nombre}`}>
        <ClienteProductoImagen articulo={articulo} />
        {sticker ? <span className="cl-prod-card__sticker">{sticker}</span> : null}
        {sinStock ? <span className="cl-prod-card__agotado">Agotado</span> : null}
      </button>
      <div className="cl-prod-card__cuerpo">
        {articulo.categoria ? <span className="cl-prod-card__cat">{articulo.categoria}</span> : null}
        <button type="button" className="cl-prod-card__nombre" onClick={onVer}>
          {articulo.nombre}
        </button>
        <div className="cl-prod-card__pie">
          <div className="cl-prod-card__precio">{precioAR(articulo.precio_base)}</div>
          {onAgregar ? (
            <motion.button
              type="button"
              className="cl-prod-card__agregar"
              onClick={onAgregar}
              disabled={sinStock}
              whileTap={{ scale: 0.85, rotate: -12 }}
              aria-label={`Agregar ${articulo.nombre} al carrito`}
              title="Agregar al carrito"
            >
              <Plus size={20} strokeWidth={3} aria-hidden />
            </motion.button>
          ) : null}
        </div>
        {articulo.tiempo_estimado_dias ? (
          <span className="cl-prod-card__tiempo">
            <Timer size={13} strokeWidth={2.5} aria-hidden />
            Listo en {articulo.tiempo_estimado_dias} día{articulo.tiempo_estimado_dias !== 1 ? 's' : ''}
          </span>
        ) : null}
      </div>
    </motion.article>
  )
}
