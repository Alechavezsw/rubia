import type { Usuario } from '../hooks/useAuth'
import { canVerActividadesOperarios } from '../features/work-pool/workPoolOperarioNotas'
import { OPERARIO_EXTERNO_DASHBOARD } from '../features/work-pool/workPoolOperarioExterno'
import { CLIENTES_CUENTA_CORRIENTE, CLIENTES_DASHBOARD } from './clientesRoutes'
import { moduloVisible } from '../constants/rubiaModulos'
import { VENTAS, ventasNuevaVenta } from './ventasRoutes'

export type HeaderQuickNavItem = {
  id: string
  label: string
  icon: string
  href?: string
  /** Enlace externo (abre en pestaña nueva). */
  external?: boolean
  onClick?: () => void
  title?: string
  badge?: number
}

type BuildHeaderQuickNavCtx = {
  usuario: Usuario | null
  isAdmin: boolean
  canAccessMostradorViews: boolean
  canAccessAsesorPresupuestos: boolean
  canAccessAtencionPublico: boolean
  canManageCompras: boolean
  canManageCaja: boolean
  canManageRecursosHumanos: boolean
  canManageWorkPool: boolean
  onNavigateToStats?: () => void
  onNavigateToMostrador?: () => void
  onNavigateToCompras?: () => void
  onNavigateToCaja?: () => void
  onNavigateToDiseno?: () => void
  onNavigateToRecursosHumanos?: () => void
  onNavigateToAsesorPresupuestos?: () => void
  onNavigateToAtencionPublico?: () => void
  onNavigateToFlota?: () => void
  onNavigateToERP?: () => void
  onOpenPermisos?: () => void
  onSolicitarProductos?: () => void
}

