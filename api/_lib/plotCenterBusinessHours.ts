/** Horarios de atención en mostrador (San Juan, AR) — misma referencia que el tótem. */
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

/** Horario de atención (Administración → Configuraciones → Empresa). Horas "HH:MM"; sábado vacío = cerrado. */
export type HorarioAtencion = { semanaDesde: string; semanaHasta: string; sabadoDesde: string; sabadoHasta: string }

export const HORARIO_POR_DEFECTO: HorarioAtencion = { semanaDesde: '06:00', semanaHasta: '22:00', sabadoDesde: '09:00', sabadoHasta: '18:00' }

const aParts = (hhmm: string): DayParts | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim())
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null
}
const corta = (hhmm: string) => {
  const p = aParts(hhmm)
  return p ? `${p.hour}:${String(p.minute).padStart(2, '0')}` : ''
}

/** Lee el horario configurado (con respaldo al por defecto). */
export async function cargarHorarioAtencion(): Promise<HorarioAtencion> {
  const { cfgVarias } = await import('./configuracion')
  const v = await cfgVarias(['empresa.horario_semana_desde', 'empresa.horario_semana_hasta', 'empresa.horario_sabado_desde', 'empresa.horario_sabado_hasta'])
  return {
    semanaDesde: String(v['empresa.horario_semana_desde'] ?? HORARIO_POR_DEFECTO.semanaDesde),
    semanaHasta: String(v['empresa.horario_semana_hasta'] ?? HORARIO_POR_DEFECTO.semanaHasta),
    sabadoDesde: String(v['empresa.horario_sabado_desde'] ?? ''),
    sabadoHasta: String(v['empresa.horario_sabado_hasta'] ?? '')
  }
}

export function isPlotCenterBusinessHours(now = new Date(), h: HorarioAtencion = HORARIO_POR_DEFECTO): boolean {
  const { weekday, hour, minute } = getZonedParts(now)
  const nowMin = minutesSinceMidnight(hour, minute)
  const rango = weekday >= 1 && weekday <= 5 ? [h.semanaDesde, h.semanaHasta] : weekday === 6 ? [h.sabadoDesde, h.sabadoHasta] : null
  if (!rango) return false
  const desde = aParts(rango[0])
  const hasta = aParts(rango[1])
  return !!desde && !!hasta && inRange(nowMin, desde, hasta)
}

export function plotCenterBusinessHoursLabel(h: HorarioAtencion = HORARIO_POR_DEFECTO): string {
  const sem = `Lun–Vie ${corta(h.semanaDesde)}–${corta(h.semanaHasta)}`
  const sab = aParts(h.sabadoDesde) && aParts(h.sabadoHasta) ? `Sáb ${corta(h.sabadoDesde)}–${corta(h.sabadoHasta)}` : 'Sáb cerrado'
  return `${sem} · ${sab}`
}
