import {
  Activity, BarChart3, Droplets, PaintRoller, PlugZap, Sparkles, BookOpen, Bot, Calculator, Calendar, Car, ClipboardList, Clock, CreditCard, Database, FileDown, FileText, Globe, Handshake,
  KanbanSquare, Key, LayoutGrid, Mail, MessageCircle, Package, Receipt, Settings, ShoppingCart, Store, Trash2, Truck, UserCog, UserSearch, Users,
  Wallet, Wrench, type LucideIcon
} from 'lucide-react'
import type { AdminModuleDef } from './adminModuleCatalog'

const ICONOS: Record<string, LucideIcon> = {
  vehiculos: Car, operaciones: Key, 'consultas-web': MessageCircle, tasaciones: UserSearch, taller: Wrench,
  'taller-chapa-pintura': PaintRoller, 'taller-mecanica': Wrench, 'taller-lavadero': Droplets, 'taller-detailing': Sparkles, equipamiento: PlugZap, gestoria: ClipboardList,
  agenda: Calendar, financiacion: Calculator, 'web-publica': Globe, tablero: KanbanSquare, estadisticas: BarChart3, calendario: Calendar,
  'asesor-presupuestos': FileText, clientes: Users, ventas: Receipt, remitos: FileText, mostrador: Store, 'cuenta-corriente': CreditCard,
  'atencion-publico': Handshake, 'clientes-web': Globe, caja: Wallet, erp: Calculator, 'conciliacion-bancaria': CreditCard,
  'conciliacion-mp': CreditCard, compras: ShoppingCart, 'gestion-stock': Package, proveedores: Truck, rrhh: UserCog, postulaciones: UserSearch,
  incidencias: ClipboardList, flota: Truck, configuraciones: Settings, usuarios: Users, 'actividad-usuarios': Activity,
  'op-eliminadas': Trash2, 'manual-usuario': BookOpen, chat: MessageCircle, mensajeria: Mail, protocolos: BookOpen, 'panel-ejecutivo': BarChart3,
  'reportes-admin': BarChart3, plotai: Bot, backup: Database, 'fichas-pdf': FileDown, 'menu-diario': Clock
}
export const iconoModulo = (id: string): LucideIcon => ICONOS[id] ?? LayoutGrid

/** La web y las páginas sueltas (.html, otros sitios) van en otra pestaña. */
export const abreAparte = (m: AdminModuleDef): boolean =>
  !!m.openInNewTab || m.id === 'web-publica' || /^https?:|\.html|^\/lector-afip/.test(m.path)
