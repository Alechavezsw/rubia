import {
  Activity, Banknote, BarChart3, BookOpen, Bot, Building2, Calculator, Calendar, CalendarClock, Car, CarFront, ChartLine,
  ClipboardCheck, Clock, Contact, CreditCard, Database, Droplets, FileCheck, FileDown, FileText, Globe, Handshake,
  KanbanSquare, Key, Landmark, LayoutGrid, Mail, MessageCircle, MessageSquareWarning, MessagesSquare, MonitorSmartphone, Package, PaintRoller, Percent,
  PlugZap, Presentation, Receipt, ScrollText, Settings, ShoppingCart, Smartphone, Sparkles, Store, Trash2, Truck, UserCog,
  UserSearch, Users, Wallet, Warehouse, Wrench,
  type LucideIcon
} from 'lucide-react'
import type { AdminModuleDef } from './adminModuleCatalog'

const ICONOS: Record<string, LucideIcon> = {
  vehiculos: Car, operaciones: Key, 'consultas-web': MessageCircle, tasaciones: Banknote, taller: Warehouse,
  'taller-chapa-pintura': PaintRoller, 'taller-mecanica': Wrench, 'taller-lavadero': Droplets, 'taller-detailing': Sparkles, equipamiento: PlugZap, gestoria: FileCheck,
  agenda: CalendarClock, financiacion: Percent, 'web-publica': Globe, tablero: KanbanSquare, estadisticas: BarChart3, calendario: Calendar,
  'asesor-presupuestos': FileText, clientes: Users, ventas: Receipt, remitos: ClipboardCheck, mostrador: Store, 'cuenta-corriente': CreditCard,
  'atencion-publico': Handshake, 'clientes-web': MonitorSmartphone, caja: Wallet, erp: Calculator, 'conciliacion-bancaria': Landmark,
  'conciliacion-mp': Smartphone, compras: ShoppingCart, 'gestion-stock': Package, proveedores: Truck, rrhh: UserCog, postulaciones: UserSearch,
  incidencias: MessageSquareWarning, flota: CarFront, configuraciones: Settings, usuarios: Contact, 'actividad-usuarios': Activity,
  'op-eliminadas': Trash2, 'manual-usuario': BookOpen, chat: MessagesSquare, mensajeria: Mail, protocolos: ScrollText, 'panel-ejecutivo': Presentation,
  'reportes-admin': ChartLine, plotai: Bot, backup: Database, 'fichas-pdf': FileDown, 'menu-diario': Clock
}
export const iconoModulo = (id: string): LucideIcon => ICONOS[id] ?? LayoutGrid

const DEPTOS: Record<string, LucideIcon> = { comercial: Car, administracion: Building2, taller: Wrench, equipamiento: PlugZap }
export const iconoDepartamento = (id: string): LucideIcon => DEPTOS[id] ?? LayoutGrid

/** La web y las páginas sueltas (.html, otros sitios) van en otra pestaña. */
export const abreAparte = (m: AdminModuleDef): boolean =>
  !!m.openInNewTab || m.id === 'web-publica' || /^https?:|\.html|^\/lector-afip/.test(m.path)
