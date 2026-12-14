import type { WorkPoolSector } from '../../types/workPool'

export const TABLERO_COLA_LABEL: Record<WorkPoolSector, string> = {
  diseno: 'Ingreso y Peritaje',
  instalaciones: 'Gestoría',
  metalurgica: 'Fotos y Publicación'
}

export const TABLERO_COLA_SHORT: Record<WorkPoolSector, string> = {
  diseno: 'DG',
  instalaciones: 'Inst.',
  metalurgica: 'Met.'
}

/** Filtro Supabase `.or()` para OPs en la columna del tablero del sector. */
export function supabaseTableroColaOrFilter(sector: WorkPoolSector): string {
  switch (sector) {
    case 'diseno':
      return 'estado.eq.Ingreso y Peritaje,estado.ilike.%Ingreso y Peritaje%,estado.ilike.%Diseno Grafico%'
    case 'instalaciones':
      return 'estado.eq.Gestoría,estado.ilike.%Gestoría%,sector.ilike.%Gestoría%'
    case 'metalurgica':
      return 'estado.eq.Fotos y Publicación,estado.ilike.%Fotos y Publicación%,estado.ilike.%Metalurgica%,sector.ilike.%Metal%'
  }
}

/** Filtro amplio para historial de trabajos del sector en el tablero. */
export function supabaseHistorialSectorOrFilter(sector: WorkPoolSector): string {
  switch (sector) {
    case 'diseno':
      return 'sector.ilike.%dise%,estado.ilike.%Dise%,estado.ilike.%Gráfico%,estado.ilike.%Grafico%'
    case 'instalaciones':
      return 'sector.ilike.%instal%,estado.ilike.%Gestoría%'
    case 'metalurgica':
      return 'sector.ilike.%metal%,estado.ilike.%Fotos y Publicación%,estado.ilike.%Metalurgica%'
  }
}

export function isOrdenEnTableroCola(
  estado: string,
  workPoolSector: WorkPoolSector,
  sectorField?: string | null
): boolean {
  const e = (estado ?? '').toLowerCase()
  const s = (sectorField ?? '').toLowerCase()
  switch (workPoolSector) {
    case 'diseno':
      return e.includes('diseño gráfico') || e.includes('diseno grafico') || s.includes('diseño gráfico')
    case 'instalaciones':
      return e === 'instalaciones' || e.includes('instalaciones') || s.includes('instalaciones')
    case 'metalurgica':
      return (
        e.includes('metalúrgica') ||
        e.includes('metalurgica') ||
        s.includes('metalúrgica') ||
        s.includes('metalurgica')
      )
  }
}
