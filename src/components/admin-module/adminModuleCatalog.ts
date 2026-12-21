import type { Usuario } from '../../hooks/useAuth'
import { PLOT_CENTER_DESIGN_TOOLS } from '../../constants/plotCenterDesignTools'
import { moduloVisible } from '../../constants/rubiaModulos'
import { VENTAS } from '../../utils/ventasRoutes'
import { usuarioTieneAlgunRol } from '../../utils/usuarioRolesExtra'

export type AdminModuleCategory =
  | 'concesionaria'
  | 'produccion'
  | 'ventas'
  | 'finanzas'
  | 'compras'
  | 'rrhh'
  | 'logistica'
  | 'sistemas'

export type AdminModuleDef = {
  id: string
  title: string
  description: string
  icon: string
  path: string
  category: AdminModuleCategory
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

export const CATEGORY_META: Record<
  AdminModuleCategory,
  { label: string; color: string; description: string }
> = {
  concesionaria: {
    label: 'Concesionaria',
    color: '#243064',
    description: 'Stock de vehículos, operaciones, tasaciones y gestoría'
  },
  produccion: {
    label: 'Preparación de unidades',
    color: '#4a62b8',
    description: 'Tablero de taller, estética y publicación'
  },
  ventas: {
    label: 'Ventas',
    color: '#6366f1',
    description: 'Ventas, cobros, clientes y cuenta corriente'
  },
  finanzas: {
    label: 'Finanzas & Caja',
    color: '#10b981',
    description: 'Caja, ERP, conciliaciones y tesorería'
  },
  compras: {
    label: 'Compras & Stock',
    color: '#8b5cf6',
    description: 'Pedidos, proveedores e inventario'
  },
  rrhh: {
    label: 'Recursos Humanos',
    color: '#f59e0b',
    description: 'Personal, incidencias y capacitaciones'
  },
  logistica: {
    label: 'Logística',
    color: '#06b6d4',
    description: 'Flota propia e inventarios'
  },
  sistemas: {
    label: 'Administración & Sistemas',
    color: '#f43f5e',
    description: 'Usuarios, reportes, herramientas y configuración'
  }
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
  usuario: Pick<Usuario, 'nombre' | 'rol'> | Usuario['rol'] | null | undefined,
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

const MODULOS: AdminModuleDef[] = [
  {
    id: 'vehiculos',
    title: 'Vehículos',
    description: 'Stock de usados, consignación y 0 km con fotos, costos y documentación',
    icon: '🚗',
    path: '/vehiculos',
    category: 'concesionaria',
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
    category: 'concesionaria',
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
    category: 'concesionaria',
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
    category: 'concesionaria',
    roles: ['presupuestos', 'asesor-tecnico', 'mostrador', 'administracion', 'gerencia'],
    accent: '#0f766e',
    featured: true
  },
  {
    id: 'taller',
    title: 'Taller',
    description: 'Órdenes de trabajo, presupuestos que aprueba el cliente y seguimiento online',
    icon: '🔧',
    path: '/taller',
    category: 'concesionaria',
    roles: ['mostrador', 'presupuestos', 'asesor-tecnico', 'caja', 'administracion', 'gerencia', 'instalaciones', 'metalurgica', 'compras'],
    accent: '#c2410c',
    featured: true
  },
  {
    id: 'gestoria',
    title: 'Gestoría',
    description: 'Transferencias, informes, verificación y prendas',
    icon: '📋',
    path: '/gestoria',
    category: 'concesionaria',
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
    category: 'concesionaria',
    roles: 'all',
    accent: '#b45309'
  },
  {
    id: 'financiacion',
    title: 'Financiación',
    description: 'Cuotas y anticipo según las circulares de VW, Renault y Ford',
    icon: '🧮',
    path: '/financiacion',
    category: 'concesionaria',
    roles: 'all',
    accent: '#0f766e'
  },
  {
    id: 'web-publica',
    title: 'Web pública',
    description: 'Catálogo que ven los clientes',
    icon: '🌐',
    path: '/web',
    category: 'concesionaria',
    roles: 'all',
    accent: '#13141a'
  },
  {
    id: 'tablero',
    title: 'Tablero Kanban',
    description: 'Órdenes de trabajo en columnas, drag & drop y seguimiento en vivo',
    icon: '🏁',
    path: '/tablero',
    category: 'produccion',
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
    category: 'produccion',
    roles: 'admin',
    accent: '#ef4444'
  },
  {
    id: 'asesor-presupuestos',
    title: 'Cotizaciones de taller',
    description: 'Trabajos a cotizar antes de abrir la orden',
    icon: '🔧',
    path: '/asesor-presupuestos',
    category: 'produccion',
    roles: ['asesor-tecnico', 'presupuestos', 'administracion'],
    accent: '#f59e0b'
  },
  {
    id: 'plot-design',
    title: 'Bolsa de diseño',
    description: 'Bolsa de trabajos de diseño gráfico',
    icon: '🎨',
    path: '/plot-design',
    category: 'produccion',
    roles: ['diseno', 'presupuestos', 'administracion', 'operario-diseno'],
    accent: '#a855f7'
  },
  {
    id: 'phi-landing',
    title: 'phi (φ)',
    description: 'Web pública Bolsa de diseño para diseñadores externos',
    icon: 'φ',
    path: 'https://phi-omega-one.vercel.app/',
    category: 'produccion',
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
    category: 'produccion',
    roles: ['instalaciones', 'metalurgica', 'presupuestos', 'administracion', 'operario-bolsa'],
    accent: '#6366f1'
  },
  {
    id: 'diseno',
    title: 'Dashboard Diseño',
    description: 'Panel del sector diseño gráfico',
    icon: '✏️',
    path: '/diseno/dashboard',
    category: 'produccion',
    roles: ['diseno', 'administracion'],
    accent: '#ec4899'
  },
  {
    id: 'plot-ai-studio',
    title: 'RubiaAI Studio',
    description: 'Herramientas creativas con Gemini: imágenes, video, chat y más',
    icon: '✨',
    path: '/diseno/plot-ai',
    category: 'produccion',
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
      category: 'produccion',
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
    category: 'produccion',
    roles: 'all',
    accent: '#14b8a6'
  },
  {
    id: 'galeria',
    title: 'Galería de trabajos',
    description: 'Portfolio y referencias visuales',
    icon: '🖼️',
    path: '/galeria',
    category: 'produccion',
    roles: 'all',
    accent: '#d946ef'
  },
  {
    id: 'briefs',
    title: 'Briefs pendientes',
    description: 'Solicitudes de diseño por atender',
    icon: '📝',
    path: '/briefs-pendientes',
    category: 'produccion',
    roles: ['diseno', 'mostrador', 'administracion'],
    accent: '#f472b6'
  },
  {
    id: 'clientes',
    title: 'Clientes',
    description: 'Buscar, alta, frecuentes y cuenta corriente',
    icon: '👥',
    path: '/clientes/dashboard',
    category: 'ventas',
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
    category: 'ventas',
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
    category: 'ventas',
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
    category: 'ventas',
    roles: ['mostrador', 'caja', 'presupuestos', 'diseno', 'administracion', 'gerencia'],
    accent: '#3b82f6'
  },
  {
    id: 'cuenta-corriente',
    title: 'Cuenta corriente',
    description: 'Cobranzas CC, aging y perfil de clientes',
    icon: '💳',
    path: '/clientes/cuenta-corriente',
    category: 'ventas',
    roles: ['mostrador', 'caja', 'diseno', 'administracion', 'gerencia'],
    accent: '#0ea5e9'
  },
  {
    id: 'atencion-publico',
    title: 'Atención al público',
    description: 'Cola y turnos de atención',
    icon: '🙋',
    path: '/atencion-publico',
    category: 'ventas',
    roles: 'all',
    accent: '#22d3ee'
  },
  {
    id: 'clientes-web',
    title: 'Portal de Clientes',
    description: 'Bandeja de mensajes, compras, pedidos y presupuestos del portal',
    icon: '🌐',
    path: '/clientes-web/bandeja',
    category: 'ventas',
    roles: 'admin',
    accent: '#8b5cf6'
  },
  {
    id: 'caja',
    title: 'Caja',
    description: 'Movimientos, arqueos y cierre de caja',
    icon: '💵',
    path: '/caja/dashboard/admin',
    category: 'finanzas',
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
    category: 'finanzas',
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
    category: 'finanzas',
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
    category: 'finanzas',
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
    category: 'finanzas',
    roles: ['compras', 'administracion', 'gerencia'],
    accent: '#34d399'
  },
  {
    id: 'conciliacion-mp',
    title: 'Conciliación Mercado Pago',
    description: 'Cobros MP vs. sistema',
    icon: '📱',
    path: '/compras/conciliacion-mercadopago',
    category: 'finanzas',
    roles: ['compras', 'caja', 'administracion'],
    accent: '#2dd4bf'
  },
  {
    id: 'compras',
    title: 'Compras',
    description: 'Pedidos, presupuestos y proveedores',
    icon: '🛒',
    path: '/compras/dashboard',
    category: 'compras',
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
    category: 'compras',
    roles: ['compras', 'administracion'],
    accent: '#a78bfa'
  },
  {
    id: 'proveedores',
    title: 'Proveedores',
    description: 'Catálogo y condiciones comerciales',
    icon: '🤝',
    path: '/compras/proveedores',
    category: 'compras',
    roles: ['compras', 'administracion'],
    accent: '#7c3aed'
  },
  {
    id: 'rrhh',
    title: 'RRHH',
    description: 'Dashboard de recursos humanos',
    icon: '🧑‍💼',
    path: '/rrhh/dashboard',
    category: 'rrhh',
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
    category: 'rrhh',
    roles: ['recursos-humanos', 'administracion'],
    accent: '#fbbf24'
  },
  {
    id: 'incidencias',
    title: 'Incidencias RRHH',
    description: 'Reclamos y novedades de personal',
    icon: '⚠️',
    path: '/rrhh/incidencias',
    category: 'rrhh',
    roles: ['recursos-humanos', 'administracion'],
    accent: '#fcd34d'
  },
  {
    id: 'menu-diario',
    title: 'Menú diario',
    description: 'Comedor y menú del día',
    icon: '🍽️',
    path: '/menu-diario',
    category: 'rrhh',
    roles: 'all',
    accent: '#fde047'
  },
  {
    id: 'flota',
    title: 'Flota propia',
    description: 'Vehículos de uso interno, salidas y mantenimiento',
    icon: '🚚',
    path: '/flota',
    category: 'logistica',
    roles: 'admin',
    accent: '#06b6d4'
  },
  {
    id: 'taller-grafico',
    title: 'Estética y lavado',
    description: 'Dashboard e inventario del taller',
    icon: '🖨️',
    path: '/taller-grafico/dashboard',
    category: 'logistica',
    roles: ['taller-grafico', 'administracion'],
    accent: '#22d3ee'
  },
  {
    id: 'taller-imprenta-panol',
    title: 'Pañol Chapa y Pintura',
    description: 'Casilleros A–Z de entregas del taller de imprenta',
    icon: '🧰',
    path: '/taller-imprenta/panol',
    category: 'logistica',
    roles: ['imprenta', 'administracion', 'gerencia'],
    accent: '#F472B6'
  },
  {
    id: 'metalurgica',
    title: 'Fotos y Publicación',
    description: 'Inventario y producción metalúrgica',
    icon: '🔧',
    path: '/metalurgica/inventario',
    category: 'logistica',
    roles: ['metalurgica', 'administracion'],
    accent: '#0891b2'
  },
  {
    id: 'impresoras',
    title: 'Impresoras',
    description: 'Estado y ocupación de equipos',
    icon: '🖨️',
    path: '/impresoras',
    category: 'logistica',
    roles: ['taller-grafico', 'imprenta', 'administracion'],
    accent: '#67e8f9'
  },
  {
    id: 'configuraciones',
    title: 'Configuraciones',
    description: 'Todo lo configurable de Rubia Motors en un solo lugar',
    icon: '⚙️',
    path: '/erp/admin/configuracion',
    category: 'sistemas',
    roles: 'admin',
    accent: '#10b981'
  },
  {
    id: 'usuarios',
    title: 'Usuarios',
    description: 'Gestión de cuentas y roles del sistema',
    icon: '👥',
    path: '/usuarios',
    category: 'sistemas',
    roles: 'admin',
    accent: '#f43f5e'
  },
  {
    id: 'actividad-usuarios',
    title: 'Actividad de usuarios',
    description: 'Quién abrió Rubia Motors, dispositivo, horario y pantallas visitadas',
    icon: '📡',
    path: '/admin/actividad-usuarios',
    category: 'sistemas',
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
    category: 'sistemas',
    roles: 'admin',
    accent: '#e11d48'
  },
  {
    id: 'op-eliminadas',
    title: 'OPs eliminadas',
    description: 'Auditoría y restauración de fichas',
    icon: '🗑️',
    path: '/op-eliminadas',
    category: 'sistemas',
    roles: 'admin',
    accent: '#be123c'
  },
  {
    id: 'manual-usuario',
    title: 'Manual de usuario',
    description: 'Guía actualizada de Rubia Motors con índice y búsqueda',
    icon: '📖',
    path: '/manual',
    category: 'sistemas',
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
    category: 'sistemas',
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
    category: 'sistemas',
    roles: 'all',
    accent: '#818cf8'
  },
  {
    id: 'mensajeria',
    title: 'Mensajería',
    description: 'Comunicaciones y notificaciones',
    icon: '📧',
    path: '/mensajeria',
    category: 'sistemas',
    roles: 'all',
    accent: '#6366f1'
  },
  {
    id: 'protocolos',
    title: 'Protocolos',
    description: 'Bases y procedimientos operativos',
    icon: '📚',
    path: '/protocolos-bases',
    category: 'sistemas',
    roles: 'all',
    accent: '#94a3b8'
  },
  {
    id: 'panel-ejecutivo',
    title: 'Panel ejecutivo',
    description: 'Resumen gerencial (admin.html)',
    icon: '📈',
    path: '/admin.html',
    category: 'sistemas',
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
    category: 'sistemas',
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
    category: 'sistemas',
    roles: 'admin',
    accent: '#fb7185',
    action: 'pdf'
  }
]

export const ADMIN_MODULE_CATALOG: AdminModuleDef[] = MODULOS.filter(moduloVisible)
