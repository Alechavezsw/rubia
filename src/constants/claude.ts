/**
 * Columna «Claude» del kanban: entrada de las ventas que carga el asistente externo.
 * Es una bandeja previa a producción, no un sector de trabajo: por eso nunca se guarda en
 * `sectores[]` (la BD crearía una ficha extra por cada sector de la lista).
 */
export const ESTADO_CLAUDE = 'Claude'
export const ETIQUETA_AI = 'AI'
export const COLOR_CLAUDE = '#D97757'

/** Cómo se le cuenta al cliente: el nombre de la columna es interno. */
export const CLAUDE_TEXTO_CLIENTE = 'Recibimos tu pedido'

/** Mismo criterio que el trigger `ventas_detectar_origen` de la BD. */
const FIRMA_CLAUDE = /(cargad[oa]|cerrad[oa]|venta)\s+(por\s+)?claude(?![\p{L}\p{N}_])/iu

/** La venta la cargó el asistente. `origen` manda; sin él se mira la firma en observaciones. */
export function esVentaClaude(venta: { origen?: string | null; observaciones?: string | null }): boolean {
  if (venta.origen) return venta.origen === 'claude'
  return FIRMA_CLAUDE.test(venta.observaciones ?? '')
}

export const esEstadoClaude = (estado?: string | null): boolean =>
  (estado ?? '').trim().toLowerCase() === 'claude'

export function sectoresSinClaude(sectores?: string[] | null): string[] {
  return (sectores ?? []).filter((s) => !esEstadoClaude(s))
}

/** Suma o quita un sector; «Claude» va solo, no se combina con otros. */
export function alternarSector(actuales: string[], sector: string): string[] {
  if (actuales.includes(sector)) return actuales.filter((s) => s !== sector)
  if (esEstadoClaude(sector)) return [sector]
  return [...sectoresSinClaude(actuales), sector]
}
