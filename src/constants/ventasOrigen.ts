/** Ventas del local de Equipamiento: están con todas, pero su plata va a la caja del local y no a la de la empresa. */
export const ORIGEN_LOCAL = 'equipamiento' as const
export const esVentaLocal = (v: { origen?: string | null }): boolean => v.origen === ORIGEN_LOCAL
