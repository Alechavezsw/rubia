/**
 * La venta no tiene columna de fecha de entrega: si se prometió una, está escrita en las
 * observaciones («Entrega pedida para el miércoles 16/12»). Devuelve YYYY-MM-DD o ''.
 */
export function fechaEntregaDesdeVenta(venta: {
  fecha_venta?: string | null
  observaciones?: string | null
}): string {
  const base = /^(\d{4})-\d{2}-\d{2}/.exec(venta.fecha_venta ?? '')
  if (!base) return ''
  const fechaVenta = base[0]
  // Misma frase: no cruza puntos ni renglones, para no tomar la fecha del pago.
  const m = /\b(?:entreg|retir)\p{L}*[^.\n\d]{0,50}?(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?(?!\d)/iu.exec(
    venta.observaciones ?? ''
  )
  if (!m) return ''
  const armar = (anio: number) => {
    const f = new Date(Date.UTC(anio, Number(m[2]) - 1, Number(m[1])))
    const valida = f.getUTCDate() === Number(m[1]) && f.getUTCMonth() === Number(m[2]) - 1
    return valida ? f.toISOString().slice(0, 10) : ''
  }
  if (m[3]) {
    const fecha = armar(Number(m[3].length === 2 ? `20${m[3]}` : m[3]))
    return fecha >= fechaVenta ? fecha : ''
  }
  const anio = Number(base[1])
  const fecha = armar(anio)
  if (fecha >= fechaVenta) return fecha
  // Sin año y ya pasada: solo es del año siguiente si la venta es de fin de año.
  return Number(fechaVenta.slice(5, 7)) >= 11 && Number(m[2]) <= 2 ? armar(anio + 1) : ''
}
