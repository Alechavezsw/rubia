import type { Task, TaskStatus } from '../types/board'

/** Columna interna para fichas sin etapa asignada (solo lectura como destino de drop) */
export const SIN_ETAPA_COLUMN_ID = '__sin_etapa__'

export type SectorEtapaSlug =
  | 'taller-grafico'
  | 'instalaciones'
  | 'taller-imprenta'
  | 'imprenta'
  | 'metalurgica'

export type SectorEtapaColumnDef = {
  id: string
  label: string
  accent: string
}

export type SectorEtapaKanbanConfig = {
  slug: SectorEtapaSlug
  /** Nombre de sector como en `assignedSector` / filtro */
  sectorName: string
  /** Solo tareas en esta columna del tablero principal */
  taskStatus: TaskStatus
  /** Etapas en orden (mismos textos que en modales / RPC) */
  etapas: SectorEtapaColumnDef[]
}

const TG_ETAPAS: SectorEtapaColumnDef[] = [
  { id: 'Falta insumo', label: 'Falta insumo', accent: '#ef4444' },
  { id: 'En Proceso', label: 'En Proceso', accent: '#3b82f6' },
  { id: 'Lavado exterior', label: 'Lavado exterior', accent: '#f59e0b' },
  { id: 'Interior y tapizados', label: 'Interior y tapizados', accent: '#8b5cf6' },
  { id: 'Pulido y encerado', label: 'Pulido y encerado', accent: '#10b981' },
  { id: 'Retoques', label: 'Retoques', accent: '#ec4899' },
  { id: 'Polarizado', label: 'Polarizado', accent: '#06b6d4' },
  { id: 'Estética terminada', label: 'Estética terminada', accent: '#22c55e' }
]

const INST_ETAPAS: SectorEtapaColumnDef[] = [
  { id: 'Falta documentación', label: 'Falta documentación', accent: '#ef4444' },
  { id: 'Turno en el Registro', label: 'Turno en el Registro', accent: '#3b82f6' },
  { id: 'Firmas completas', label: 'Firmas completas', accent: '#10b981' },
  { id: 'Observados por el Registro', label: 'Observados por el Registro', accent: '#f59e0b' },
  { id: 'Rehacer presentación', label: 'Rehacer presentación', accent: '#ec4899' },
  { id: 'Finalizado', label: 'Finalizado', accent: '#6366f1' }
]

const TIMP_ETAPAS: SectorEtapaColumnDef[] = [
  { id: 'Proceso', label: 'Proceso', accent: '#3b82f6' },
  { id: 'Chapa terminada', label: 'Chapa terminada', accent: '#10b981' },
  { id: 'Almacén', label: 'Almacén', accent: '#f59e0b' },
  { id: 'Derivado', label: 'Derivado', accent: '#8b5cf6' },
  { id: 'Falta repuesto', label: 'Falta repuesto', accent: '#ef4444' },
  { id: 'En Revisión', label: 'En Revisión', accent: '#ec4899' }
]

const IMP_DIG_ETAPAS: SectorEtapaColumnDef[] = [
  { id: 'En Proceso', label: 'En Proceso', accent: '#3b82f6' },
  { id: 'Pausa', label: 'Pausa', accent: '#f59e0b' },
  { id: 'Diagnóstico', label: 'Diagnóstico', accent: '#8b5cf6' },
  { id: 'Esperando repuesto', label: 'Esperando repuesto', accent: '#06b6d4' },
  { id: 'Chapa y Pintura', label: 'Chapa y Pintura', accent: '#22c55e' },
  { id: 'Prueba de ruta', label: 'Prueba de ruta', accent: '#eab308' },
  { id: 'Mecánica terminada', label: 'Mecánica terminada', accent: '#10b981' }
]

const MET_ETAPAS: SectorEtapaColumnDef[] = [
  { id: 'En Proceso', label: 'En Proceso', accent: '#3b82f6' },
  { id: 'Sesión de fotos', label: 'Sesión de fotos', accent: '#ef4444' },
  { id: 'Ficha técnica', label: 'Ficha técnica', accent: '#f59e0b' },
  { id: 'Edición', label: 'Edición', accent: '#8b5cf6' },
  { id: 'Publicado en la web', label: 'Publicado en la web', accent: '#06b6d4' },
  { id: 'Publicado en redes', label: 'Publicado en redes', accent: '#10b981' },
  { id: 'Finalizado', label: 'Finalizado', accent: '#6366f1' }
]

const CONFIGS: SectorEtapaKanbanConfig[] = [
  {
    slug: 'taller-grafico',
    sectorName: 'Estética y Lavado',
    taskStatus: 'taller-grafico',
    etapas: TG_ETAPAS
  },
  {
    slug: 'instalaciones',
    sectorName: 'Gestoría',
    taskStatus: 'instalaciones',
    etapas: INST_ETAPAS
  },
  {
    slug: 'taller-imprenta',
    sectorName: 'Chapa y Pintura',
    taskStatus: 'taller-imprenta',
    etapas: TIMP_ETAPAS
  },
  {
    slug: 'imprenta',
    sectorName: 'Taller Mecánico',
    taskStatus: 'imprenta',
    etapas: IMP_DIG_ETAPAS
  },
  {
    slug: 'metalurgica',
    sectorName: 'Fotos y Publicación',
    taskStatus: 'metalurgica',
    etapas: MET_ETAPAS
  }
]

export function getSectorEtapaKanbanConfigs(): SectorEtapaKanbanConfig[] {
  return CONFIGS
}

export function getSectorEtapaKanbanBySlug(slug: string): SectorEtapaKanbanConfig | null {
  return CONFIGS.find((c) => c.slug === slug) ?? null
}

export function getSectorEtapaKanbanBySectorName(sectorName: string): SectorEtapaKanbanConfig | null {
  return CONFIGS.find((c) => c.sectorName === sectorName) ?? null
}

export function sectorNameSupportsEtapaKanban(sectorName: string): boolean {
  return sectorName !== 'todos' && CONFIGS.some((c) => c.sectorName === sectorName)
}

/** Valor de etapa actual en la tarea según sector */
export function getTaskEtapaValue(task: Task, config: SectorEtapaKanbanConfig): string | null {
  switch (config.slug) {
    case 'taller-grafico':
      return task.etapaTallerGrafico?.trim() || null
    case 'instalaciones':
      return task.etapaInstalaciones?.trim() || null
    case 'taller-imprenta':
      return task.etapaTallerImprenta?.trim() || null
    case 'imprenta':
      return task.etapaImpresionDigital?.trim() || null
    case 'metalurgica':
      return task.etapaMetalurgica?.trim() || null
    default:
      return null
  }
}

/** id de columna del kanban (etapa o sin etapa) */
export function resolveEtapaColumnId(task: Task, config: SectorEtapaKanbanConfig): string {
  const raw = getTaskEtapaValue(task, config)
  if (!raw) return SIN_ETAPA_COLUMN_ID
  const known = config.etapas.some((e) => e.id === raw)
  return known ? raw : SIN_ETAPA_COLUMN_ID
}

export function filterTasksForSectorEtapaKanban(tasks: Task[], config: SectorEtapaKanbanConfig): Task[] {
  return tasks.filter(
    (t) =>
      !t.entregado &&
      t.status === config.taskStatus &&
      (t.assignedSector === config.sectorName ||
        (Array.isArray(t.sectores) && t.sectores.includes(config.sectorName)))
  )
}