/** Botones visibles en el header según el rol (dashboard propio + menú diario + flota). */
export function buildHeaderQuickNavItems(ctx: BuildHeaderQuickNavCtx): HeaderQuickNavItem[] {
  const { usuario } = ctx
  if (!usuario) return []

  const items: HeaderQuickNavItem[] = []
  const rol = usuario.rol

  const push = (item: HeaderQuickNavItem) => {
    if (!items.some((i) => i.id === item.id)) items.push(item)
  }

  const pushAccionesMostrador = () => {
    if (ctx.canAccessMostradorViews && ctx.onNavigateToMostrador) {
      push({
        id: 'dashboard-mostrador',
        label: 'Mostrador',
        icon: '📋',
        onClick: ctx.onNavigateToMostrador,
        title: 'Dashboard Mostrador'
      })
    }
    if (ctx.canManageCaja && ctx.onNavigateToCaja) {
      push({
        id: 'dashboard-caja',
        label: 'Caja',
        icon: '💰',
        onClick: ctx.onNavigateToCaja,
        title: 'Arqueo, cierre de turno y movimientos propios'
      })
    }
    push({
      id: 'venta-rapida',
      label: 'Venta',
      icon: '💰',
      href: ventasNuevaVenta(),
      title: 'Venta rápida'
    })
    push({
      id: 'cuenta-corriente',
      label: 'CC',
      icon: '📒',
      href: CLIENTES_CUENTA_CORRIENTE,
      title: 'Cuenta corriente'
    })
    push({
      id: 'clientes-consulta',
      label: 'Clientes',
      icon: '👥',
      href: CLIENTES_DASHBOARD,
      title: 'Clientes'
    })
    push({
      id: 'facturas-taller',
      label: 'Facturar',
      icon: '📄',
      href: '/erp/facturas/nueva',
      title: 'Emitir factura AFIP'
    })
    push({
      id: 'codigo-barras-afip',
      label: 'Barras AFIP',
      icon: '🧾',
      href: '/generador-codigo-barras-afip',
      title: 'Generar código de barras AFIP (RG 1702)'
    })
    push({
      id: 'lector-barras-afip',
      label: 'Lector AFIP',
      icon: '📷',
      href: '/lector-afip/',
      external: true,
      title: 'Leer código de barras AFIP con la cámara'
    })
    push({
      id: 'presupuesto-venta',
      label: 'Presupuesto',
      icon: '📑',
      href: `${VENTAS}?tab=presupuestos`,
      title: 'Presupuestos de venta'
    })
    push({
      id: 'ventas',
      label: 'Ventas',
      icon: '🧾',
      href: VENTAS,
      title: 'Listado de ventas'
    })
    push({
      id: 'ficha-nueva',
      label: '+ Ficha',
      icon: '➕',
      href: '/tablero',
      title: 'Ir al tablero para cargar una ficha'
    })
  }

  if (rol === 'operario-diseno') {
    push({
      id: 'plot-design-externo',
      label: 'Mi panel',
      icon: '🎨',
      href: OPERARIO_EXTERNO_DASHBOARD.diseno,
      title: 'Panel operario externo — Bolsa de diseño'
    })
    return items
  }

  if (rol === 'operario-bolsa') {
    push({
      id: 'bolsa-plot-externo',
      label: 'Mi panel',
      icon: '🧰',
      href: OPERARIO_EXTERNO_DASHBOARD.bolsa,
      title: 'Panel operario externo — Bolsa de trabajos'
    })
    return items
  }

  // ——— Dashboard / módulo principal del rol ———
  switch (rol) {
    case 'recursos-humanos':
      if (ctx.canManageRecursosHumanos && ctx.onNavigateToRecursosHumanos) {
        push({
          id: 'dashboard-rrhh',
          label: 'RRHH',
          icon: '👥',
          onClick: ctx.onNavigateToRecursosHumanos,
          title: 'Dashboard Recursos Humanos'
        })
      }
      break
    case 'mostrador':
      if (ctx.canAccessMostradorViews && ctx.onNavigateToMostrador) {
        push({
          id: 'dashboard-mostrador',
          label: 'Mostrador',
          icon: '📋',
          onClick: ctx.onNavigateToMostrador,
          title: 'Dashboard Mostrador'
        })
      }
      if (ctx.canManageCaja && ctx.onNavigateToCaja) {
        push({
          id: 'dashboard-caja',
          label: 'Mi caja',
          icon: '💰',
          onClick: ctx.onNavigateToCaja,
          title: 'Arqueo, cierre de turno y movimientos propios'
        })
      }
      break
    case 'caja':
      if (ctx.canManageCaja && ctx.onNavigateToCaja) {
        push({
          id: 'dashboard-caja',
          label: 'Caja',
          icon: '💰',
          onClick: ctx.onNavigateToCaja,
          title: 'Dashboard Caja'
        })
      }
      break
    case 'presupuestos':
      if (ctx.canAccessAsesorPresupuestos && ctx.onNavigateToAsesorPresupuestos) {
        push({
          id: 'dashboard-dt',
          label: 'DT',
          icon: '📐',
          onClick: ctx.onNavigateToAsesorPresupuestos,
          title: 'Asesor técnico / presupuestos'
        })
      }
      if (ctx.canManageWorkPool) {
        push({
          id: 'plot-design-admin',
          label: 'Bolsa de diseño',
          icon: '🎨',
          href: '/plot-design',
          title: 'Admin Bolsa de diseño — diseñadores y bolsa creativa'
        })
        push({
          id: 'bolsa-plot-admin',
          label: 'Bolsa de trabajos',
          icon: '🧰',
          href: '/bolsa-plot',
          title: 'Admin Bolsa de trabajos — instalaciones y metalúrgica'
        })
      }
      if (!ctx.canAccessAsesorPresupuestos && ctx.canAccessMostradorViews && ctx.onNavigateToMostrador) {
        push({
          id: 'dashboard-mostrador',
          label: 'Mostrador',
          icon: '📋',
          onClick: ctx.onNavigateToMostrador,
          title: 'Dashboard Mostrador'
        })
      }
      break
    case 'compras':
      if (ctx.canManageCompras && ctx.onNavigateToCompras) {
        push({
          id: 'dashboard-compras',
          label: 'Compras',
          icon: '🛒',
          onClick: ctx.onNavigateToCompras,
          title: 'Dashboard Compras'
        })
      }
      break
    case 'diseno':
      if (ctx.onNavigateToDiseno) {
        push({
          id: 'dashboard-diseno',
          label: 'Diseño',
          icon: '🎨',
          onClick: ctx.onNavigateToDiseno,
          title: 'Dashboard Diseño'
        })
      }
      push({
        id: 'plot-design',
        label: 'Bolsa de diseño',
        icon: '🎨',
        href: '/plot-design',
        title: 'Bolsa y trabajos de diseño'
      })
      push({
        id: 'plot-ai-studio',
        label: 'Plot AI',
        icon: '✨',
        href: '/diseno/plot-ai',
        title: 'Herramientas creativas con Gemini'
      })
      if (ctx.canAccessMostradorViews && ctx.onNavigateToMostrador) {
        push({
          id: 'dashboard-mostrador',
          label: 'Mostrador',
          icon: '📋',
          onClick: ctx.onNavigateToMostrador,
          title: 'Dashboard Mostrador'
        })
      }
      push({
        id: 'facturas-diseno',
        label: 'Facturar',
        icon: '📄',
        href: '/erp/facturas/nueva',
        title: 'Nueva factura AFIP'
      })
      if (ctx.canManageCaja && ctx.onNavigateToCaja) {
        push({
          id: 'dashboard-caja',
          label: 'Mi caja',
          icon: '💰',
          onClick: ctx.onNavigateToCaja,
          title: 'Arqueo, cierre de turno y movimientos propios'
        })
      }
      break
    case 'taller-grafico':
      push({
        id: 'dashboard-taller',
        label: 'Estética y lavado',
        icon: '🧩',
        href: '/taller-grafico/dashboard',
        title: 'Kanban Estética y Lavado'
      })
      pushAccionesMostrador()
      break
    case 'imprenta':
      push({
        id: 'dashboard-imprenta',
        label: 'Imprenta',
        icon: '🖨️',
        href: '/impresoras',
        title: 'Ocupación de impresoras'
      })
      push({
        id: 'panol-taller-imprenta',
        label: 'Pañol',
        icon: '🧰',
        href: '/taller-imprenta/panol',
        title: 'Pañol entregas Chapa y Pintura'
      })
      pushAccionesMostrador()
      break
    case 'instalaciones':
      push({
        id: 'dashboard-campo-inst',
        label: 'App campo',
        icon: '📱',
        href: '/app-campo',
        title: 'App campo Gestoría'
      })
      push({
        id: 'bolsa-plot-inst',
        label: 'Bolsa de trabajos',
        icon: '🧰',
        href: '/bolsa-plot',
        title: 'Bolsa instalaciones y metalúrgica'
      })
      break
    case 'metalurgica':
      push({
        id: 'dashboard-metalurgica',
        label: 'Fotos y Publicación',
        icon: '🔧',
        href: '/metalurgica/inventario',
        title: 'Inventario Fotos y Publicación'
      })
      push({
        id: 'bolsa-plot-metal',
        label: 'Bolsa de trabajos',
        icon: '🧰',
        href: '/bolsa-plot',
        title: 'Bolsa instalaciones y metalúrgica'
      })
      break
    case 'asesor-tecnico':
      if (ctx.canAccessAsesorPresupuestos && ctx.onNavigateToAsesorPresupuestos) {
        push({
          id: 'dashboard-dt',
          label: 'DT',
          icon: '📐',
          onClick: ctx.onNavigateToAsesorPresupuestos,
          title: 'Asesor técnico / presupuestos'
        })
      }
      break
    case 'administracion':
      push({
        id: 'panel-admin',
        label: 'Panel',
        icon: '🧭',
        href: '/inicio',
        title: 'Panel de módulos (administración)'
      })
      push({
        id: 'panol-taller-imprenta-admin',
        label: 'Pañol',
        icon: '🧰',
        href: '/taller-imprenta/panol',
        title: 'Pañol entregas Chapa y Pintura'
      })
      if (ctx.canManageWorkPool) {
        push({
          id: 'plot-design-admin',
          label: 'Bolsa de diseño',
          icon: '🎨',
          href: '/plot-design',
          title: 'Admin Bolsa de diseño — diseñadores y bolsa creativa'
        })
        push({
          id: 'bolsa-plot-admin',
          label: 'Bolsa de trabajos',
          icon: '🧰',
          href: '/bolsa-plot',
          title: 'Admin Bolsa de trabajos — instalaciones y metalúrgica'
        })
      }
      if (ctx.isAdmin && ctx.onNavigateToStats) {
        push({
          id: 'dashboard-stats',
          label: 'Estadísticas',
          icon: '📊',
          onClick: ctx.onNavigateToStats,
          title: 'Estadísticas del tablero'
        })
      }
      if (ctx.isAdmin && ctx.onNavigateToERP) {
        push({
          id: 'dashboard-erp',
          label: 'ERP',
          icon: '💼',
          onClick: ctx.onNavigateToERP,
          title: 'Sistema ERP'
        })
      }
      break
    case 'gerencia':
      push({
        id: 'panel-admin',
        label: 'Panel',
        icon: '🧭',
        href: '/inicio',
        title: 'Panel de módulos (gerencia)'
      })
      push({
        id: 'panol-taller-imprenta-gerencia',
        label: 'Pañol',
        icon: '🧰',
        href: '/taller-imprenta/panol',
        title: 'Pañol entregas Chapa y Pintura'
      })
      if (ctx.isAdmin && ctx.onNavigateToStats) {
        push({
          id: 'dashboard-stats',
          label: 'Estadísticas',
          icon: '📊',
          onClick: ctx.onNavigateToStats,
          title: 'Estadísticas del tablero'
        })
      }
      if (ctx.isAdmin && ctx.onNavigateToERP) {
        push({
          id: 'dashboard-erp',
          label: 'ERP',
          icon: '💼',
          onClick: ctx.onNavigateToERP,
          title: 'Sistema ERP'
        })
      }
      break
    default:
      break
  }

  // ——— Concesionaria: lo que todo el equipo abre a diario ———
  push({ id: 'vehiculos', label: 'Vehículos', icon: '🚗', href: '/vehiculos', title: 'Stock de usados, consignación y 0 km' })
  push({ id: 'operaciones', label: 'Operaciones', icon: '🤝', href: '/operaciones', title: 'Reservas, ventas y entregas' })
  push({ id: 'consultas-web', label: 'Consultas', icon: '💬', href: '/consultas', title: 'Consultas e interesados' })

  // ——— Accesos comunes visibles para todos los usuarios logueados ———
  push({
    id: 'clientes-consulta',
    label: 'Clientes',
    icon: '👥',
    href: '/clientes/buscar',
    title: 'Buscar clientes (todos los empleados)'
  })
  push({
    id: 'menu-diario',
    label: 'Menú diario',
    icon: '🍽️',
    href: '/menu-diario',
    title: 'Menú del día y turnos'
  })
  push({
    id: 'mis-recibos',
    label: 'Mis recibos',
    icon: '🧾',
    href: '/mis-recibos',
    title: 'Recibos de sueldo para ver y firmar'
  })

  if (ctx.onNavigateToFlota) {
    push({
      id: 'flota',
      label: 'Flota',
      icon: '🚗',
      onClick: ctx.onNavigateToFlota,
      title: 'Gestión de flota'
    })
  }

  // ——— Accesos frecuentes (todos los usuarios logueados) ———
  if (ctx.usuario) {
    if (ctx.canManageRecursosHumanos) {
      push({
        id: 'permisos',
        label: 'Permisos',
        icon: '📋',
        href: '/rrhh/permisos',
        title: 'Gestionar y pedir permisos (RRHH / admin)'
      })
      push({
        id: 'horas-extra',
        label: 'Horas extra',
        icon: '⏱️',
        href: '/rrhh/horas-extra',
        title: 'Aprobar horas extra declaradas'
      })
    } else if (ctx.onOpenPermisos) {
      push({
        id: 'permisos',
        label: 'Permisos',
        icon: '📋',
        onClick: ctx.onOpenPermisos,
        title: 'Solicitar permisos, turnos o vacaciones'
      })
      push({
        id: 'horas-extra',
        label: 'Horas extra',
        icon: '⏱️',
        href: '/horas-extra',
        title: 'Declarar horas extra (además del reloj)'
      })
    } else {
      push({
        id: 'horas-extra',
        label: 'Horas extra',
        icon: '⏱️',
        href: '/horas-extra',
        title: 'Declarar horas extra (además del reloj)'
      })
    }
  }

  if (ctx.onSolicitarProductos) {
    push({
      id: 'solicitar-productos',
      label: 'Productos',
      icon: '📦',
      onClick: ctx.onSolicitarProductos,
      title: 'Solicitar productos faltantes'
    })
  }

  if (ctx.canAccessAtencionPublico && ctx.onNavigateToAtencionPublico) {
    push({
      id: 'atencion-publico',
      label: 'Atención',
      icon: '📞',
      onClick: ctx.onNavigateToAtencionPublico,
      title: 'Atención al público'
    })
  }

  if (canVerActividadesOperarios(usuario)) {
    push({
      id: 'actividades-operarios',
      label: 'Actividades',
      icon: '📝',
      href: '/actividades-operarios',
      title: 'Bitácora, checklist y estadísticas de operarios'
    })
  }

  return items.filter(moduloVisible)
}
