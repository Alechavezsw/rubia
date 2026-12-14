import type { ArticuloEmpresaRecord } from '../../types/api'
import './ClienteProductoImagen.css'

const TINTAS = ['cyan', 'magenta', 'yellow', 'brand'] as const

/** Foto del producto; sin foto, una «prueba de color» con la inicial en grande. */
export default function ClienteProductoImagen({
  articulo,
  className = ''
}: {
  articulo: Pick<ArticuloEmpresaRecord, 'id' | 'nombre' | 'imagen_url'>
  className?: string
}) {
  if (articulo.imagen_url) {
    return <img className={`cl-prod-img ${className}`.trim()} src={articulo.imagen_url} alt="" loading="lazy" />
  }
  const tinta = TINTAS[Math.abs(articulo.id) % TINTAS.length]
  const inicial = (articulo.nombre || '?').trim().charAt(0).toUpperCase()
  return (
    <span className={`cl-prod-img cl-prod-img--vacia cl-prod-img--${tinta} ${className}`.trim()} aria-hidden>
      <span className="cl-prod-img__letra">{inicial}</span>
    </span>
  )
}
