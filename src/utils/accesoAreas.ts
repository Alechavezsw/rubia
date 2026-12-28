import { AREAS_ORDEN, AREAS_TALLER, enAlgunaArea, limitadoPorArea, type AreaId, type Quien } from '../features/concesionaria/areas'

/** Lo comparten los equipos que preparan, venden y entregan autos. */
const OPERATIVAS: AreaId[] = ['ventas', 'marketing', 'documentacion', ...AREAS_ORDEN]

/**
 * Áreas que usan cada pantalla; vale la dirección más larga que coincida. Lo que no está acá lo abre
 * todo el equipo: chat, agenda personal, recibos, permisos, manual. Una pantalla nueva de un área se agrega acá.
 */
const AREAS_POR_RUTA: Record<string, readonly AreaId[]> = {
  '/vehiculos': ['ventas', 'marketing', 'documentacion'],
  '/operaciones': ['ventas', 'documentacion'],
  '/consultas': ['ventas', 'marketing'],
  '/tasaciones': ['ventas'],
  '/financiacion': ['ventas'],
  '/agenda': ['ventas', 'documentacion'],
  '/gestoria': ['documentacion'],
  '/clientes': ['ventas', 'contable'],
  '/clientes-web': ['ventas', 'marketing'],
  '/ventas': ['ventas', 'contable'],
  '/crm-ventas': ['ventas', 'contable'],
  '/remitos': ['ventas', 'contable'],
  '/mostrador': ['ventas', 'contable'],
  '/atencion-publico': ['ventas'],
  '/caja': ['contable', 'ventas'],
  '/erp': ['contable'],
  '/erp/facturas': ['contable', 'ventas'],
  '/compras': ['compras'],
  // Pedir materiales es de todos.
  '/compras/crear-pedido': [],
  '/compras/conciliacion-bancaria': ['contable', 'compras'],
  '/compras/conciliacion-mercadopago': ['contable', 'compras'],
  '/rrhh': ['rrhh'],
  '/taller': AREAS_TALLER,
  '/equipamiento': ['equipamiento'],
  '/asesor-presupuestos': ['ventas', ...AREAS_ORDEN],
  '/tablero': OPERATIVAS,
  '/calendario': OPERATIVAS,
  '/statistics': OPERATIVAS,
  '/kanban-etapas': OPERATIVAS,
  '/taller-grafico': OPERATIVAS,
  '/taller-imprenta': OPERATIVAS,
  '/metalurgica': OPERATIVAS,
  '/impresoras': OPERATIVAS
}
const RUTAS = Object.keys(AREAS_POR_RUTA).sort((a, b) => b.length - a.length)

/** Áreas que usan la pantalla. Vacío: la abre todo el equipo. */
export function areasDeRuta(direccion: string): readonly AreaId[] {
  const ruta = direccion.split(/[?#]/)[0].toLowerCase().replace(/\/{2,}/g, '/')
  const clave = RUTAS.find((r) => ruta === r || ruta.startsWith(`${r}/`))
  return clave ? AREAS_POR_RUTA[clave] : []
}

export function rutaPermitida(q: Quien, direccion: string): boolean {
  const areas = areasDeRuta(direccion)
  return !areas.length || enAlgunaArea(q, areas)
}

const INICIO_DE: Record<AreaId, string> = {
  ventas: '/vehiculos',
  marketing: '/vehiculos',
  documentacion: '/gestoria',
  contable: '/caja/dashboard',
  rrhh: '/rrhh/dashboard',
  compras: '/compras/dashboard',
  'chapa-pintura': '/taller',
  mecanica: '/taller',
  lavadero: '/taller',
  detailing: '/taller',
  equipamiento: '/equipamiento'
}
/** Primera pantalla de quien tiene áreas asignadas; null si no tiene límite. */
export const inicioPorArea = (q: Quien): string | null => (limitadoPorArea(q) ? INICIO_DE[q.areas![0]] : null)
