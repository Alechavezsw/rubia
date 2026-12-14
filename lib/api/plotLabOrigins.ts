/** Dominio principal de Rubia Motors en producción (Vercel). */
export const PLOT_LAB_PRIMARY_ORIGIN = (
  process.env.PLOT_LAB_PUBLIC_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:5180')
).replace(/\/$/, '')

export const PLOT_LAB_ORIGINS = [
  PLOT_LAB_PRIMARY_ORIGIN,
  'https://gestion.rubiamotors.com',
  'http://localhost:5180',
  'http://127.0.0.1:5180'
]

export const PLOT_LAB_ORIGINS_CSV = PLOT_LAB_ORIGINS.join(',')

export const PLOT_LAB_LOGO_URL = '/rubia-icono.png'

/**
 * Orígenes CORS permitidos: defaults del código + extras en PLOT_LAB_ALLOWED_ORIGINS (Vercel).
 */
export function getPlotLabAllowedOrigins(): string[] {
  const extra = (process.env.PLOT_LAB_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return [...new Set<string>([...PLOT_LAB_ORIGINS, ...extra])]
}

export function getPlotLabAllowedOriginsCsv(): string {
  return getPlotLabAllowedOrigins().join(',')
}
