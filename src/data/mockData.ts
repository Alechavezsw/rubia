import type { ColumnConfig } from '../types/board'
import { COLOR_CLAUDE } from '../constants/claude'

export const BOARD_COLUMNS: ColumnConfig[] = [
  {
    id: 'claude',
    label: 'Claude',
    description: 'Ventas cargadas por el asistente',
    accent: COLOR_CLAUDE,
    logo: '/claude-logo.svg'
  },
  {
    id: 'diseno-grafico',
    label: 'Ingreso y Peritaje',
    description: 'Unidades recién ingresadas, esperando revisión',
    accent: '#f97316' // naranja intenso
  },
  {
    id: 'diseno-proceso',
    label: 'Peritaje en Proceso',
    description: 'Revisión mecánica, estética y documental',
    accent: '#ec4899' // rosa fuerte
  },
  {
    id: 'en-espera',
    label: 'En Espera',
    description: 'Pausadas por repuesto, aprobación o papeles',
    accent: '#ef4444' // rojo
  },
  {
    id: 'imprenta',
    label: 'Taller Mecánico',
    description: 'Service, frenos, tren delantero y diagnóstico',
    accent: '#22c55e' // verde
  },
  {
    id: 'taller-imprenta',
    label: 'Chapa y Pintura',
    description: 'Reparación de carrocería y pintura',
    accent: '#06b6d4' // cian
  },
  {
    id: 'taller-grafico',
    label: 'Estética y Lavado',
    description: 'Lavado, pulido y tapizados',
    accent: '#eab308' // amarillo
  },
  {
    id: 'instalaciones',
    label: 'Gestoría',
    description: 'Transferencia, verificación y papeles',
    accent: '#8b5cf6' // violeta
  },
  {
    id: 'metalurgica',
    label: 'Fotos y Publicación',
    description: 'Sesión de fotos, ficha y publicación',
    accent: '#b45309' // cobre / bronce (antes repetía el amarillo de Estética y Lavado)
  },
  {
    id: 'finalizado-taller',
    label: 'Listo para la Venta',
    description: 'Unidad terminada, lista para el salón',
    accent: '#F472B6',
    headerFilled: true,
    headerFg: '#0f172a'
  },
  {
    id: 'almacen-entrega',
    label: 'Entrega al Cliente',
    description: 'Vendida, lista para entregar',
    accent: '#231F20',
    headerFilled: true,
    headerFg: '#ffffff'
  }
]
