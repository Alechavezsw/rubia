/** Fechas del contador de cafés. Todo en 'YYYY-MM-DD' con hora argentina; la semana va de lunes a sábado. */

const ZONA = 'America/Argentina/Buenos_Aires'
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
]

export type DiaSemana = { fecha: string; nombre: string; corto: string; numero: number }

const utc = (fecha: string) => new Date(`${fecha}T00:00:00Z`)

export function hoyArgentina(ahora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(ahora)
}

export function sumarDias(fecha: string, dias: number): string {
  const d = utc(fecha)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

export function lunesDe(fecha: string): string {
  return sumarDias(fecha, -((utc(fecha).getUTCDay() + 6) % 7))
}

export function diasDeSemana(lunes: string): DiaSemana[] {
  return DIAS.map((nombre, i) => {
    const fecha = sumarDias(lunes, i)
    return { fecha, nombre, corto: nombre.slice(0, 3), numero: utc(fecha).getUTCDate() }
  })
}

/** Día con el que abre la vista de celular: hoy; si es domingo o es otra semana, el sábado. */
export function diaInicial(lunes: string, hoy: string): string {
  const sabado = sumarDias(lunes, 5)
  return hoy >= lunes && hoy <= sabado ? hoy : sabado
}

/** «14 al 19 de diciembre», «30 de noviembre al 5 de diciembre». */
export function tituloSemana(lunes: string): string {
  const desde = utc(lunes)
  const hasta = utc(sumarDias(lunes, 5))
  const fin = `${hasta.getUTCDate()} de ${MESES[hasta.getUTCMonth()]}`
  if (desde.getUTCMonth() === hasta.getUTCMonth()) return `${desde.getUTCDate()} al ${fin}`
  return `${desde.getUTCDate()} de ${MESES[desde.getUTCMonth()]} al ${fin}`
}
