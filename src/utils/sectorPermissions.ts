// Mapeo de roles a sectores permitidos (libro de actas, permisos por sector)
const TODOS_LOS_SECTORES = [
  'Ingreso y Peritaje',
  'Chapa y Pintura',
  'Estética y Lavado',
  'Mostrador',
  'Caja',
  'Gestoría',
  'Fotos y Publicación',
  'Asesor Técnico',
  'Presupuestos',
  'Recursos Humanos'
]

export const ROL_TO_SECTORES: Record<string, string[]> = {
  'diseno': ['Ingreso y Peritaje', 'Mostrador'],
  'imprenta': ['Chapa y Pintura', 'Mostrador'],
  'taller-grafico': ['Estética y Lavado', 'Mostrador'],
  'mostrador': ['Mostrador'],
  'caja': ['Caja'],
  'instalaciones': ['Gestoría'],
  'metalurgica': ['Fotos y Publicación'],
  'asesor-tecnico': ['Asesor Técnico'],
  'presupuestos': ['Presupuestos'],
  'compras': [],
  'recursos-humanos': ['Recursos Humanos'],
  'administracion': TODOS_LOS_SECTORES,
  'gerencia': TODOS_LOS_SECTORES
}

/**
 * Verifica si un usuario puede acceder a un sector específico
 */
export function canAccessSector(rol: string | undefined, sectorNombre: string): boolean {
  if (!rol) return false
  
  // Administradores y gerencia pueden acceder a todos
  if (rol === 'administracion' || rol === 'gerencia') {
    return true
  }
  
  // Verificar si el rol tiene acceso al sector
  const sectoresPermitidos = ROL_TO_SECTORES[rol] || []
  return sectoresPermitidos.includes(sectorNombre)
}

/**
 * Obtiene los sectores permitidos para un rol
 */
export function getSectoresPermitidos(rol: string | undefined): string[] {
  if (!rol) return []
  
  // Administradores y gerencia pueden acceder a todos
  if (rol === 'administracion' || rol === 'gerencia') {
    return TODOS_LOS_SECTORES
  }
  
  return ROL_TO_SECTORES[rol] || []
}

