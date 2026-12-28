import { DEPARTAMENTOS } from '../../features/concesionaria/areas'
import type { AdminModuleDef } from './adminModuleCatalog'

export type SubgrupoModulos = { id: string; titulo: string | null; items: AdminModuleDef[] }
export type GrupoModulos = { id: string; titulo: string; subgrupos: SubgrupoModulos[] }

/** Los módulos por departamento y área, en el orden de la empresa. Lo que es de todos queda al final, en General. */
export function agruparModulos(modulos: AdminModuleDef[]): GrupoModulos[] {
  const de = (grupo: string) => modulos.filter((m) => m.grupo === grupo)
  const grupos: GrupoModulos[] = DEPARTAMENTOS.map((d) => ({
    id: d.id,
    titulo: d.label,
    subgrupos: [
      { id: d.id, titulo: null, items: de(d.id) },
      ...d.areas.filter((a) => a.id !== d.id).map((a) => ({ id: a.id, titulo: a.label, items: de(a.id) }))
    ]
  }))
  grupos.push({ id: 'general', titulo: 'General', subgrupos: [{ id: 'general', titulo: null, items: de('general') }] })
  return grupos.map((g) => ({ ...g, subgrupos: g.subgrupos.filter((s) => s.items.length) })).filter((g) => g.subgrupos.length)
}

/**
 * Cuántas de las cuatro columnas del Inicio ocupa un área. Todos los departamentos comparten la grilla,
 * así los módulos quedan alineados de arriba a abajo.
 */
export const anchoArea = (modulos: number, areas: number): 1 | 2 | 3 | 4 => (areas === 1 ? 4 : modulos > 6 ? 3 : modulos > 4 ? 2 : 1)
