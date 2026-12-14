import { useEffect, useMemo, useState } from 'react'
import apiService from '../../../services/api'
import type { Venta, VentaItem } from '../../../types/api'
import { fmtArs, fmtDateAr } from '../format'
import { paseTieneTrazabilidad } from '../paseCaja'
import { etiquetaRutaCajasMovimiento, parseRefPlotLab, parseVentaIdFromRef } from '../movimientoDetalle'
import type { CajaMovimiento, CajaRegistro } from '../types'
import CajaMontoMovimiento from './CajaMontoMovimiento'

type VentaCajaVista = {
  venta: Venta
  items: VentaItem[]
}

type Props = {
  movimientos: CajaMovimiento[]
  cajas: CajaRegistro[]
  onDelete?: (id: string) => void
  onSelect?: (m: CajaMovimiento) => void
  showUsuario?: boolean
  showPaseTrazabilidad?: boolean
}

function datosContactoVenta(v: Venta): string {
  return [v.cliente_dni_cuit, v.cliente_telefono, v.cliente_email, v.cliente_empresa, v.cliente_direccion]
    .map((x) => (x || '').trim())
    .filter(Boolean)
    .join(' · ')
}

function mpEstadoVenta(v: Venta): string | null {
  const metodo = String(v.metodo_pago || '')
  const esMp = /mercado\s*pago/i.test(metodo) || metodo.trim().toLowerCase() === 'mp'
  if (!esMp) return null
  const pago = String(v.mp_payment_id || v.detalle_pago?.mp_payment_id || '').trim()
  return pago ? `Mercado Pago confirmado · pago ${pago}` : 'Mercado Pago sin confirmación de pago'
}

function VentaEnTimeline({ vista }: { vista: VentaCajaVista | null | undefined }) {
  if (!vista) return null
  const { venta: v, items } = vista
  const contacto = datosContactoVenta(v)
  const mp = mpEstadoVenta(v)
  return (
    <div className="caja-cc-timeline-venta">
      <div>
        <strong>{v.numero_venta}</strong>
        {' · '}
        {v.cliente_nombre || 'Sin cliente'}
        {' · $ '}
        {fmtArs(v.valor_total)}
      </div>
      {contacto && <div>{contacto}</div>}
      <div>
        {[v.metodo_pago, v.estado_pago, v.nombre_vendedor].filter(Boolean).join(' · ')}
        {v.monto_pagado != null && v.monto_pagado > 0 ? ` · Cobrado $ ${fmtArs(v.monto_pagado)}` : ''}
      </div>
      {mp && <div>{mp}</div>}
      {v.observaciones?.trim() && <div>{v.observaciones.trim()}</div>}
      {items.length > 0 ? (
        <ul className="caja-cc-timeline-venta-items">
          {items.map((it) => (
            <li key={it.id}>
              {it.descripcion}
              {it.codigo_articulo ? ` (${it.codigo_articulo})` : ''} × {it.cantidad} · $ {fmtArs(it.precio_total)}
            </li>
          ))}
        </ul>
      ) : (
        <div>Sin ítems cargados</div>
      )}
    </div>
  )
}

function filaMontos(label: string, antes: number | null | undefined, despues: number | null | undefined) {
  if (antes == null && despues == null) return null
  return (
    <span className="caja-cc-pase-trace-line">
      {label}: $ {fmtArs(antes ?? 0)} → $ {fmtArs(despues ?? 0)}
    </span>
  )
}

