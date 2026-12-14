import { telefonoWhatsApp } from '../features/ventasCrm/whatsapp'

const soloDigitos = (s: unknown) => String(s ?? '').replace(/\D/g, '')

/**
 * ¿Lo buscado es (parte de) este teléfono? Ignora espacios, guiones y prefijos (+54 9, 0, 15).
 * Solo aplica si la búsqueda parece un número, con 4 dígitos como mínimo.
 */
export function coincideTelefono(telefono: string | null | undefined, busqueda: string): boolean {
  const q = busqueda.trim()
  if (!telefono || !/^[\d\s+().\-‑]+$/.test(q)) return false
  const digitosQ = soloDigitos(q)
  if (digitosQ.length < 4) return false
  const digitosTel = soloDigitos(telefono)
  if (digitosTel.includes(digitosQ)) return true
  // Número completo escrito de otra forma: se comparan área + número.
  const completo = telefonoWhatsApp(q)?.slice(-10)
  if (!completo) return false
  return digitosTel.includes(completo) || telefonoWhatsApp(telefono)?.slice(-10) === completo
}
