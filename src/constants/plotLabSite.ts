/** Dominio público principal de Rubia Motors. */
export const PLOT_LAB_SITE_ORIGIN: string =
  String(import.meta.env?.VITE_SITE_ORIGIN || '').replace(/\/$/, '') ||
  (typeof window !== 'undefined' ? window.location.origin : '')

/** Logo servido desde /public (mismo asset en cualquier dominio). */
export const PLOT_LAB_LOGO_URL = '/rubia-logo.png'

/** Hosts legacy que sirven solo el SPA estático; las APIs apuntan al dominio principal. */
export const PLOT_LAB_LEGACY_STATIC_HOSTS = new Set<string>()

export function isPlotLabAppHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return (
    host === 'localhost' ||
    host.includes('vercel.app') ||
    host.endsWith('rubiamotors.com')
  )
}
