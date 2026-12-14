/**
 * Usuarios (por login) que solo pueden usar /cafes: cualquier otra pantalla los devuelve ahí.
 * El servidor aplica la misma lista en api/_lib/staffAuth.ts: si cambia una, cambiar la otra.
 */
const LOGINS_SOLO_CAFES = new Set<string>()

export const esUsuarioSoloCafes = (usuario: { nombre?: string | null } | null | undefined): boolean =>
  LOGINS_SOLO_CAFES.has((usuario?.nombre ?? '').trim().toLowerCase())
