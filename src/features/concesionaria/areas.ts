/**
 * Organización de la empresa: departamentos y sus áreas. La usan la app y el servidor
 * (copia idéntica en api/_lib/concesionaria). Los ids también están en supabase/010_areas.sql.
 */
export const DEPARTAMENTOS = [
  {
    id: 'comercial', label: 'Comercial',
    areas: [{ id: 'ventas', label: 'Ventas' }, { id: 'marketing', label: 'Marketing' }, { id: 'documentacion', label: 'Documentación' }]
  },
  {
    id: 'administracion', label: 'Administración',
    areas: [{ id: 'contable', label: 'Contable' }, { id: 'rrhh', label: 'Recursos Humanos' }, { id: 'compras', label: 'Compras' }]
  },
  {
    id: 'taller', label: 'Taller',
    areas: [
      { id: 'chapa-pintura', label: 'Chapa y pintura' }, { id: 'mecanica', label: 'Mecánica' }, { id: 'lavadero', label: 'Lavadero' },
      { id: 'detailing', label: 'Detailing' }
    ]
  },
  // Sin áreas propias: el departamento es su única área.
  { id: 'equipamiento', label: 'Equipamiento', areas: [{ id: 'equipamiento', label: 'Equipamiento' }] }
] as const

export type DepartamentoId = (typeof DEPARTAMENTOS)[number]['id']
export type AreaId = (typeof DEPARTAMENTOS)[number]['areas'][number]['id']

export const AREAS_TALLER = ['chapa-pintura', 'mecanica', 'lavadero', 'detailing'] as const
/** Áreas que trabajan con órdenes. */
export const AREAS_ORDEN = [...AREAS_TALLER, 'equipamiento'] as const
export type AreaOrden = (typeof AREAS_ORDEN)[number]
export const AREA_INICIAL: AreaOrden = 'mecanica'

export const AREAS: AreaId[] = DEPARTAMENTOS.flatMap((d) => d.areas.map((a) => a.id))
export const ETIQUETA_AREA = Object.fromEntries(DEPARTAMENTOS.flatMap((d) => d.areas.map((a) => [a.id, a.label]))) as Record<AreaId, string>

export const esAreaOrden = (x: unknown): x is AreaOrden => (AREAS_ORDEN as readonly unknown[]).includes(x)
/** Deja solo áreas conocidas, sin repetir y en el orden de la empresa. */
export const areasValidas = (x: unknown): AreaId[] => (Array.isArray(x) ? AREAS.filter((a) => x.includes(a)) : [])

/** Quien pide: el rol dice qué puede hacer; las áreas, en qué parte de la empresa. */
export type Quien = { rol: string; areas?: readonly AreaId[] }

/** Sin áreas asignadas no hay límite (vale solo el rol). Gerencia y administración ven todo siempre. */
export const limitadoPorArea = (q: Quien): boolean => !!q.areas?.length && q.rol !== 'gerencia' && q.rol !== 'administracion'
export const enAlgunaArea = (q: Quien, areas: readonly AreaId[]): boolean => !limitadoPorArea(q) || areas.some((a) => q.areas!.includes(a))
/** Áreas de órdenes que la persona puede ver. */
export const areasOrdenDe = (q: Quien): AreaOrden[] => AREAS_ORDEN.filter((a) => enAlgunaArea(q, [a]))