export default function CajaMovimientosList({
  movimientos,
  cajas,
  onDelete,
  onSelect,
  showUsuario,
  showPaseTrazabilidad = false
}: Props) {
  const ventaIdsKey = useMemo(() => {
    const ids = movimientos
      .map((m) => parseVentaIdFromRef(parseRefPlotLab(m)))
      .filter((id): id is number => id != null)
    return [...new Set(ids)].sort((a, b) => a - b).join(',')
  }, [movimientos])

  const [ventas, setVentas] = useState<Record<number, VentaCajaVista>>({})

  useEffect(() => {
    const ids = ventaIdsKey ? ventaIdsKey.split(',').map(Number).filter((n) => n > 0) : []
    if (!ids.length) {
      setVentas({})
      return
    }
    let cancelled = false
    void Promise.all(
      ids.map(async (id) => {
        const [ventaRes, itemsRes] = await Promise.all([
          apiService.getVenta(id),
          apiService.getItemsVenta(id)
        ])
        if (!ventaRes.success || !ventaRes.data) return null
        return {
          id,
          venta: ventaRes.data,
          items: itemsRes.success && itemsRes.data ? itemsRes.data : []
        }
      })
    ).then((rows) => {
      if (cancelled) return
      const next: Record<number, VentaCajaVista> = {}
      for (const row of rows) {
        if (row) next[row.id] = { venta: row.venta, items: row.items }
      }
      setVentas(next)
    })
    return () => {
      cancelled = true
    }
  }, [ventaIdsKey])

  if (!movimientos.length) {
    return <p className="caja-cc-empty">Sin movimientos cargados.</p>
  }
  return (
    <div className="caja-cc-timeline">
      {movimientos.map((m) => {
        const cls =
          m.concepto === 'Fondo de caja'
            ? 'fondo'
            : m.concepto === 'Cierre de caja'
              ? 'cierre'
              : 'pase'
        return (
          <div
            key={m.id}
            className={`caja-cc-timeline-item${onSelect ? ' caja-cc-timeline-item-clickable' : ''}`}
            onClick={onSelect ? () => onSelect(m) : undefined}
            onKeyDown={
              onSelect
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelect(m)
                    }
                  }
                : undefined
            }
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            title={onSelect ? 'Ver detalle del movimiento' : undefined}
          >
            <div className={`caja-cc-timeline-icon ${cls}`} aria-hidden>
              {m.concepto === 'Fondo de caja' ? '💰' : m.concepto === 'Cierre de caja' ? '🔒' : '↔️'}
            </div>
            <div className="caja-cc-timeline-body">
              <strong>{m.concepto}</strong>
              <div className="caja-cc-meta">
                {etiquetaRutaCajasMovimiento(m, cajas)}
                {m.subtipo_pase === 'fondo'
                  ? ' · Fondo'
                  : m.subtipo_pase === 'resto_admin'
                    ? ' · Resto admin'
                    : ''}{' '}
                · {fmtDateAr(m.fecha)}
                {m.hora ? ` ${m.hora}` : ''}
                {showUsuario && m.usuario_nombre ? ` · ${m.usuario_nombre}` : ''}
                {m.origen_importacion === 'planilla_pdf'
                  ? ' · Planilla PDF'
                  : m.origen_importacion === 'plotlab_venta'
                    ? ' · Venta Rubia Motors'
                    : m.origen_importacion === 'comprobante'
                      ? ' · Comprobante MP/POS'
                      : m.origen_importacion === 'excel'
                        ? ' · Excel'
                        : ''}
                {m.anulado ? ' · Anulado' : ''}
                {m.cierre_id ? ' · En cierre cerrado' : ''}
              </div>
              {m.observacion && <div className="caja-cc-meta italic">{m.observacion}</div>}
              <VentaEnTimeline
                vista={(() => {
                  const ventaId = parseVentaIdFromRef(parseRefPlotLab(m))
                  return ventaId != null ? ventas[ventaId] : undefined
                })()}
              />
              {showPaseTrazabilidad && paseTieneTrazabilidad(m) && (
                <div className="caja-cc-pase-trace">
                  {filaMontos('Origen efectivo', m.origen_efectivo_antes, m.origen_efectivo_despues)}
                  {filaMontos('Destino efectivo', m.destino_efectivo_antes, m.destino_efectivo_despues)}
                  {(m.origen_otros_antes != null || m.destino_otros_antes != null) && (
                    <>
                      {filaMontos('Origen otros', m.origen_otros_antes, m.origen_otros_despues)}
                      {filaMontos('Destino otros', m.destino_otros_antes, m.destino_otros_despues)}
                    </>
                  )}
                  {m.nro_comprobante && (
                    <span className="caja-cc-pase-trace-line">Comprobante: {m.nro_comprobante}</span>
                  )}
                  {m.created_at && (
                    <span className="caja-cc-pase-trace-line caja-cc-pase-id">
                      ID {m.id.slice(0, 8)}… · {new Date(m.created_at).toLocaleString('es-AR')}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="caja-cc-timeline-end">
              <CajaMontoMovimiento movimiento={m} />
              {onDelete && !m.cierre_id && !m.anulado && (
                <button
                  type="button"
                  className="btn-small danger"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete(m.id)
                  }}
                >
                  Eliminar
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
