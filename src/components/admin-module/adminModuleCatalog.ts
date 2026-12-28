import type { Usuario } from '../../hooks/useAuth'
import { PLOT_CENTER_DESIGN_TOOLS } from '../../constants/plotCenterDesignTools'
import { AREAS_TALLER, enAlgunaArea, ETIQUETA_AREA, limitadoPorArea, type AreaId, type DepartamentoId } from '../../features/concesionaria/areas'
import { moduloVisible } from '../../constants/rubiaModulos'
import { areasDeRuta } from '../../utils/accesoAreas'
import { VENTAS } from '../../utils/ventasRoutes'
import { usuarioTieneAlgunRol } from '../../utils/usuarioRolesExtra'

export type AdminModuleDef = {
  id: string
  title: string
  description: string
  icon: string
  path: string
  /** Dónde aparece en los menús: un área, un departamento entero o General. */
  grupo: AreaId | DepartamentoId | 'general'
  /** Áreas que lo usan, si no alcanza con las de su dirección (utils/accesoAreas). */
  areas?: readonly AreaId[]
  /** Tener asignada el área alcanza, aunque el rol no esté en la lista. */
  porArea?: boolean
  /** Roles con acceso. 'all' = cualquier usuario staff. 'admin' = administración y gerencia. */
  roles: Usuario['rol'][] | 'all' | 'admin'
  accent: string
  /** Destacado en accesos rápidos del panel. */
  featured?: boolean
  /** Abrir en pestaña nueva (p. ej. panel admin.html). */
  openInNewTab?: boolean
  /** Acción especial en lugar de navegar. */
  action?: 'plotai' | 'backup' | 'pdf' | 'refresh'
}

export const ROLE_LABELS: Record<Usuario['rol'], string> = {
  administracion: 'Admin',
  gerencia: 'Gerencia',
  'recursos-humanos': 'RRHH',
  diseno: 'Peritaje',
  imprenta: 'Taller',
  'taller-grafico': 'Estética y lavado',
  instalaciones: 'Gestoría',
  metalurgica: 'Fotos y Publicación',
  caja: 'Caja',
  mostrador: 'Salón de ventas',
  compras: 'Compras',
  'asesor-tecnico': 'Tasador',
  presupuestos: 'Asesor comercial',
  'operario-diseno': 'Operario diseño',
  'operario-bolsa': 'Operario bolsa'
}

const ADMIN_ROLES: Usuario['rol'][] = ['administracion', 'gerencia']

export function canUserAccessModule(
  usuario: Pick<Usuario, 'nombre' | 'rol' | 'areas'> | Usuario['rol'] | null | undefined,
  module: AdminModuleDef
): boolean {
  if (!usuario) return false
  if (typeof usuario === 'string') {
    if (ADMIN_ROLES.includes(usuario)) return true
    if (module.roles === 'all') return true
    if (module.roles === 'admin') return false
    return usuarioTieneAlgunRol({ nombre: '', rol: usuario }, module.roles)
  }
  if (ADMIN_ROLES.includes(usuario.rol)) return true
  const areas = module.areas ?? areasDeRuta(module.path)
  if (areas.length && !enAlgunaArea(usuario, areas)) return false
  if (module.porArea && limitadoPorArea(usuario)) return true
  if (module.roles === 'all') return true
  if (module.roles === 'admin') return false
  return usuarioTieneAlgunRol(usuario, module.roles)
}

export function moduleRoleLabels(module: AdminModuleDef): string[] {
  if (module.roles === 'all') return ['Todos']
  if (module.roles === 'admin') return ['Admin', 'Gerencia']
  return module.roles.map((r) => ROLE_LABELS[r] ?? r)
}

export function resolveModuleNavigatePath(module: AdminModuleDef): string {
  if (module.id === 'tablero' || module.path === '/') return '/tablero'
  return module.path
}

const ROLES_TALLER: Usuario['rol'][] = ['mostrador', 'presupuestos', 'asesor-tecnico', 'caja', 'administracion', 'gerencia', 'instalaciones', 'metalurgica', 'compras']

