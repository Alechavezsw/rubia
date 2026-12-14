const PESOS = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
})

/** Precio en pesos con formato argentino: $ 345.454,54 */
export function precioAR(valor: number | null | undefined): string {
  return PESOS.format(Number(valor) || 0)
}

/** Primer nombre, para saludar sin ser formales. */
export function primerNombre(nombre: string | null | undefined): string {
  return (nombre || '').trim().split(/\s+/)[0] || ''
}

/** Precio de un producto: los que están en cero se cotizan aparte. */
export function precioOCotizar(valor: number | null | undefined): string {
  return Number(valor) > 0 ? precioAR(valor) : 'A cotizar'
}

/**
 * Fecha del servidor → Date local. «2026-12-30» a secas es un día, no una hora UTC:
 * con `new Date()` directo en Argentina se mostraba el día anterior.
 */
export function fechaLocal(valor: string): Date {
  const soloDia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
  if (soloDia) return new Date(Number(soloDia[1]), Number(soloDia[2]) - 1, Number(soloDia[3]))
  return new Date(valor)
}

/** 4 de diciembre, o 4 de diciembre de 2025 si no es de este año. */
export function fechaAR(valor: string | null | undefined): string {
  if (!valor) return ''
  const fecha = fechaLocal(valor)
  if (Number.isNaN(fecha.getTime())) return ''
  const esteAnio = fecha.getFullYear() === new Date().getFullYear()
  return fecha.toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    ...(esteAnio ? {} : { year: 'numeric' })
  })
}
