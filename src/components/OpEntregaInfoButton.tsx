import { useEffect, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { getApiService } from '../services/apiLoader'
import type { DetalleEntregaOp } from '../types/api'
import { parseTaskIdToOrdenId } from '../utils/dataMappers'
import './OpEntregaInfoButton.css'

type Props = {
  taskId: string
  opNumber?: string | null
  label?: string
  className?: string
}

function formatFecha(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    dateStyle: 'short',
    timeStyle: 'short'
  })
}

/** Chip «Entregada» que abre a quién se entregó la OP (nombre, DNI, fecha y firma). */
export default function OpEntregaInfoButton({ taskId, opNumber, label = 'Entregada', className }: Props) {
  const [open, setOpen] = useState(false)
  const [detalle, setDetalle] = useState<DetalleEntregaOp | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelado = false
    setDetalle(null)
    setError(null)
    void (async () => {
      try {
        const idOrden = parseTaskIdToOrdenId(taskId)
        if (!idOrden) throw new Error('No se pudo identificar la OP')
        const res = await (await getApiService()).getDetalleEntregaOp(idOrden)
        if (cancelado) return
        if (res.success && res.data) setDetalle(res.data)
        else setError(res.error || 'No se pudo leer la entrega')
      } catch (e) {
        if (!cancelado) setError(e instanceof Error ? e.message : 'No se pudo leer la entrega')
      }
    })()

    // En captura: Escape cierra solo esta ventana, no la biblioteca que está detrás.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      setOpen(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      cancelado = true
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open, taskId])

  const abrir = (e: MouseEvent) => {
    e.stopPropagation()
    setOpen(true)
  }

  const fecha = formatFecha(detalle?.fecha ?? null)

  return (
    <>
      <button
        type="button"
        className={`op-entrega-btn ${className ?? ''}`}
        title="Ver a quién se entregó"
        onClick={abrir}
      >
        {label} <span aria-hidden="true">ⓘ</span>
      </button>
      {open &&
        createPortal(
          // Los eventos de un portal suben por React hasta la tarjeta: se cortan acá.
          <div
            className="op-entrega-overlay"
            onClick={(e) => {
              e.stopPropagation()
              setOpen(false)
            }}
          >
            <div
              className="op-entrega-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Datos de la entrega"
              onClick={(e) => e.stopPropagation()}
            >
              <header>
                <h3>Entrega{opNumber ? ` · OP #${opNumber}` : ''}</h3>
                <button type="button" autoFocus aria-label="Cerrar" onClick={() => setOpen(false)}>
                  ×
                </button>
              </header>
              {error ? (
                <p className="op-entrega-error">{error}</p>
              ) : !detalle ? (
                <p>Cargando…</p>
              ) : (
                <>
                  <dl>
                    <dt>Entregada a</dt>
                    <dd>
                      <strong>{detalle.entregadoA || 'No se registró quién la retiró'}</strong>
                    </dd>
                    {detalle.dniRetira && (
                      <>
                        <dt>DNI</dt>
                        <dd>{detalle.dniRetira}</dd>
                      </>
                    )}
                    {fecha && (
                      <>
                        <dt>Fecha</dt>
                        <dd>{fecha}</dd>
                      </>
                    )}
                    {detalle.entregadoPor && (
                      <>
                        <dt>Entregó</dt>
                        <dd>{detalle.entregadoPor}</dd>
                      </>
                    )}
                    {detalle.observaciones && (
                      <>
                        <dt>Observaciones</dt>
                        <dd>{detalle.observaciones}</dd>
                      </>
                    )}
                  </dl>
                  {detalle.firmaDataUrl && (
                    <img className="op-entrega-firma" src={detalle.firmaDataUrl} alt="Firma de quien retiró" />
                  )}
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