const MODULOS: AdminModuleDef[] = [
  {
    id: 'vehiculos',
    title: 'Vehículos',
    description: 'Stock de usados, consignación y 0 km con fotos, costos y documentación',
    icon: '🚗',
    path: '/vehiculos',
    grupo: 'ventas',
    roles: 'all',
    accent: '#243064',
    featured: true
  },
  {
    id: 'operaciones',
    title: 'Operaciones',
    description: 'Reserva, permuta, financiación, documentación y entrega',
    icon: '🔑',
    path: '/operaciones',
    grupo: 'ventas',
    roles: ['mostrador', 'presupuestos', 'asesor-tecnico', 'caja', 'administracion', 'gerencia'],
    accent: '#4a62b8',
    featured: true
  },
  {
    id: 'consultas-web',
    title: 'Consultas',
    description: 'Interesados de la web, WhatsApp y salón',
    icon: '💬',
    path: '/consultas',
    grupo: 'ventas',
    roles: ['mostrador', 'presupuestos', 'asesor-tecnico', 'caja', 'administracion', 'gerencia'],
    accent: '#0ea5e9',
    featured: true
  },
  {
    id: 'tasaciones',
    title: 'Tasaciones',
    description: 'Usados que ofrecen en permuta o para vender',
    icon: '🔎',
    path: '/tasaciones',
    grupo: 'ventas',
    roles: ['presupuestos', 'asesor-tecnico', 'mostrador', 'administracion', 'gerencia'],
    accent: '#0f766e',
    featured: true
  },
  {
    id: 'taller',
    title: 'Todo el taller',
    description: 'Órdenes de trabajo, presupuestos que aprueba el cliente y seguimiento online',
    icon: '🔧',
    path: '/taller',
    grupo: 'taller',
    roles: ROLES_TALLER,
    porArea: true,
    accent: '#c2410c',
    featured: true
  },
  ...AREAS_TALLER.map(
    (area): AdminModuleDef => ({
      id: `taller-${area}`,
      title: ETIQUETA_AREA[area],
      description: `Órdenes de ${ETIQUETA_AREA[area].toLowerCase()} en el taller`,
      icon: '🔧',
      path: `/taller?area=${area}`,
      grupo: 'taller',
      areas: [area],
      roles: ROLES_TALLER,
      porArea: true,
      accent: '#c2410c'
    })
  ),
  {
    id: 'equipamiento',
    title: 'Órdenes de equipamiento',
    description: 'Accesorios: polarizado, alarmas, audio, sensores y enganches',
    icon: '🔌',
    path: '/equipamiento',
    grupo: 'equipamiento',
    roles: ROLES_TALLER,
    porArea: true,
    accent: '#0f766e',
    featured: true
  },
  {
    id: 'gestoria',
    title: 'Gestoría',
    description: 'Transferencias, informes, verificación y prendas',
    icon: '📋',
    path: '/gestoria',
    grupo: 'documentacion',
    roles: ['instalaciones', 'administracion', 'gerencia'],
    accent: '#7c3aed',
    featured: true
  },
  {
    id: 'agenda',
    title: 'Agenda',
    description: 'Pruebas de manejo, entregas y turnos del Registro',
    icon: '📆',
    path: '/agenda',
    grupo: 'ventas',
    roles: 'all',
    accent: '#b45309'
  },
  {
    id: 'financiacion',
    title: 'Financiación',
    description: 'Cuotas y anticipo según las circulares de VW, Renault y Ford',
    icon: '🧮',
    path: '/financiacion',
    grupo: 'ventas',
    roles: 'all',
    accent: '#0f766e'
  },
  {
    id: 'web-publica',
    title: 'Web pública',
    description: 'Catálogo que ven los clientes',
    icon: '🌐',
    path: '/web',
    grupo: 'marketing',
    roles: 'all',
    accent: '#13141a'
  },
  {
    id: 'tablero',
    title: 'Tablero Kanban',
    description: 'Órdenes de trabajo en columnas, drag & drop y seguimiento en vivo',
    icon: '🏁',
    path: '/tablero',
    grupo: 'taller',
    roles: 'all',
    accent: '#4a62b8',
    featured: true
  },
  {
    id: 'estadisticas',
    title: 'Estadísticas',
    description: 'Métricas y rendimiento del tablero',
    icon: '📈',
    path: '/statistics',
    grupo: 'taller',
    roles: 'admin',
    accent: '#ef4444'
  },
  {
    id: 'asesor-presupuestos',
    title: 'Cotizaciones de taller',
    description: 'Trabajos a cotizar antes de abrir la orden',
    icon: '🔧',
    path: '/asesor-presupuestos',
    grupo: 'taller',
    roles: ['asesor-tecnico', 'presupuestos', 'administracion'],
    accent: '#f59e0b'
  },
  {
    id: 'plot-design',
    title: 'Bolsa de diseño',
    description: 'Bolsa de trabajos de diseño gráfico',
    icon: '🎨',
    path: '/plot-design',
    grupo: 'marketing',
    roles: ['diseno', 'presupuestos', 'administracion', 'operario-diseno'],
    accent: '#a855f7'
  },
  {
    id: 'phi-landing',
    title: 'phi (φ)',
    description: 'Web pública Bolsa de diseño para diseñadores externos',
    icon: 'φ',
    path: 'https://phi-omega-one.vercel.app/',
    grupo: 'marketing',
    roles: 'all',
    accent: '#c026d3',
    openInNewTab: true
  },
  {
    id: 'bolsa-plot',
    title: 'Bolsa de trabajos',
    description: 'Trabajos de instalaciones y metalúrgica',
    icon: '🔩',
    path: '/bolsa-plot',
    grupo: 'taller',
    roles: ['instalaciones', 'metalurgica', 'presupuestos', 'administracion', 'operario-bolsa'],
    accent: '#6366f1'
  },
  {
    id: 'diseno',
    title: 'Dashboard Diseño',
    description: 'Panel del sector diseño gráfico',
    icon: '✏️',
    path: '/diseno/dashboard',
    grupo: 'marketing',
    roles: ['diseno', 'administracion'],
    accent: '#ec4899'
  },
  {
    id: 'plot-ai-studio',
    title: 'RubiaAI Studio',
    description: 'Herramientas creativas con Gemini: imágenes, video, chat y más',
    icon: '✨',
    path: '/diseno/plot-ai',
    grupo: 'marketing',
    roles: ['diseno', 'administracion', 'operario-diseno'],
    accent: '#4a62b8'
  },
  ...PLOT_CENTER_DESIGN_TOOLS.map(
    (tool): AdminModuleDef => ({
      id: tool.id,
      title: tool.title,
      description: tool.description,
      icon: tool.icon,
      path: tool.url,
      grupo: 'marketing',
      roles: ['diseno', 'administracion', 'operario-diseno'],
      accent: '#f97316',
      openInNewTab: true
    })
  ),
  {
    id: 'calendario',
    title: 'Calendario',
    description: 'Entregas y vencimientos de OPs',
    icon: '📅',
    path: '/calendario',
    grupo: 'taller',
    roles: 'all',
    accent: '#14b8a6'
  },
  {
    id: 'galeria',
    title: 'Galería de trabajos',
    description: 'Portfolio y referencias visuales',
    icon: '🖼️',
    path: '/galeria',
    grupo: 'marketing',
    roles: 'all',
    accent: '#d946ef'
  },
  {
    id: 'briefs',
    title: 'Briefs pendientes',
    description: 'Solicitudes de diseño por atender',
    icon: '📝',
    path: '/briefs-pendientes',
    grupo: 'marketing',
    roles: ['diseno', 'mostrador', 'administracion'],
    accent: '#f472b6'
  },
  {
    id: 'clientes',
    title: 'Clientes',
    description: 'Buscar, alta, frecuentes y cuenta corriente',
    icon: '👥',
    path: '/clientes/dashboard',
    grupo: 'ventas',
    roles: 'all',
    accent: '#1d4ed8',
    featured: true
  },
  {
    id: 'ventas',
    title: 'Ventas',
    description: 'Ventas, cobros, clientes y cuenta corriente',
    icon: '🏎️',
    path: VENTAS,
    grupo: 'ventas',
    roles: ['mostrador', 'caja', 'presupuestos', 'diseno', 'administracion', 'gerencia'],
    accent: '#6366f1',
    featured: true
  },
  {
    id: 'remitos',
    title: 'Remitos',
    description: 'Remito X con entregas parciales y saldo pendiente',
    icon: '📦',
    path: '/remitos',
    grupo: 'ventas',
    roles: ['mostrador', 'caja', 'presupuestos', 'administracion', 'gerencia'],
    accent: '#0ea5e9',
    featured: false
  },
  {
    id: 'mostrador',
    title: 'Mostrador',
    description: 'Dashboard de atención y entregas',
    icon: '🏪',
    path: '/mostrador/dashboard',
    grupo: 'ventas',
    roles: ['mostrador', 'caja', 'presupuestos', 'diseno', 'administracion', 'gerencia'],
    accent: '#3b82f6'
  },
  {
    id: 'cuenta-corriente',
    title: 'Cuenta corriente',
    description: 'Cobranzas CC, aging y perfil de clientes',
    icon: '💳',
    path: '/clientes/cuenta-corriente',
    grupo: 'contable',
    roles: ['mostrador', 'caja', 'diseno', 'administracion', 'gerencia'],
    accent: '#0ea5e9'
  },
  {
    id: 'atencion-publico',
    title: 'Atención al público',
    description: 'Cola y turnos de atención',
    icon: '🙋',
    path: '/atencion-publico',
    grupo: 'ventas',
    roles: 'all',
    accent: '#22d3ee'
  },
  {
    id: 'clientes-web',
    title: 'Portal de Clientes',
    description: 'Bandeja de mensajes, compras, pedidos y presupuestos del portal',
    icon: '🌐',
    path: '/clientes-web/bandeja',
    grupo: 'marketing',
    roles: 'admin',
    accent: '#8b5cf6'
  },
  {
    id: 'caja',
    title: 'Caja',
    description: 'Movimientos, arqueos y cierre de caja',
    icon: '💵',
    path: '/caja/dashboard/admin',
    grupo: 'contable',
    roles: ['caja', 'mostrador', 'diseno', 'administracion', 'gerencia'],
    accent: '#10b981',
    featured: true
  },
  {
    id: 'erp',
    title: 'Contable',
    description: 'Facturación, contabilidad y tesorería',
    icon: '🏭',
    path: '/erp',
    grupo: 'contable',
    roles: 'admin',
    accent: '#059669',
    featured: true
  },
  {
    id: 'codigo-barras-afip',
    title: 'Código de barras AFIP',
    description: 'Generador ITF RG 1702 para comprobantes (CAI/CAE)',
    icon: '🧾',
    path: '/generador-codigo-barras-afip',
    grupo: 'contable',
    roles: ['administracion', 'gerencia', 'mostrador', 'caja'],
    accent: '#0f766e',
    featured: true
  },
  {
    id: 'lector-barras-afip',
    title: 'Lector AFIP',
    description: 'Escanear con la cámara códigos de barras de comprobantes',
    icon: '📷',
    path: '/lector-afip/',
    grupo: 'contable',
    roles: ['administracion', 'gerencia', 'mostrador', 'caja'],
    accent: '#0369a1',
    featured: true,
    openInNewTab: true
  },
  {
    id: 'conciliacion-bancaria',
    title: 'Conciliación bancaria',
    description: 'Match de extractos y movimientos',
    icon: '🏦',
    path: '/compras/conciliacion-bancaria',
    grupo: 'contable',
    roles: ['compras', 'administracion', 'gerencia'],
    accent: '#34d399'
  },
  {
    id: 'conciliacion-mp',
    title: 'Conciliación Mercado Pago',
    description: 'Cobros MP vs. sistema',
    icon: '📱',
    path: '/compras/conciliacion-mercadopago',
    grupo: 'contable',
    roles: ['compras', 'caja', 'administracion'],
    accent: '#2dd4bf'
  },
  {
    id: 'compras',
    title: 'Compras',
    description: 'Pedidos, presupuestos y proveedores',
    icon: '🛒',
    path: '/compras/dashboard',
    grupo: 'compras',
    roles: ['compras', 'administracion'],
    accent: '#8b5cf6',
    featured: true
  },
  {
    id: 'gestion-stock',
    title: 'Gestión de stock',
    description: 'Inventario y movimientos de materiales',
    icon: '📦',
    path: '/compras/gestion-stock',
    grupo: 'compras',
    roles: ['compras', 'administracion'],
    accent: '#a78bfa'
  },
  {
    id: 'proveedores',
    title: 'Proveedores',
    description: 'Catálogo y condiciones comerciales',
    icon: '🤝',
    path: '/compras/proveedores',
    grupo: 'compras',
    roles: ['compras', 'administracion'],
    accent: '#7c3aed'
  },
  {
    id: 'rrhh',
    title: 'RRHH',
    description: 'Dashboard de recursos humanos',
    icon: '🧑‍💼',
    path: '/rrhh/dashboard',
    grupo: 'rrhh',
    roles: ['recursos-humanos', 'administracion', 'gerencia'],
    accent: '#f59e0b',
    featured: true
  },
  {
    id: 'postulaciones',
    title: 'Postulaciones',
    description: 'Ingreso y seguimiento de candidatos',
    icon: '📨',
    path: '/rrhh/postulaciones',
    grupo: 'rrhh',
    roles: ['recursos-humanos', 'administracion'],
    accent: '#fbbf24'
  },
  {
    id: 'incidencias',
    title: 'Incidencias RRHH',
    description: 'Reclamos y novedades de personal',
    icon: '⚠️',
    path: '/rrhh/incidencias',
    grupo: 'rrhh',
    roles: ['recursos-humanos', 'administracion'],
    accent: '#fcd34d'
  },
  {
    id: 'menu-diario',
    title: 'Menú diario',
    description: 'Comedor y menú del día',
    icon: '🍽️',
    path: '/menu-diario',
    grupo: 'rrhh',
    roles: 'all',
    accent: '#fde047'
  },
  {
    id: 'flota',
    title: 'Flota propia',
    description: 'Vehículos de uso interno, salidas y mantenimiento',
    icon: '🚚',
    path: '/flota',
    grupo: 'compras',
    roles: 'admin',
    accent: '#06b6d4'
  },
  {
    id: 'taller-grafico',
    title: 'Estética y lavado',
    description: 'Dashboard e inventario del taller',
    icon: '🖨️',
    path: '/taller-grafico/dashboard',
    grupo: 'taller',
    roles: ['taller-grafico', 'administracion'],
    accent: '#22d3ee'
  },
  {
    id: 'taller-imprenta-panol',
    title: 'Pañol Chapa y Pintura',
    description: 'Casilleros A–Z de entregas del taller de imprenta',
    icon: '🧰',
    path: '/taller-imprenta/panol',
    grupo: 'taller',
    roles: ['imprenta', 'administracion', 'gerencia'],
    accent: '#F472B6'
  },
  {
    id: 'metalurgica',
    title: 'Fotos y Publicación',
    description: 'Inventario y producción metalúrgica',
    icon: '🔧',
    path: '/metalurgica/inventario',
    grupo: 'marketing',
    roles: ['metalurgica', 'administracion'],
    accent: '#0891b2'
  },
  {
    id: 'impresoras',
    title: 'Impresoras',
    description: 'Estado y ocupación de equipos',
    icon: '🖨️',
    path: '/impresoras',
    grupo: 'marketing',
    roles: ['taller-grafico', 'imprenta', 'administracion'],
    accent: '#67e8f9'
  },
  {
    id: 'configuraciones',
    title: 'Configuraciones',
    description: 'Todo lo configurable de Rubia Motors en un solo lugar',
    icon: '⚙️',
    path: '/erp/admin/configuracion',
    grupo: 'general',
    roles: 'admin',
    accent: '#10b981'
  },
  {
    id: 'usuarios',
    title: 'Usuarios',
    description: 'Gestión de cuentas y roles del sistema',
    icon: '👥',
    path: '/usuarios',
    grupo: 'general',
    roles: 'admin',
    accent: '#f43f5e'
  },
  {
    id: 'actividad-usuarios',
    title: 'Actividad de usuarios',
    description: 'Quién abrió Rubia Motors, dispositivo, horario y pantallas visitadas',
    icon: '📡',
    path: '/admin/actividad-usuarios',
    grupo: 'general',
    roles: 'admin',
    accent: '#fb7185',
    featured: true
  },
  {
    id: 'reportes-admin',
    title: 'Estadísticas',
    description: 'Informes y métricas del tablero',
    icon: '📊',
    path: '/statistics',
    grupo: 'general',
    roles: 'admin',
    accent: '#e11d48'
  },
  {
    id: 'op-eliminadas',
    title: 'OPs eliminadas',
    description: 'Auditoría y restauración de fichas',
    icon: '🗑️',
    path: '/op-eliminadas',
    grupo: 'general',
    roles: 'admin',
    accent: '#be123c'
  },
  {
    id: 'manual-usuario',
    title: 'Manual de usuario',
    description: 'Guía actualizada de Rubia Motors con índice y búsqueda',
    icon: '📖',
    path: '/manual',
    grupo: 'general',
    roles: 'all',
    accent: '#f59e0b',
    featured: true
  },
  {
    id: 'plotai',
    title: 'RubiaAI',
    description: 'Asistente inteligente con contexto del tablero',
    icon: '🤖',
    path: '#plotai',
    grupo: 'general',
    roles: 'all',
    accent: '#a855f7',
    action: 'plotai',
    featured: true
  },
  {
    id: 'chat',
    title: 'Chat interno',
    description: 'Mensajería entre sectores',
    icon: '💬',
    path: '/chat',
    grupo: 'general',
    roles: 'all',
    accent: '#818cf8'
  },
  {
    id: 'mensajeria',
    title: 'Mensajería',
    description: 'Comunicaciones y notificaciones',
    icon: '📧',
    path: '/mensajeria',
    grupo: 'general',
    roles: 'all',
    accent: '#6366f1'
  },
  {
    id: 'protocolos',
    title: 'Protocolos',
    description: 'Bases y procedimientos operativos',
    icon: '📚',
    path: '/protocolos-bases',
    grupo: 'general',
    roles: 'all',
    accent: '#94a3b8'
  },
  {
    id: 'panel-ejecutivo',
    title: 'Panel ejecutivo',
    description: 'Resumen gerencial (admin.html)',
    icon: '📈',
    path: '/admin.html',
    grupo: 'general',
    roles: 'admin',
    accent: '#f97316',
    openInNewTab: true
  },
  {
    id: 'backup',
    title: 'Backup JSON',
    description: 'Exportar órdenes, historial y usuarios',
    icon: '💾',
    path: '#backup',
    grupo: 'general',
    roles: 'admin',
    accent: '#34d399',
    action: 'backup'
  },
  {
    id: 'fichas-pdf',
    title: 'Fichas activas PDF',
    description: 'Exportar tablero Kanban a PDF',
    icon: '📑',
    path: '#pdf',
    grupo: 'general',
    roles: 'admin',
    accent: '#fb7185',
    action: 'pdf'
  }
]

export const ADMIN_MODULE_CATALOG: AdminModuleDef[] = MODULOS.filter(moduloVisible)
