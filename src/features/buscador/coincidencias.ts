/** Texto del buscador general: sin acentos ni mayúsculas, y tolerante con patentes y teléfonos escritos con o sin espacios. */
const normalizar = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const compacto = (s: string): string => normalizar(s).replace(/[^\p{L}\p{N}]/gu, '')

export type Campo = string | number | null | undefined

/** Desde cuántos caracteres se busca. */
export const MINIMO_BUSQUEDA = 2

/** Consulta apta para los filtros de la base: comas, paréntesis, comillas y comodines tienen significado propio ahí. */
export const limpiarConsulta = (q: string): string => q.replace(/[,()"\\*%]/g, ' ').replace(/\s+/g, ' ').trim()

export function coincide(consulta: string, campos: Campo[]): boolean {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean)
  if (!palabras.length) return false
  const textos = campos.filter((c) => c != null && c !== '').map(String)
  const pajar = normalizar(textos.join(' '))
  if (palabras.every((p) => pajar.includes(p))) return true
  // «AB 123 CD» encuentra «AB123CD» y «264 555-1234» encuentra «2645551234»; solo con números, para no unir palabras sueltas.
  const junto = compacto(consulta)
  return junto.length >= 4 && /\d/.test(junto) && textos.some((t) => compacto(t).includes(junto))
}
