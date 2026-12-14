/** Evento para que una pantalla del staff pida recontar la bandeja del Portal de Clientes. */
export const PORTAL_BANDEJA_REFRESCAR = 'portal-clientes:bandeja-refrescar'

export function refrescarBandejaPortal() {
  window.dispatchEvent(new Event(PORTAL_BANDEJA_REFRESCAR))
}
