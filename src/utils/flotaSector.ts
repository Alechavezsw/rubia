/** Etiqueta de sector para formulario de flota según rol del usuario logueado. */
const ROL_A_SECTOR: Record<string, string> = {
  administracion: 'Administración',
  gerencia: 'Gerencia',
  'recursos-humanos': 'Recursos Humanos',
  diseno: 'Ingreso y Peritaje',
  imprenta: 'Chapa y Pintura',
  'taller-grafico': 'Estética y Lavado',
  instalaciones: 'Gestoría',
  metalurgica: 'Fotos y Publicación',
  caja: 'Caja',
  mostrador: 'Mostrador',
  compras: 'Compras',
  'visitas-a-coordinar': 'Visitas a coordinar',
  'asesor-tecnico': 'Asesor Técnico',
  presupuestos: 'Presupuestos'
}

export function sectorDesdeRolUsuario(rol?: string | null): string {
  if (!rol) return ''
  return ROL_A_SECTOR[rol] ?? ''
}
