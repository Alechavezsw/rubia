/** Horarios de atención en mostrador (San Juan, AR) — misma referencia que el tótem. */
import { valorConfig } from '../features/configuracion/configSistema'
const TZ = 'America/Argentina/San_Juan'

type DayParts = { hour: number; minute: number }

function getZonedParts(date: Date): { weekday: number; hour: number; minute: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false
  })
  const parts = fmt.formatToParts(date)
  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon'
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  }
  return { weekday: weekdayMap[weekdayStr] ?? 1, hour, minute }
}

function minutesSinceMidnight(hour: number, minute: number): number {
  return hour * 60 + minute
}

function inRange(nowMin: number, start: DayParts, end: DayParts): boolean {
  const startMin = minutesSinceMidnight(start.hour, start.minute)
  const endMin = minutesSinceMidnight(end.hour, end.minute)
  return nowMin >= startMin && nowMin < endMin
}

/** Horario de Administración → Configuraciones → Empresa (por defecto Lun–Vie 6–22, Sáb 9–18, Dom cerrado). */
function horario() {
  return {
    semanaDesde: valorConfig('empresa.horario_semana_desde', '06:00'),
    semanaHasta: valorConfig('empresa.horario_semana_hasta', '22:00'),
    sabadoDesde: valorConfig('empresa.horario_sabado_desde', '09:00'),
    sabadoHasta: valorConfig('empresa.horario_sabado_hasta', '18:00')
  }
}
const aParts = (hhmm: string): DayParts | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim())
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null
}
const corta = (hhmm: string) => {
  const p = aParts(hhmm)
  return p ? `${p.hour}:${String(p.minute).padStart(2, '0')}` : ''
}

export function isPlotCenterBusinessHours(now = new Date()): boolean {
  const { weekday, hour, minute } = getZonedParts(now)
  const nowMin = minutesSinceMidnight(hour, minute)
  const h = horario()
  const rango = weekday >= 1 && weekday <= 5 ? [h.semanaDesde, h.semanaHasta] : weekday === 6 ? [h.sabadoDesde, h.sabadoHasta] : null
  if (!rango) return false
  const desde = aParts(rango[0])
  const hasta = aParts(rango[1])
  return !!desde && !!hasta && inRange(nowMin, desde, hasta)
}

export function plotCenterBusinessHoursLabel(): string {
  const h = horario()
  const sab = aParts(h.sabadoDesde) && aParts(h.sabadoHasta) ? `Sáb ${corta(h.sabadoDesde)}–${corta(h.sabadoHasta)}` : 'Sáb cerrado'
  return `Lun–Vie ${corta(h.semanaDesde)}–${corta(h.semanaHasta)} · ${sab}`
}
