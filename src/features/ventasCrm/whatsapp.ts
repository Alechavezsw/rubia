/**
 * Teléfono argentino a formato WhatsApp (54 9 + área + número). Misma regla que el servidor
 * (api/_lib/claude/comercialSeguimiento.ts): saca 0 y 15, asume San Juan (264) si falta característica.
 */
export function telefonoWhatsApp(raw: unknown): string | null {
  const texto = String(raw || '')
  const partes = texto.split(/[/,;|]|\s{2,}|-\s+|\s+-|\by\b|\bo\b/i).filter((x) => /\d/.test(x))
  if (partes.length > 1) {
    for (const parte of partes) {
      const tel = telefonoWhatsApp(parte)
      if (tel) return tel
    }
    return null
  }
  let d = texto.replace(/\D/g, '')
  if (!d) return null
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('549')) return d.length >= 12 ? d : null
  if (d.startsWith('54')) d = d.slice(2)
  if (d.startsWith('0')) d = d.slice(1)
  if (d.length === 12 && d.slice(3, 5) === '15') d = d.slice(0, 3) + d.slice(5)
  else if (d.length === 12 && d.slice(2, 4) === '15') d = d.slice(0, 2) + d.slice(4)
  else if (d.length === 12 && d.slice(4, 6) === '15') d = d.slice(0, 4) + d.slice(6)
  if (d.length === 9 && d.startsWith('15')) d = '264' + d.slice(2)
  else if (d.length === 7) d = '264' + d
  return d.length === 10 ? `549${d}` : null
}

/** Link wa.me con el mensaje escrito (el usuario lo envía desde su WhatsApp). */
export function linkWhatsApp(telefono: unknown, mensaje: string): string | null {
  const tel = telefonoWhatsApp(telefono)
  if (!tel) return null
  return `https://wa.me/${tel}${mensaje.trim() ? `?text=${encodeURIComponent(mensaje.trim())}` : ''}`
}
