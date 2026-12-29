import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useCajaOperativa } from '../hooks/useCajaOperativa'
import apiService from '../services/api'
import { supabase } from '../services/supabaseClient'
import type {
  ArticuloEmpresaRecord,
  OportunidadVenta,
  OportunidadSugerida,
  Venta,
  OrdenTrabajo,
  VentaItem,
  VentaAuditoria,
  ClienteRecord,
  PresupuestoVentaRecord,
  PresupuestoVentaItemRecord,
  PresupuestoVentaAuditoria,
  EstadoPresupuestoCliente,
  MetodoPago
} from '../types/api'
import type { ArticuloStock } from '../types/pedidos'
import { formatArgentinaDate, getArgentinaDateString, isoToArgentinaDateKey } from '../utils/dateUtils'
import {
  emitirFacturaDesdeVenta,
  textoConfirmacionFactura,
  type EtapaEmision,
  type ResultadoFacturaVenta
} from '../utils/emitirFacturaDesdeVenta'
import {
  CONDICIONES_IVA_CLIENTE,
  inferirCondicionIva,
  letraComprobante,
  normalizarCondicionIvaCliente,
  type CondicionIvaCliente
} from '../utils/afipFacturaUi'
import EmisionFacturaOverlay from '../components/facturas/EmisionFacturaOverlay'
import { nombreSinRepeticion } from '../utils/buscarClienteMatch'
import {
  exportarVentasPDF,
  exportarVentasExcel,
  exportarOportunidadesPDF,
  exportarOportunidadesCSV,
  generarPagarePDF,
  generarReciboCobrosVentaPDFCompleto
} from '../utils/crmExportUtils'
import VentaCobrosPanel from '../components/ventas/VentaCobrosPanel'
import {
  fechaProximaAccionMasTemprana,
  oportunidadRequiereAtencionInmediata,
  urgenciaProximaAccion,
  type UrgenciaProximaAccion
} from '../utils/crmVentasHelpers'
import { generateContent } from '../services/plotAIService'
import { extraerUrlsDeObservaciones } from '../utils/presupuestoWebPublico'
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import BuscadorClientesModal from '../components/BuscadorClientesModal'
import CrearPresupuestoModal from '../components/CrearPresupuestoModal'
import RemitoNuevoModal from '../components/remitos/RemitoNuevoModal'
import { descargarFacturaProvisoriaPdf } from '../utils/documentos/facturaProvisoriaPdf'
import { descargarOrdenEntregaPdf } from '../utils/documentos/ordenEntregaPdf'
import {
  plantillaPresupuesto,
  plantillaVenta,
  type PlantillaPresupuesto,
  type PlantillaVenta
} from '../features/copiar/plantillasCopia'
import CajaCobroVentaModal from '../features/control-cajas/components/CajaCobroVentaModal'
import VentaDevolucionModal from '../components/ventas/VentaDevolucionModal'
import CajaSectionEgresos from '../features/control-cajas/components/CajaSectionEgresos'
import CajaSectionHistorial from '../features/control-cajas/components/CajaSectionHistorial'
import { resolveUsuarioCajaEtiqueta } from '../features/control-cajas/cajaUsuarioDisplay'
import MercadoPagoCheckoutPanel from '../components/payments/MercadoPagoCheckoutPanel'
import { forceResyncVenta } from '../features/control-cajas/plotlabVentaCajaSync'
import VentaRapidaModal, {
  type PrefillVentaDesdePresupuesto
} from '../components/VentaRapidaModal'
import VentaOpSimplificada from '../components/ventas/VentaOpSimplificada'
import { ETIQUETA_AI, esVentaClaude } from '../constants/claude'
import { esVentaLocal } from '../constants/ventasOrigen'
import VentaComprobantePagoDetalle from '../components/ventas/VentaComprobantePagoDetalle'
import VentasListaPreciosPanel from '../components/ventas/VentasListaPreciosPanel'
import VentasOportunidadesChatLeads from '../components/ventas/VentasOportunidadesChatLeads'
import VentasOportunidadesSugeridas from '../components/ventas/VentasOportunidadesSugeridas'
import {
  esClienteIvaExento,
  labelListaPrecio,
  LISTAS_PRECIO_VENTAS,
  marcarObservacionesPreciosSinIva,
  presupuestoTienePreciosSinIva,
  resolvePrecioParaPresupuesto,
  type TipoListaPrecioVentas
} from '../constants/ventasListasPrecio'
import { useConfigAjustesPreciosVentas } from '../hooks/useConfigAjustesPreciosVentas'
import { useConfigCondicionesVenta } from '../hooks/useConfigCondicionesVenta'
import { esPagoMixto, mediosPagoActivos } from '../constants/ventasCondicionesPago'
import {
  descargarPresupuestoVentaA4,
  descargarPresupuestoVentaPDF,
  enviarPresupuestoPorEmail,
  enviarPresupuestoPorWhatsapp
} from '../utils/presupuestoVentaPdf'
import {
  clampDescuentoPct,
  descuentoPesosDesdePct,
  etiquetaUnidadCorta,
  importeLineaVentaPct,
  porcentajeDesdeDescuentoPesos
} from '../utils/unidadPrecio'
import { clientesPerfil } from '../utils/clientesRoutes'
import { VENTAS_REPORTES } from '../utils/ventasRoutes'
import { esVistaVentasPropiaVendedor, idVendedorParaConsulta } from '../utils/ventasCajaScope'
import { HeaderNavGlyph, type HeaderGlyphId } from '../components/HeaderNavGlyph'
import { useFormularioAgente } from '../features/agentes/formularioAgente'
import BandejaPlotAI from '../components/ventas/BandejaPlotAI'
import ClienteFicha360Modal from '../components/ventas/ClienteFicha360Modal'
import MotivoPerdidaModal from '../components/ventas/MotivoPerdidaModal'
import RendimientoVentasPanel from '../components/ventas/RendimientoVentasPanel'
import CampanasWhatsApp from '../components/ventas/CampanasWhatsApp'
import InicioCrm from '../components/ventas/InicioCrm'
import type { Ficha360 } from '../features/ventasCrm/crmClient'
import { crearModeloCierre } from '../features/ventasCrm/probabilidad'
import { useValorConfig } from '../features/configuracion/configSistema'
import { coincideTelefono } from '../utils/telefonoBusqueda'
import './CRMVentasPage.css'
import './CajaDashboardPage.css'

/** Tarjetas que se dibujan de entrada en cada columna del pipeline de ventas. */
const TARJETAS_POR_COLUMNA = 60

const VENTAS_TAB_KEY = 'ventasActiveTab'
const VENTAS_TAB_KEY_LEGACY = 'crmVentasActiveTab'

const VENTA_PIPELINE_ESTADOS = ['Pendiente', 'Parcial', 'Pagado', 'Cancelado'] as const

function ventaDiaArgentina(venta: Venta): string {
  if (!venta.fecha_venta) return ''
  return isoToArgentinaDateKey(String(venta.fecha_venta))
}

function compararVentasRecientes(a: Venta, b: Venta): number {
  const byFecha = ventaDiaArgentina(b).localeCompare(ventaDiaArgentina(a))
  if (byFecha !== 0) return byFecha
  return (b.id ?? 0) - (a.id ?? 0)
}

function leyendaPagoVenta(venta: Venta): { texto: string; tipo: 'mp' | 'transferencia' | 'otro' } {
  const metodo = (venta.metodo_pago || '').trim()
  const detalle = venta.detalle_pago
  const mpId = detalle?.mp_payment_id || venta.mp_payment_id || ''
  if (metodo === 'Mercado Pago' || mpId) {
    return { texto: mpId ? `Mercado Pago · ${mpId}` : 'Mercado Pago', tipo: 'mp' }
  }
  if (metodo === 'Transferencia' || detalle?.banco_destino || detalle?.alias || detalle?.cbu) {
    const extra = [detalle?.banco_destino, detalle?.alias || detalle?.cbu].filter(Boolean).join(' · ')
    return { texto: extra ? `Transferencia · ${extra}` : 'Transferencia', tipo: 'transferencia' }
  }
  return { texto: metodo || 'Sin medio de pago', tipo: 'otro' }
}

/** Transferencia pura o pago mixto con tramo transferencia. */
function ventaEsTransferencia(venta: Venta): boolean {
  if (leyendaPagoVenta(venta).tipo === 'transferencia') return true
  const metodo = String(venta.metodo_pago || '').toLowerCase()
  if (metodo.includes('transfer')) return true
  const lineas = venta.detalle_pago?.lineas
  if (!Array.isArray(lineas)) return false
  return lineas.some((l) => {
    const m = String((l as { metodo?: string; medio?: string; codigo?: string }).metodo
      || (l as { medio?: string }).medio
      || (l as { codigo?: string }).codigo
      || '').toLowerCase()
    return m.includes('transfer') && Number((l as { monto?: number }).monto) > 0
  })
}

const PRESUPUESTO_PIPELINE_ESTADOS: EstadoPresupuestoCliente[] = [
  'borrador',
  'enviado',
  'aceptado',
  'rechazado',
  'cancelado',
  'convertido'
]

function getEstadoPresupuestoColor(estado: string): string {
  switch (estado) {
    case 'aceptado':
      return '#10b981'
    case 'enviado':
      return '#3b82f6'
    case 'borrador':
      return '#6b7280'
    case 'rechazado':
      return '#ef4444'
    case 'cancelado':
      return '#f59e0b'
    case 'convertido':
      return '#8b5cf6'
    default:
      return '#6b7280'
  }
}

function labelEstadoPresupuesto(estado: string): string {
  const labels: Record<string, string> = {
    borrador: 'Borrador',
    enviado: 'Enviado',
    aceptado: 'Aceptado',
    rechazado: 'Rechazado',
    cancelado: 'Cancelado',
    convertido: 'Convertido'
  }
  return labels[estado] || estado
}

/** Mínimo de caracteres en la búsqueda para autoseleccionar si hay un único cliente */
const CLIENTE_AUTOPICK_MIN_CHARS = 4

/** Suma días calendario a una fecha YYYY-MM-DD (componentes UTC, sin desfase por huso local). */
function addCalendarDaysToDateString(isoYYYYMMDD: string, days: number): string {
  const parts = isoYYYYMMDD.split('-').map((n) => parseInt(n, 10))
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoYYYYMMDD
  const [y, m, d] = parts
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  const yy = dt.getUTCFullYear()
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(dt.getUTCDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

type OportunidadFormCRM = {
  cliente_nombre: string
  cliente_telefono: string
  cliente_email: string
  cliente_dni_cuit: string
  cliente_empresa: string
  cliente_direccion: string
  descripcion: string
  valor_estimado: string
  probabilidad_cierre: number
  etapa: 'Prospecto' | 'Calificación' | 'Propuesta' | 'Negociación' | 'Cerrado' | 'Perdido'
  fecha_cierre_estimada: string
  observaciones: string
  id_cliente: number | null
  id_atencion_conversacion: number | null
  origen: string
}

function aplicarClienteAOportunidadForm(
  prev: OportunidadFormCRM,
  cliente: ClienteRecord,
  oportunidades: OportunidadVenta[],
  isEditing: boolean
): OportunidadFormCRM {
  const nombreMostrar = [cliente.nombre, cliente.apellido].filter(Boolean).join(' ').trim() || cliente.nombre
  const base: OportunidadFormCRM = {
    ...prev,
    cliente_nombre: cliente.nombre,
    cliente_telefono: cliente.telefono || '',
    cliente_email: cliente.email || '',
    cliente_dni_cuit: cliente.dni_cuit || '',
    cliente_empresa: cliente.empresa || '',
    cliente_direccion: cliente.direccion || '',
    id_cliente: cliente.id
  }
  if (isEditing) {
    return base
  }

  const sinDesc = !prev.descripcion?.trim()
  const descDefault = cliente.empresa?.trim()
    ? `Seguimiento comercial — ${cliente.empresa.trim()} · ${nombreMostrar}`
    : `Seguimiento comercial — ${nombreMostrar}`

  const extraLines: string[] = []
  if (cliente.ubicacion_link?.trim()) extraLines.push(`Ubicación: ${cliente.ubicacion_link.trim()}`)
  if (cliente.drive_link?.trim()) extraLines.push(`Drive: ${cliente.drive_link.trim()}`)
  let observaciones = prev.observaciones || ''
  for (const line of extraLines) {
    if (line && !observaciones.includes(line)) {
      observaciones = observaciones ? `${observaciones}\n${line}` : line
    }
  }

  const hoy = getArgentinaDateString()
  const fechaCierre = prev.fecha_cierre_estimada?.trim()
    ? prev.fecha_cierre_estimada
    : addCalendarDaysToDateString(hoy, 30)

  const prevNom = (s: string) => s.trim().toLowerCase()
  const prevOpp = oportunidades
    .filter((o) => prevNom(o.cliente_nombre) === prevNom(cliente.nombre))
    .slice()
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())[0]

  let valor = prev.valor_estimado
  if (!valor?.trim() && prevOpp?.valor_estimado != null && prevOpp.valor_estimado > 0) {
    valor = String(prevOpp.valor_estimado)
  }

  let probabilidad = prev.probabilidad_cierre
  if (cliente.telefono?.trim() && cliente.email?.trim() && probabilidad <= 50) {
    probabilidad = Math.max(probabilidad, 55)
  }

  return {
    ...base,
    descripcion: sinDesc ? descDefault : prev.descripcion,
    fecha_cierre_estimada: fechaCierre,
    observaciones,
    valor_estimado: valor,
    probabilidad_cierre: probabilidad
  }
}

const VENTAS_TAB_IDS_BASE = ['inicio', 'ventas', 'por-facturar', 'lista-precios', 'presupuestos', 'oportunidades', 'rendimiento'] as const
const VENTAS_TAB_IDS_VENDEDOR = [...VENTAS_TAB_IDS_BASE, 'arqueos', 'egresos'] as const
const VENTAS_TAB_IDS = VENTAS_TAB_IDS_VENDEDOR
type VentasTabId = (typeof VENTAS_TAB_IDS)[number]

function tabIdsPermitidos(vistaPropia: boolean): readonly string[] {
  return vistaPropia ? VENTAS_TAB_IDS_VENDEDOR : VENTAS_TAB_IDS_BASE
}

type PresupuestoItemDraft = {
  key: string
  id?: number
  descripcion: string
  cantidad: string
  precio_unitario: string
  descuento: string
  codigo_articulo?: string | null
  id_articulo_stock?: number | null
  id_articulo_empresa?: number | null
  /** Si el usuario tocó el precio a mano, no recalcular al cambiar lista. */
  precioEditado?: boolean
}

function parseDecimalDraft(raw: string): number {
  const n = Number(String(raw).replace(',', '.').trim())
  return Number.isFinite(n) ? n : 0
}

function descripcionEditableArticuloPresupuesto(articulo: ArticuloEmpresaRecord): string {
  const nombre = (articulo.nombre || '').trim()
  if (/\(\s*no usar\s*\)/i.test(nombre)) {
    const desc = (articulo.descripcion || '').trim()
    if (desc && !/\(\s*no usar\s*\)/i.test(desc)) return desc
    return ''
  }
  return nombre
}

function matchArticuloCatalogo(
  item: Pick<PresupuestoItemDraft, 'id_articulo_empresa' | 'id_articulo_stock' | 'codigo_articulo'>,
  catalogo: ArticuloEmpresaRecord[]
): ArticuloEmpresaRecord | undefined {
  if (item.id_articulo_empresa) {
    const byId = catalogo.find((a) => a.id === item.id_articulo_empresa)
    if (byId) return byId
  }
  if (item.id_articulo_stock) {
    const byStock = catalogo.find((a) => a.id_articulo_stock === item.id_articulo_stock)
    if (byStock) return byStock
  }
  const codigo = (item.codigo_articulo || '').trim().toLowerCase()
  if (codigo) {
    return catalogo.find((a) => (a.codigo || '').trim().toLowerCase() === codigo)
  }
  return undefined
}

const CRMVentasPage = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { usuario, nombreVisible, isAdmin, isPresupuestos, loading: authLoading } = useAuth()
  const { slug: cajaSlugPropia, nombre: cajaNombrePropia } = useCajaOperativa()
  const vistaPropia = esVistaVentasPropiaVendedor(isAdmin, isPresupuestos)
  const idVendedorScope = idVendedorParaConsulta(isAdmin, isPresupuestos, usuario?.id)
  const usuarioEtiquetaCaja = nombreVisible || resolveUsuarioCajaEtiqueta(usuario?.nombre ?? 'Usuario')
  const nombreOperador = nombreVisible || usuario?.nombre || 'Usuario'
  const actorPresupuesto = useMemo(
    () => ({ id: usuario?.id ?? null, nombre: nombreOperador }),
    [usuario?.id, nombreOperador]
  )
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<VentasTabId>(() => {
    try {
      const raw =
        sessionStorage.getItem(VENTAS_TAB_KEY) ?? sessionStorage.getItem(VENTAS_TAB_KEY_LEGACY)
      if (raw && (VENTAS_TAB_IDS as readonly string[]).includes(raw)) return raw as VentasTabId
    } catch {
      /* ignore */
    }
    return 'inicio'
  })
  const [showVentaRapida, setShowVentaRapida] = useState(false)
  const [copiaVenta, setCopiaVenta] = useState<PlantillaVenta | null>(null)
  const [presupuestoParaVenta, setPresupuestoParaVenta] = useState<PrefillVentaDesdePresupuesto | null>(
    null
  )

  useEffect(() => {
    if (!vistaPropia && (activeTab === 'arqueos' || activeTab === 'egresos')) {
      setActiveTab('ventas')
    }
  }, [vistaPropia, activeTab])
  
  // Oportunidades
  const [oportunidades, setOportunidades] = useState<OportunidadVenta[]>([])
  const [oportunidadesFiltradas, setOportunidadesFiltradas] = useState<OportunidadVenta[]>([])
  const [chatLeadsSinLeer, setChatLeadsSinLeer] = useState(0)
  const [filtroEtapa, setFiltroEtapa] = useState<string>('todas')
  /** Filtro por fecha próxima acción en seguimientos */
  const [filtroAlertaSeguimiento, setFiltroAlertaSeguimiento] = useState<'todas' | 'criticas' | 'con_alerta'>('todas')
  const [busquedaOportunidad, setBusquedaOportunidad] = useState('')
  const [mostrarModalOportunidad, setMostrarModalOportunidad] = useState(false)
  const [oportunidadEditando, setOportunidadEditando] = useState<OportunidadVenta | null>(null)
  
  // Ventas
  const [ventas, setVentas] = useState<Venta[]>([])
  const [ventasFiltradas, setVentasFiltradas] = useState<Venta[]>([])
  const [filtroEstadoPago, setFiltroEstadoPago] = useState<string>('todos')
  const [filtroSoloSinFactura, setFiltroSoloSinFactura] = useState(false)
  const [idsVentasFacturadas, setIdsVentasFacturadas] = useState<Set<number>>(() => new Set())
  /** En «Por facturar»: todas o solo hechas con transferencia. */
  const [filtroPorFacturarMedio, setFiltroPorFacturarMedio] = useState<'todos' | 'transferencia'>('todos')
  const [filtroMetodoPago, setFiltroMetodoPago] = useState<string>('todos')
  const [filtroVendedor, setFiltroVendedor] = useState<string>('todos')
  const [busquedaVenta, setBusquedaVenta] = useState('')
  const [filtroSoloClaude, setFiltroSoloClaude] = useState(false)
  /** Venta que se está pasando a OP (elegir destino en el kanban). */
  const [ventaAOp, setVentaAOp] = useState<Venta | null>(null)
  const [fechaDesde, setFechaDesde] = useState(() => getArgentinaDateString())
  const [fechaHasta, setFechaHasta] = useState(() => getArgentinaDateString())
  const [mostrarFiltrosAvanzados, setMostrarFiltrosAvanzados] = useState(false)
  
  // Búsqueda de clientes
  const [busquedaCliente, setBusquedaCliente] = useState('')
  const [clientesEncontrados, setClientesEncontrados] = useState<ClienteRecord[]>([])
  const [buscandoClientes, setBuscandoClientes] = useState(false)
  const [clienteSeleccionado, setClienteSeleccionado] = useState<ClienteRecord | null>(null)
  
  // Formularios
  const [formOportunidad, setFormOportunidad] = useState({
    cliente_nombre: '',
    cliente_telefono: '',
    cliente_email: '',
    cliente_dni_cuit: '',
    cliente_empresa: '',
    cliente_direccion: '',
    descripcion: '',
    valor_estimado: '',
    probabilidad_cierre: 50,
    etapa: 'Prospecto' as 'Prospecto' | 'Calificación' | 'Propuesta' | 'Negociación' | 'Cerrado' | 'Perdido',
    fecha_cierre_estimada: '',
    observaciones: '',
    id_cliente: null as number | null,
    id_atencion_conversacion: null as number | null,
    origen: 'manual' as string
  })
  
  const [mostrarModalSeguimiento, setMostrarModalSeguimiento] = useState(false)
  const [oportunidadParaSeguimiento, setOportunidadParaSeguimiento] = useState<OportunidadVenta | null>(null)
  const [formSeguimiento, setFormSeguimiento] = useState({
    tipo_seguimiento: 'Llamada' as const,
    descripcion: '',
    proxima_accion: '',
    fecha_proxima_accion: ''
  })
  
  const [mostrarModalConvertir, setMostrarModalConvertir] = useState(false)
  const [oportunidadParaConvertir, setOportunidadParaConvertir] = useState<OportunidadVenta | null>(null)
  const [formVenta, setFormVenta] = useState({
    id_op: '',
    numero_op: '',
    valor_total: '',
    metodo_pago: 'Efectivo' as Exclude<MetodoPago, 'Mercado Pago' | 'Pago mixto'>,
    estado_pago: 'Pendiente' as const,
    fecha_venta: getArgentinaDateString(),
    observaciones: ''
  })
  /** Tarjetas dibujadas por columna del pipeline (el resto con «Mostrar más»): con miles de ventas trababa la pantalla. */
  const [tarjetasVisibles, setTarjetasVisibles] = useState<Record<string, number>>({})
  /** Tareas pendientes de la bandeja de RubiaAI (contador de la pestaña Seguimiento). */
  const [tareasBandeja, setTareasBandeja] = useState<number | null>(null)
  /** Ficha 360 abierta (por id de cliente o por nombre). */
  const [fichaCliente, setFichaCliente] = useState<{ id_cliente?: number | null; nombre?: string | null } | null>(null)
  /** Presupuesto que se está por marcar perdido: se pide el motivo antes de guardar. */
  const [perdidaPendiente, setPerdidaPendiente] = useState<{ presupuesto: PresupuestoVentaRecord; estado: 'rechazado' | 'cancelado' } | null>(null)
  /** Solo para el selector de OP del formulario de venta (número y cliente). */
  const [ordenesDisponibles, setOrdenesDisponibles] = useState<Array<Pick<OrdenTrabajo, 'id' | 'numero_op' | 'cliente'>>>([])
  const [itemsVenta, setItemsVenta] = useState<Array<{
    id_articulo_stock?: number
    codigo_articulo?: string
    descripcion: string
    cantidad: number
    precio_unitario: number
    descuento: number
    observaciones?: string
  }>>([])
  const [busquedaArticulo, setBusquedaArticulo] = useState('')
  const [articulosEncontrados, setArticulosEncontrados] = useState<ArticuloStock[]>([])
  const [buscandoArticulos, setBuscandoArticulos] = useState(false)
  const [mostrarModalEditarVenta, setMostrarModalEditarVenta] = useState(false)
  const [ventaEditando, setVentaEditando] = useState<Venta | null>(null)
  const [itemsVentaEditando, setItemsVentaEditando] = useState<VentaItem[]>([])
  const [busquedaArticuloEditar, setBusquedaArticuloEditar] = useState('')
  const [articulosEncontradosEditar, setArticulosEncontradosEditar] = useState<ArticuloStock[]>([])
  const [buscandoArticulosEditar, setBuscandoArticulosEditar] = useState(false)
  const [dropdownDocumentosAbierto, setDropdownDocumentosAbierto] = useState<number | null>(null)
  const [remitoVentaId, setRemitoVentaId] = useState<number | null>(null)
  const [dropdownExportVentasAbierto, setDropdownExportVentasAbierto] = useState(false)
  const [oportunidadParaPresupuesto, setOportunidadParaPresupuesto] = useState<OportunidadVenta | null>(null)
  const [crmBootstrapped, setCrmBootstrapped] = useState(false)
  const [lastDataRefresh, setLastDataRefresh] = useState<Date | null>(null)
  const [cobroCajaModal, setCobroCajaModal] = useState<{
    venta: Venta
    estadoDestino: 'Pagado' | 'Parcial'
  } | null>(null)
  const [mpVentaModal, setMpVentaModal] = useState<Venta | null>(null)
  const [resyncVentaId, setResyncVentaId] = useState<number | null>(null)
  const [facturandoAfipId, setFacturandoAfipId] = useState<number | null>(null)
  const [emisionAfip, setEmisionAfip] = useState<{
    cliente: string
    total: number
    letra: 'A' | 'B' | 'C' | null
    etapa: EtapaEmision
    resultado: ResultadoFacturaVenta | null
  } | null>(null)

  const busquedaOportunidadRef = useRef<HTMLInputElement>(null)
  const busquedaVentaRef = useRef<HTMLInputElement>(null)
  /** Condición IVA tal como se cargó en el modal de la venta: si el usuario no la tocó, no se escribe ni se fuerza. */
  const ivaVentaCargadoRef = useRef<CondicionIvaCliente | ''>('')
  const busquedaPresupuestoRef = useRef<HTMLInputElement>(null)
  const [mostrarBuscadorClientes, setMostrarBuscadorClientes] = useState(false)
  const [mostrarModalPresupuesto, setMostrarModalPresupuesto] = useState(false)
  const [copiaPresupuesto, setCopiaPresupuesto] = useState<PlantillaPresupuesto | null>(null)
  // Presupuesto preparado por RubiaAI (agente Ventas): abre "Nuevo presupuesto" con esos datos.
  useFormularioAgente<PlantillaPresupuesto>('presupuesto', (datos) => {
    setOportunidadParaPresupuesto(null)
    setCopiaPresupuesto(datos)
    setMostrarModalPresupuesto(true)
  })

  // Ventas (solo CRM): ficha compacta + ampliar
  const [ventaModalId, setVentaModalId] = useState<number | null>(null)
  const [devolucionVenta, setDevolucionVenta] = useState<Venta | null>(null)
  const [ventaCabeceraDraft, setVentaCabeceraDraft] = useState({
    cliente_nombre: '',
    cliente_telefono: '',
    cliente_email: '',
    cliente_dni_cuit: '',
    cliente_condicion_iva: 'Consumidor Final' as CondicionIvaCliente | '',
    observaciones: '',
    fecha_venta: ''
  })
  const [ventaItemsDraft, setVentaItemsDraft] = useState<
    Record<number, { descripcion: string; cantidad: string; precio_unitario: string; descuento: string }>
  >({})
  const [ventaAuditoria, setVentaAuditoria] = useState<VentaAuditoria[]>([])
  const [ventaEditBusy, setVentaEditBusy] = useState(false)
  const [subiendoComprobanteVenta, setSubiendoComprobanteVenta] = useState(false)
  const comprobanteVentaInputRef = useRef<HTMLInputElement>(null)
  const [ventaMotivoAccion, setVentaMotivoAccion] = useState<{ tipo: 'item' | 'venta'; itemId?: number } | null>(null)
  const [ventaMotivoTexto, setVentaMotivoTexto] = useState('')

  // Presupuestos: pipeline + modal detalle
  const [presupuestoModalId, setPresupuestoModalId] = useState<number | null>(null)
  const [presupuestoModalItems, setPresupuestoModalItems] = useState<PresupuestoVentaItemRecord[]>([])
  const [presupuestoModalLoading, setPresupuestoModalLoading] = useState(false)
  const [presupuestoAuditoria, setPresupuestoAuditoria] = useState<PresupuestoVentaAuditoria[]>([])
  const [presupuestoEditBusy, setPresupuestoEditBusy] = useState(false)
  const [presupuestoCabeceraDraft, setPresupuestoCabeceraDraft] = useState({
    cliente_nombre: '',
    cliente_telefono: '',
    cliente_email: '',
    cliente_dni_cuit: '',
    cliente_empresa: '',
    cliente_direccion: '',
    cliente_condicion_iva: 'Consumidor Final' as CondicionIvaCliente | '',
    fecha_vencimiento: '',
    observaciones_cliente: '',
    observaciones_internas: '',
    tipo_lista_precio: '' as '' | TipoListaPrecioVentas,
    formas_pago: [] as string[]
  })
  const [presupuestoItemsDraft, setPresupuestoItemsDraft] = useState<PresupuestoItemDraft[]>([])
  const [presupuestoCatalogo, setPresupuestoCatalogo] = useState<ArticuloEmpresaRecord[]>([])
  const [presupuestoCatalogoLoading, setPresupuestoCatalogoLoading] = useState(false)
  const [presupuestoBusquedaArticulo, setPresupuestoBusquedaArticulo] = useState('')
  const [presupuestoCategoriaArticulo, setPresupuestoCategoriaArticulo] = useState('todas')
  const [presupuestoSacarIva, setPresupuestoSacarIva] = useState(false)
  const { ajustes: presupuestoAjustesPrecios } = useConfigAjustesPreciosVentas()
  const { config: presupuestoConfigCondiciones } = useConfigCondicionesVenta()
  const presupuestoMediosChecklist = useMemo(
    () => mediosPagoActivos(presupuestoConfigCondiciones).filter((m) => !esPagoMixto(m.codigo)),
    [presupuestoConfigCondiciones]
  )

  // RubiaAI informe (solo modal Nueva/Editar Oportunidad)
  const [plotAiInforme, setPlotAiInforme] = useState<string>('')
  const [plotAiInformeLoading, setPlotAiInformeLoading] = useState(false)
  const [plotAiInformeError, setPlotAiInformeError] = useState<string | null>(null)
  
  // Presupuestos
  const [presupuestos, setPresupuestos] = useState<PresupuestoVentaRecord[]>([])
  const [presupuestosFiltrados, setPresupuestosFiltrados] = useState<PresupuestoVentaRecord[]>([])
  const [filtroEstadoPresupuesto, setFiltroEstadoPresupuesto] = useState<string>('todos')
  const [busquedaPresupuesto, setBusquedaPresupuesto] = useState('')
  const [fechaDesdePresupuesto, setFechaDesdePresupuesto] = useState('')
  const [fechaHastaPresupuesto, setFechaHastaPresupuesto] = useState('')

  const etiquetaUrgencia = (u: UrgenciaProximaAccion): string | null => {
    if (u === 'vencida') return 'Acción vencida'
    if (u === 'hoy') return 'Acción hoy'
    if (u === 'semana') return 'Esta semana'
    return null
  }

  const whatsappHrefDesdeTelefono = (tel: string | null | undefined): string | null => {
    if (!tel?.trim()) return null
    const d = tel.replace(/\D/g, '')
    if (d.length < 8) return null
    const n = d.startsWith('54') ? d : `54${d.replace(/^0+/, '')}`
    return `https://wa.me/${n}`
  }

  const clientSearchReqId = useRef(0)

  const aplicarSeleccionCliente = useCallback((cliente: ClienteRecord) => {
    setClienteSeleccionado(cliente)
    setBusquedaCliente(cliente.nombre)
    setClientesEncontrados([])
    setFormOportunidad((prev) =>
      aplicarClienteAOportunidadForm(prev, cliente, oportunidades, !!oportunidadEditando)
    )
  }, [oportunidades, oportunidadEditando])

  useEffect(() => {
    try {
      sessionStorage.setItem(VENTAS_TAB_KEY, activeTab)
    } catch {
      /* ignore */
    }
  }, [activeTab])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key !== 'k' && e.key !== 'K') return
      e.preventDefault()
      if (activeTab === 'oportunidades') busquedaOportunidadRef.current?.focus()
      else if (activeTab === 'ventas') busquedaVentaRef.current?.focus()
      else busquedaPresupuestoRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeTab])

  useEffect(() => {
    setPlotAiInforme('')
    setPlotAiInformeError(null)
    setPlotAiInformeLoading(false)
  }, [mostrarModalOportunidad])

  // Cerrar dropdown al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (!target.closest('.export-dropdown')) {
        setDropdownDocumentosAbierto(null)
        setDropdownExportVentasAbierto(false)
      }
    }

    if (dropdownDocumentosAbierto !== null || dropdownExportVentasAbierto) {
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [dropdownDocumentosAbierto, dropdownExportVentasAbierto])

  const ventasPorEstado = useMemo(() => {
    const map: Record<(typeof VENTA_PIPELINE_ESTADOS)[number], Venta[]> = {
      Pendiente: [],
      Parcial: [],
      Pagado: [],
      Cancelado: []
    }
    for (const venta of ventasFiltradas) {
      const estado = venta.estado_pago as (typeof VENTA_PIPELINE_ESTADOS)[number]
      if (VENTA_PIPELINE_ESTADOS.includes(estado)) {
        map[estado].push(venta)
      } else {
        map.Pendiente.push(venta)
      }
    }
    for (const estado of VENTA_PIPELINE_ESTADOS) {
      map[estado].sort(compararVentasRecientes)
    }
    return map
  }, [ventasFiltradas])

  const ventasSinFactura = useMemo(
    () =>
      ventas
        .filter((v) => v.estado_pago !== 'Cancelado' && !idsVentasFacturadas.has(Number(v.id)))
        .sort(compararVentasRecientes),
    [ventas, idsVentasFacturadas]
  )

  const ventasSinFacturaTransferencia = useMemo(
    () => ventasSinFactura.filter((v) => ventaEsTransferencia(v)),
    [ventasSinFactura]
  )

  const ventasPorFacturarVisibles = useMemo(
    () =>
      filtroPorFacturarMedio === 'transferencia'
        ? ventasSinFacturaTransferencia
        : ventasSinFactura,
    [filtroPorFacturarMedio, ventasSinFactura, ventasSinFacturaTransferencia]
  )

  // Al entrar a «Por facturar», refrescar IDs facturados para no mostrar ventas ya emitidas.
  useEffect(() => {
    if (activeTab !== 'por-facturar' || ventas.length === 0) return
    let cancelled = false
    void (async () => {
      const sync = await apiService.listIdsVentasFacturadas(ventas.map((v) => Number(v.id)))
      if (cancelled || !sync.success || !sync.data) return
      setIdsVentasFacturadas((prev) => {
        const next = new Set(prev)
        for (const id of sync.data!) next.add(Number(id))
        return next
      })
    })()
    return () => {
      cancelled = true
    }
  }, [activeTab, ventas])

  const ventaTieneFactura = useCallback(
    (id: number) => idsVentasFacturadas.has(Number(id)),
    [idsVentasFacturadas]
  )

  const ventasDeClaude = useMemo(() => ventas.filter(esVentaClaude).length, [ventas])

  const ventaModal = useMemo(
    () => (ventaModalId != null ? ventas.find((v) => v.id === ventaModalId) ?? null : null),
    [ventaModalId, ventas]
  )

  const abrirVentaModal = useCallback((ventaId: number) => {
    setVentaModalId(ventaId)
    setDropdownDocumentosAbierto(null)
  }, [])

  const cerrarVentaModal = useCallback(() => {
    setVentaModalId(null)
    setDropdownDocumentosAbierto(null)
    setVentaMotivoAccion(null)
    setVentaMotivoTexto('')
    setVentaEditBusy(false)
  }, [])

  const actualizarComprobanteIaVenta = useCallback(
    (ventaId: number, ia: Venta['comprobante_pago_ia'], texto: string) => {
      const patch = { comprobante_pago_ia: ia ?? null, comprobante_pago_texto: texto }
      setVentas((prev) => prev.map((v) => (v.id === ventaId ? { ...v, ...patch } : v)))
      setVentasFiltradas((prev) => prev.map((v) => (v.id === ventaId ? { ...v, ...patch } : v)))
    },
    []
  )

  const ventaModalStamp = ventaModal
    ? `${ventaModal.id}:${ventaModal.updated_at}:${(ventaModal.items || []).map((i) => i.id).join(',')}`
    : ''

  useEffect(() => {
    if (ventaModalId == null) {
      setVentaAuditoria([])
      return
    }
    void apiService.listAuditoriaVenta(ventaModalId).then((r) => {
      if (r.success && r.data) setVentaAuditoria(r.data)
    })
  }, [ventaModalId, ventaModalStamp])

  useEffect(() => {
    if (!ventaModal) return
    const cuitInicial = ventaModal.cliente_dni_cuit || ''
    setVentaCabeceraDraft({
      cliente_nombre: ventaModal.cliente_nombre || '',
      cliente_telefono: ventaModal.cliente_telefono || '',
      cliente_email: ventaModal.cliente_email || '',
      cliente_dni_cuit: cuitInicial,
      cliente_condicion_iva: (ivaVentaCargadoRef.current = inferirCondicionIva(cuitInicial)),
      observaciones: ventaModal.observaciones || '',
      fecha_venta: isoToArgentinaDateKey(ventaModal.fecha_venta)
    })
    setVentaItemsDraft(
      Object.fromEntries(
        (ventaModal.items || []).map((it) => [
          it.id,
          {
            descripcion: it.descripcion || '',
            cantidad: String(it.cantidad ?? ''),
            precio_unitario: String(it.precio_unitario ?? ''),
            descuento: String(it.descuento ?? 0)
          }
        ])
      )
    )

    let cancelled = false
    const idCliente = ventaModal.id_cliente
    if (idCliente) {
      void apiService.getClientePorId(idCliente).then((cli) => {
        if (cancelled || !cli.success || !cli.data) return
        const iva = normalizarCondicionIvaCliente(cli.data.condicion_iva)
        if (!iva) return
        ivaVentaCargadoRef.current = iva
        setVentaCabeceraDraft((prev) => ({ ...prev, cliente_condicion_iva: iva }))
      })
    }
    return () => {
      cancelled = true
    }
  }, [ventaModalStamp])

  const refrescarVentaTrasCambio = async (ventaId: number) => {
    await loadData()
    const [ventaRes, itemsRes, aud] = await Promise.all([
      apiService.getVenta(ventaId),
      apiService.getItemsVenta(ventaId),
      apiService.listAuditoriaVenta(ventaId)
    ])
    const patch: Partial<Venta> = {}
    if (ventaRes.success && ventaRes.data) Object.assign(patch, ventaRes.data)
    if (itemsRes.success && itemsRes.data) patch.items = itemsRes.data
    if (Object.keys(patch).length > 0) {
      setVentas((prev) => prev.map((v) => (v.id === ventaId ? { ...v, ...patch } : v)))
      setVentasFiltradas((prev) => prev.map((v) => (v.id === ventaId ? { ...v, ...patch } : v)))
    }
    if (aud.success && aud.data) setVentaAuditoria(aud.data)
  }

  const subirComprobanteVentaDetalle = async (file: File | null) => {
    if (!ventaModal || !file) return
    if (ventaModal.estado_pago === 'Cancelado') {
      alert('Esta venta está cancelada. Cambiá el estado a Pendiente/Parcial/Pagado para adjuntar el comprobante.')
      return
    }
    setSubiendoComprobanteVenta(true)
    try {
      const res = await apiService.subirComprobantePagoVenta(ventaModal.id, file)
      if (!res.success || !res.data?.url) {
        throw new Error(res.error || 'No se pudo subir el comprobante')
      }
      const url = res.data.url
      setVentas((prev) =>
        prev.map((v) => (v.id === ventaModal.id ? { ...v, comprobante_pago_url: url } : v))
      )
      setVentasFiltradas((prev) =>
        prev.map((v) => (v.id === ventaModal.id ? { ...v, comprobante_pago_url: url } : v))
      )
    } catch (e: any) {
      alert(e?.message || 'Error al subir el comprobante')
    } finally {
      setSubiendoComprobanteVenta(false)
      if (comprobanteVentaInputRef.current) comprobanteVentaInputRef.current.value = ''
    }
  }

  const guardarCabeceraVentaDetalle = async (): Promise<boolean> => {
    if (!ventaModal || ventaModal.estado_pago === 'Cancelado') return false
    const nombre = ventaCabeceraDraft.cliente_nombre.trim()
    if (!nombre) {
      alert('El nombre del cliente es obligatorio')
      return false
    }
    setVentaEditBusy(true)
    try {
      const r = await apiService.actualizarVenta(ventaModal.id, {
        cliente_nombre: nombre,
        cliente_telefono: ventaCabeceraDraft.cliente_telefono.trim() || null,
        cliente_email: ventaCabeceraDraft.cliente_email.trim() || null,
        cliente_dni_cuit: ventaCabeceraDraft.cliente_dni_cuit.trim() || null,
        observaciones: ventaCabeceraDraft.observaciones,
        fecha_venta: ventaCabeceraDraft.fecha_venta
      })
      if (!r.success) throw new Error(r.error || 'No se pudo guardar')

      if (ventaModal.id_cliente && usuario?.id) {
        const iva = normalizarCondicionIvaCliente(ventaCabeceraDraft.cliente_condicion_iva)
        // Solo si el usuario la cambió en el modal: si no, se pisaría lo editado en la ficha mientras tanto.
        const ivaCambiada = iva && iva !== ivaVentaCargadoRef.current
        const cliUp = await apiService.actualizarClienteDatos(
          ventaModal.id_cliente,
          {
            condicion_iva: ivaCambiada ? iva : undefined,
            dni_cuit: ventaCabeceraDraft.cliente_dni_cuit.trim() || undefined,
            telefono: ventaCabeceraDraft.cliente_telefono.trim() || undefined,
            email: ventaCabeceraDraft.cliente_email.trim() || undefined
          },
          usuario.id
        )
        if (!cliUp.success) {
          console.warn('No se pudo guardar condición IVA del cliente:', cliUp.error)
        }
      }

      await refrescarVentaTrasCambio(ventaModal.id)
      return true
    } catch (error: any) {
      alert(error.message || 'No se pudo guardar la venta')
      return false
    } finally {
      setVentaEditBusy(false)
    }
  }

  const guardarItemVentaDetalle = async (itemId: number) => {
    if (!ventaModal || ventaModal.estado_pago === 'Cancelado') return
    const draft = ventaItemsDraft[itemId]
    if (!draft) return
    const descripcion = draft.descripcion.trim()
    const cantidad = Number(String(draft.cantidad).replace(',', '.'))
    const precio = Number(String(draft.precio_unitario).replace(',', '.'))
    const descuento = Number(String(draft.descuento).replace(',', '.')) || 0
    if (!descripcion) {
      alert('La descripción del ítem es obligatoria')
      return
    }
    if (!(cantidad > 0) || Number.isNaN(precio)) {
      alert('Cantidad y precio tienen que ser válidos')
      return
    }
    setVentaEditBusy(true)
    try {
      const r = await apiService.actualizarItemVentaDetalle({
        id: itemId,
        descripcion,
        cantidad,
        precio_unitario: precio,
        descuento
      })
      if (!r.success) throw new Error(r.error || 'No se pudo guardar el ítem')
      await refrescarVentaTrasCambio(ventaModal.id)
    } catch (error: any) {
      alert(error.message || 'No se pudo guardar el ítem')
    } finally {
      setVentaEditBusy(false)
    }
  }

  const confirmarMotivoVenta = async () => {
    if (!ventaModal || !ventaMotivoAccion) return
    const motivo = ventaMotivoTexto.trim()
    if (!motivo) {
      alert('Escribí por qué se elimina')
      return
    }
    setVentaEditBusy(true)
    try {
      if (ventaMotivoAccion.tipo === 'item' && ventaMotivoAccion.itemId) {
        const r = await apiService.eliminarItemVenta(ventaMotivoAccion.itemId, motivo)
        if (!r.success) throw new Error(r.error || 'No se pudo eliminar el ítem')
      } else {
        const r = await apiService.anularVentaConMotivo(ventaModal.id, motivo)
        if (!r.success) throw new Error(r.error || 'No se pudo eliminar la venta')
      }
      setVentaMotivoAccion(null)
      setVentaMotivoTexto('')
      await refrescarVentaTrasCambio(ventaModal.id)
    } catch (error: any) {
      alert(error.message || 'No se pudo completar la eliminación')
    } finally {
      setVentaEditBusy(false)
    }
  }

  const etiquetaAuditoriaVenta = (accion: string) => {
    if (accion === 'editar_item') return 'Editó ítem'
    if (accion === 'eliminar_item') return 'Eliminó ítem'
    if (accion === 'eliminar_venta') return 'Eliminó la venta'
    if (accion === 'agregar_item') return 'Agregó ítem'
    if (accion === 'editar_venta') return 'Editó la venta'
    return accion
  }

  const etiquetaAuditoriaPresupuesto = (row: PresupuestoVentaAuditoria) => {
    if (row.accion === 'creado') return 'creó el presupuesto'
    if (row.accion === 'editar') return 'editó el presupuesto'
    if (row.accion === 'generar_venta') return 'abrió generar venta'
    if (row.accion === 'estado') {
      const desde = typeof row.detalle?.desde === 'string' ? row.detalle.desde : ''
      const hasta = typeof row.detalle?.hasta === 'string' ? row.detalle.hasta : ''
      if (desde && hasta) {
        return `cambió el estado de ${labelEstadoPresupuesto(desde as EstadoPresupuestoCliente)} a ${labelEstadoPresupuesto(hasta as EstadoPresupuestoCliente)}`
      }
      return 'cambió el estado'
    }
    return row.accion
  }

  // Antigüedad sin respuesta (Administración → Configuraciones → Ventas y CRM).
  const diasTibio = useValorConfig('ventas.dias_presupuesto_tibio', 7)
  const diasFrio = useValorConfig('ventas.dias_presupuesto_frio', 21)

  // Probabilidad de cierre aprendida del historial (se recalcula al cambiar los datos).
  const modeloCierre = useMemo(() => crearModeloCierre(presupuestos, ventas), [presupuestos, ventas])

  const presupuestosPorEstado = useMemo(() => {
    const map: Record<EstadoPresupuestoCliente, PresupuestoVentaRecord[]> = {
      borrador: [],
      enviado: [],
      aceptado: [],
      rechazado: [],
      cancelado: [],
      convertido: []
    }
    for (const p of presupuestosFiltrados) {
      const estado = p.estado as EstadoPresupuestoCliente
      if (PRESUPUESTO_PIPELINE_ESTADOS.includes(estado)) {
        map[estado].push(p)
      } else {
        map.borrador.push(p)
      }
    }
    return map
  }, [presupuestosFiltrados])

  const presupuestoModal = useMemo(
    () =>
      presupuestoModalId != null
        ? presupuestos.find((p) => p.id === presupuestoModalId) ?? null
        : null,
    [presupuestoModalId, presupuestos]
  )

  const abrirPresupuestoModal = useCallback((id: number) => {
    setPresupuestoModalId(id)
  }, [])

  const cerrarPresupuestoModal = useCallback(() => {
    setPresupuestoModalId(null)
    setPresupuestoModalItems([])
    setPresupuestoAuditoria([])
    setPresupuestoModalLoading(false)
    setPresupuestoEditBusy(false)
    setPresupuestoItemsDraft([])
    setPresupuestoBusquedaArticulo('')
    setPresupuestoCategoriaArticulo('todas')
  }, [])

  useEffect(() => {
    if (presupuestoModalId == null) return
    let cancelled = false
    const run = async () => {
      setPresupuestoCatalogoLoading(true)
      try {
        const response = await apiService.getArticulosEmpresa(undefined, false)
        if (!cancelled && response.success && response.data) {
          setPresupuestoCatalogo(response.data.filter((a) => a.activo && !a.codigo?.startsWith('ART-')))
        }
      } catch (error) {
        console.error('Error cargando lista de precios del presupuesto:', error)
      } finally {
        if (!cancelled) setPresupuestoCatalogoLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [presupuestoModalId])

  const presupuestoCategoriasArticulos = useMemo(() => {
    const set = new Set<string>()
    for (const a of presupuestoCatalogo) {
      if (a.categoria?.trim()) set.add(a.categoria.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [presupuestoCatalogo])

  const presupuestoArticulosFiltrados = useMemo(() => {
    const q = presupuestoBusquedaArticulo.trim().toLowerCase()
    return presupuestoCatalogo.filter((a) => {
      if (presupuestoCategoriaArticulo !== 'todas' && (a.categoria || '') !== presupuestoCategoriaArticulo) {
        return false
      }
      if (!q) return true
      const tokens = q.split(/\s+/).filter(Boolean)
      const haystack = [a.nombre, a.codigo, a.descripcion, a.categoria]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return tokens.every((t) => haystack.includes(t))
    })
  }, [presupuestoCatalogo, presupuestoBusquedaArticulo, presupuestoCategoriaArticulo])

  const presupuestoListaActiva = useMemo((): TipoListaPrecioVentas => {
    return presupuestoCabeceraDraft.tipo_lista_precio === 'lista_2' ? 'lista_2' : 'lista_1'
  }, [presupuestoCabeceraDraft.tipo_lista_precio])

  useEffect(() => {
    if (presupuestoModalId == null || presupuestoModalLoading) return
    if (!presupuestoCatalogo.length) return
    setPresupuestoItemsDraft((prev) => {
      if (!prev.length) return prev
      let changed = false
      const next = prev.map((item) => {
        if (item.precioEditado) return item
        const art = matchArticuloCatalogo(item, presupuestoCatalogo)
        if (!art) return item
        // Misma fórmula que Lista de precios: neto Flexxus + IVA/recargos, o solo neto si «sacar IVA».
        const precio = resolvePrecioParaPresupuesto(
          art,
          presupuestoListaActiva,
          presupuestoSacarIva,
          presupuestoAjustesPrecios
        )
        if (precio == null) return item
        const precioStr = String(precio)
        if (
          item.precio_unitario === precioStr &&
          item.id_articulo_empresa === art.id &&
          (item.codigo_articulo || null) === (art.codigo || item.codigo_articulo || null)
        ) {
          return item
        }
        changed = true
        return {
          ...item,
          id_articulo_empresa: art.id,
          id_articulo_stock: art.id_articulo_stock ?? item.id_articulo_stock ?? null,
          codigo_articulo: art.codigo || item.codigo_articulo || null,
          precio_unitario: precioStr
        }
      })
      return changed ? next : prev
    })
  }, [
    presupuestoListaActiva,
    presupuestoCatalogo,
    presupuestoModalId,
    presupuestoModalLoading,
    presupuestoSacarIva,
    presupuestoAjustesPrecios
  ])

  const agregarArticuloPresupuestoDraft = useCallback(
    (articulo: ArticuloEmpresaRecord) => {
      if (
        presupuestoItemsDraft.some(
          (it) =>
            it.id_articulo_empresa === articulo.id ||
            (articulo.codigo &&
              it.codigo_articulo &&
              it.codigo_articulo.trim().toLowerCase() === articulo.codigo.trim().toLowerCase())
        )
      ) {
        alert('Este artículo ya está en la lista')
        return
      }
      const precio = resolvePrecioParaPresupuesto(
        articulo,
        presupuestoListaActiva,
        presupuestoSacarIva,
        presupuestoAjustesPrecios
      )
      if (precio == null) {
        alert(`Este artículo no tiene precio en ${labelListaPrecio(presupuestoListaActiva)}.`)
        return
      }
      setPresupuestoItemsDraft((prev) => [
        ...prev,
        {
          key: `n-${Date.now()}-${articulo.id}`,
          descripcion: descripcionEditableArticuloPresupuesto(articulo),
          cantidad: '1',
          precio_unitario: String(precio),
          descuento: '',
          codigo_articulo: articulo.codigo || null,
          id_articulo_stock: articulo.id_articulo_stock ?? null,
          id_articulo_empresa: articulo.id
        }
      ])
      setPresupuestoBusquedaArticulo('')
    },
    [presupuestoItemsDraft, presupuestoListaActiva, presupuestoSacarIva, presupuestoAjustesPrecios]
  )

  useEffect(() => {
    if (presupuestoModalId == null) {
      setPresupuestoAuditoria([])
      return
    }
    let cancelled = false
    const run = async () => {
      setPresupuestoModalLoading(true)
      const [detalle, aud] = await Promise.all([
        apiService.obtenerDetallePresupuestoVenta(presupuestoModalId),
        apiService.listAuditoriaPresupuestoVenta(presupuestoModalId)
      ])
      if (cancelled) return
      if (detalle.success && detalle.data) {
        setPresupuestoModalItems(detalle.data.items)
        setPresupuestos((prev) =>
          prev.map((p) =>
            p.id === presupuestoModalId ? { ...p, ...detalle.data!.presupuesto } : p
          )
        )
      } else {
        setPresupuestoModalItems([])
      }
      setPresupuestoAuditoria(aud.success && aud.data ? aud.data : [])
      setPresupuestoModalLoading(false)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [presupuestoModalId])

  useEffect(() => {
    if (!presupuestoModal || presupuestoModalLoading) return
    const dni = presupuestoModal.cliente_dni_cuit || ''
    setPresupuestoCabeceraDraft({
      cliente_nombre: presupuestoModal.cliente_nombre || '',
      cliente_telefono: presupuestoModal.cliente_telefono || '',
      cliente_email: presupuestoModal.cliente_email || '',
      cliente_dni_cuit: dni,
      cliente_empresa: presupuestoModal.cliente_empresa || '',
      cliente_direccion: presupuestoModal.cliente_direccion || '',
      cliente_condicion_iva: inferirCondicionIva(dni),
      fecha_vencimiento: presupuestoModal.fecha_vencimiento
        ? isoToArgentinaDateKey(presupuestoModal.fecha_vencimiento)
        : '',
      observaciones_cliente: presupuestoModal.observaciones_cliente || '',
      observaciones_internas: presupuestoModal.observaciones_internas || '',
      tipo_lista_precio:
        presupuestoModal.tipo_lista_precio === 'lista_1' || presupuestoModal.tipo_lista_precio === 'lista_2'
          ? presupuestoModal.tipo_lista_precio
          : '',
      formas_pago: Array.isArray(presupuestoModal.formas_pago)
        ? presupuestoModal.formas_pago.filter(Boolean)
        : []
    })
    setPresupuestoSacarIva(presupuestoTienePreciosSinIva(presupuestoModal.observaciones_internas))
    const lista: TipoListaPrecioVentas =
      presupuestoModal.tipo_lista_precio === 'lista_2' ? 'lista_2' : 'lista_1'
    setPresupuestoItemsDraft(
      presupuestoModalItems.map((it) => {
        const base: PresupuestoItemDraft = {
          key: `p-${it.id}`,
          id: it.id,
          descripcion: it.descripcion || '',
          cantidad: String(it.cantidad ?? ''),
          precio_unitario: String(it.precio_unitario ?? ''),
          descuento: (() => {
            const pct = porcentajeDesdeDescuentoPesos(
              Number(it.precio_unitario) || 0,
              Number(it.cantidad) || 0,
              Number(it.descuento) || 0
            )
            return pct > 0 ? String(pct) : ''
          })(),
          codigo_articulo: it.codigo_articulo,
          id_articulo_stock: it.id_articulo_stock
        }
        if (!presupuestoCatalogo.length) return base
        const art = matchArticuloCatalogo(base, presupuestoCatalogo)
        if (!art) return base
        const sacarIva = presupuestoTienePreciosSinIva(presupuestoModal.observaciones_internas)
        const precio = resolvePrecioParaPresupuesto(art, lista, sacarIva, presupuestoAjustesPrecios)
        if (precio == null) return base
        return {
          ...base,
          id_articulo_empresa: art.id,
          id_articulo_stock: art.id_articulo_stock ?? base.id_articulo_stock ?? null,
          codigo_articulo: art.codigo || base.codigo_articulo || null,
          // Conservar precio guardado del ítem; solo enriquecer ids de catálogo.
          precio_unitario: base.precio_unitario || String(precio)
        }
      })
    )

  }, [
    presupuestoModal,
    presupuestoModalLoading,
    presupuestoModalItems,
    presupuestoCatalogo,
    presupuestoAjustesPrecios
  ])

  useEffect(() => {
    if (!presupuestoModal?.id_cliente) return
    let cancelled = false
    void apiService.getClientePorId(presupuestoModal.id_cliente).then((cli) => {
      if (cancelled || !cli.success || !cli.data) return
      const iva = normalizarCondicionIvaCliente(cli.data.condicion_iva)
      if (!iva) return
      setPresupuestoCabeceraDraft((prev) => ({ ...prev, cliente_condicion_iva: iva }))
      if (esClienteIvaExento(iva)) setPresupuestoSacarIva(true)
    })
    return () => {
      cancelled = true
    }
  }, [presupuestoModal?.id, presupuestoModal?.id_cliente])

  useEffect(() => {
    if (!crmBootstrapped) return

    const ventaIdParam = searchParams.get('ventaId')
    const oportunidadIdParam = searchParams.get('oportunidadId')
    const nueva = searchParams.get('nueva')
    const tabParam = searchParams.get('tab')

    if (tabParam && tabIdsPermitidos(vistaPropia).includes(tabParam)) {
      setActiveTab(tabParam as VentasTabId)
      if (tabParam === 'presupuestos') {
        setMostrarModalPresupuesto(true)
      }
    }

    if (nueva === '1') {
      setActiveTab('ventas')
      setShowVentaRapida(true)
    }

    if (ventaIdParam) {
      const id = Number(ventaIdParam)
      if (Number.isFinite(id) && id > 0) {
        setActiveTab('ventas')
        abrirVentaModal(id)
      }
    }

    if (oportunidadIdParam) {
      const id = Number(oportunidadIdParam)
      const opp = oportunidades.find((o) => o.id === id)
      if (opp) {
        setActiveTab('oportunidades')
        setOportunidadEditando(opp)
        setMostrarModalOportunidad(true)
      }
    }

    if (ventaIdParam || oportunidadIdParam || nueva === '1' || tabParam) {
      const next = new URLSearchParams(searchParams)
      next.delete('ventaId')
      next.delete('oportunidadId')
      next.delete('nueva')
      next.delete('tab')
      setSearchParams(next, { replace: true })
    }
  }, [crmBootstrapped, searchParams, setSearchParams, oportunidades, abrirVentaModal])

  const irAPresupuestoDesdeLista = useCallback(() => {
    setActiveTab('presupuestos')
    setOportunidadParaPresupuesto(null)
    setMostrarModalPresupuesto(true)
  }, [])

  const generarInformePlotAiOportunidad = useCallback(async () => {
    setPlotAiInformeError(null)
    setPlotAiInforme('')
    setPlotAiInformeLoading(true)
    try {
      const cliente = formOportunidad.cliente_nombre?.trim() || 'Cliente sin nombre'
      const empresa = formOportunidad.cliente_empresa?.trim()
      const tel = formOportunidad.cliente_telefono?.trim()
      const email = formOportunidad.cliente_email?.trim()
      const desc = formOportunidad.descripcion?.trim()
      const valor = formOportunidad.valor_estimado?.trim()
      const etapa = formOportunidad.etapa
      const prob = formOportunidad.probabilidad_cierre
      const cierre = formOportunidad.fecha_cierre_estimada?.trim()

      const prompt = `Necesito un informe para una oportunidad de ventas en Plotlab. Respondé en español argentino, claro y accionable, con bullets cortos.

## Datos
- Cliente: ${cliente}${empresa ? ` (${empresa})` : ''}
- Contacto: ${[tel ? `Tel: ${tel}` : null, email ? `Email: ${email}` : null].filter(Boolean).join(' · ') || '—'}
- Etapa: ${etapa}
- Probabilidad: ${prob}%
- Valor estimado: ${valor ? `$${valor}` : '—'}
- Fecha cierre estimada: ${cierre || '—'}
- Descripción: ${desc || '—'}

## Pedidos del informe
1) Resumen ejecutivo (1-2 líneas)
2) Señales de riesgo y cómo mitigarlas
3) Próximas 3 acciones recomendadas (con texto sugerido para WhatsApp/llamada)
4) Datos que faltan y preguntas para el cliente
5) Recomendación de etapa próxima (si aplica)
`

      const text = await generateContent({
        contents: prompt,
        model: 'gemini-2.5-flash',
        useCompleteContext: false,
        useMemory: false,
        learnFromResponse: false,
        includeAppManual: false,
        userName: nombreOperador
      })
      setPlotAiInforme(text)
    } catch (e: any) {
      setPlotAiInformeError(e?.message || 'No se pudo generar el informe RubiaAI')
    } finally {
      setPlotAiInformeLoading(false)
    }
  }, [formOportunidad, nombreOperador])

  // Presupuestos compartidos: cualquier usuario logueado puede ver y gestionar el pipeline
  useEffect(() => {
    if (authLoading) return

    if (!usuario) {
      navigate('/')
      return
    }

    loadData()
  }, [usuario, navigate, authLoading])

  // Escuchar eventos de venta creada desde otros componentes
  useEffect(() => {
    const handleVentaCreada = (event: Event) => {
      const customEvent = event as CustomEvent
      console.log('Evento de venta creada recibido:', customEvent.detail)
      console.log('Recargando CRM...')
      // Esperar un momento para asegurar que la venta se guardó en la BD
      setTimeout(() => {
        loadData()
      }, 500)
    }

    window.addEventListener('venta-creada', handleVentaCreada)
    
    return () => {
      window.removeEventListener('venta-creada', handleVentaCreada)
    }
  }, []) // loadData no necesita estar en dependencias porque es estable

  // Función para verificar y crear recordatorios
  const verificarRecordatorios = async (oportunidades: OportunidadVenta[], ventas: Venta[]) => {
    if (!usuario) return

    try {
      const hoy = new Date()
      hoy.setHours(0, 0, 0, 0)
      const hoyISO = hoy.toISOString().split('T')[0]
      
      // Verificar oportunidades próximas a vencer (próximos 7 días)
      const fechaLimite = new Date()
      fechaLimite.setDate(fechaLimite.getDate() + 7)
      const fechaLimiteISO = fechaLimite.toISOString().split('T')[0]

      for (const opp of oportunidades) {
        if (!opp.activo || opp.etapa === 'Cerrado' || opp.etapa === 'Perdido') continue

        // Verificar si hay seguimientos pendientes (con fecha_proxima_accion en el pasado o hoy)
        if (opp.seguimientos && opp.seguimientos.length > 0) {
          const seguimientosPendientes = opp.seguimientos.filter(seg => {
            if (!seg.fecha_proxima_accion) return false
            const fechaAccion = new Date(seg.fecha_proxima_accion)
            fechaAccion.setHours(0, 0, 0, 0)
            return fechaAccion <= hoy
          })

          if (seguimientosPendientes.length > 0 && opp.id_vendedor === usuario.id) {
            await apiService.createNotification({
              user_id: usuario.id,
              title: `⏰ Seguimiento Pendiente: ${opp.cliente_nombre}`,
              description: `Tienes ${seguimientosPendientes.length} seguimiento(s) pendiente(s) para la oportunidad ${opp.numero_oportunidad}`,
              type: 'warning'
            })
          }
        }

        // Verificar oportunidades próximas a vencer
        if (opp.fecha_cierre_estimada && opp.id_vendedor === usuario.id) {
          const fechaCierre = new Date(opp.fecha_cierre_estimada)
          fechaCierre.setHours(0, 0, 0, 0)
          const fechaCierreISO = fechaCierre.toISOString().split('T')[0]
          
          if (fechaCierreISO >= hoyISO && fechaCierreISO <= fechaLimiteISO) {
            const diasRestantes = Math.ceil((fechaCierre.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24))
            await apiService.createNotification({
              user_id: usuario.id,
              title: `📅 Oportunidad Próxima a Vencer: ${opp.cliente_nombre}`,
              description: `La oportunidad ${opp.numero_oportunidad} vence en ${diasRestantes} día(s). Valor estimado: $${(opp.valor_estimado || 0).toLocaleString()}`,
              type: diasRestantes <= 2 ? 'error' : 'warning',
              oportunidad_id: opp.id
            })
          }
        }
      }

      // Verificar ventas pendientes de pago (más de 7 días)
      const fechaLimitePago = new Date()
      fechaLimitePago.setDate(fechaLimitePago.getDate() - 7)
      const fechaLimitePagoISO = fechaLimitePago.toISOString().split('T')[0]

      for (const venta of ventas) {
        if (venta.estado_pago === 'Pendiente' && venta.id_vendedor === usuario.id) {
          const fechaVenta = new Date(venta.fecha_venta)
          fechaVenta.setHours(0, 0, 0, 0)
          const fechaVentaISO = fechaVenta.toISOString().split('T')[0]
          
          if (fechaVentaISO <= fechaLimitePagoISO) {
            const diasPendiente = Math.ceil((hoy.getTime() - fechaVenta.getTime()) / (1000 * 60 * 60 * 24))
            await apiService.createNotification({
              user_id: usuario.id,
              title: `💰 Venta Pendiente de Pago: ${venta.cliente_nombre}`,
              description: `La venta ${venta.numero_venta} lleva ${diasPendiente} día(s) pendiente de pago. Monto: $${venta.valor_total.toLocaleString()}`,
              type: 'warning',
              venta_id: venta.id
            })
          }
        }
      }
    } catch (error) {
      console.error('Error verificando recordatorios:', error)
    }
  }

  const loadData = async () => {
    setLoading(true)
    try {
      // Todo en paralelo: antes eran 5 cargas en fila (y la de OP traía el tablero completo).
      const [oppResponse, ventasResponse, presupuestosResponse, ordenesResponse] = await Promise.all([
        // Oportunidades (solo las del vendedor en vista propia)
        apiService.obtenerOportunidadesVenta(idVendedorScope),
        // Ventas (vista propia: solo las del vendedor, igual que /caja)
        apiService.obtenerVentas(idVendedorScope),
        // Pipeline compartido: todos ven todos los presupuestos presenciales
        apiService.getPresupuestosVentasAdmin(),
        // OP para el selector del formulario de venta
        apiService.getOrdenesParaSelector()
      ])

      if (oppResponse.success && oppResponse.data) {
        setOportunidades(oppResponse.data)
        setOportunidadesFiltradas(oppResponse.data)
      }

      if (ventasResponse.success && ventasResponse.data) {
        setVentas(ventasResponse.data)
        setVentasFiltradas(ventasResponse.data)
      } else {
        console.error('Error cargando ventas:', ventasResponse.error)
        setVentas([])
        setVentasFiltradas([])
        setIdsVentasFacturadas(new Set())
      }

      if (presupuestosResponse.success && presupuestosResponse.data) {
        setPresupuestos(presupuestosResponse.data)
        setPresupuestosFiltrados(presupuestosResponse.data)
      } else {
        console.error('Error cargando presupuestos:', presupuestosResponse.error)
        setPresupuestos([])
        setPresupuestosFiltrados([])
      }

      if (ordenesResponse.success && ordenesResponse.data) {
        setOrdenesDisponibles(ordenesResponse.data)
      }

      // Facturadas antes de mostrar: sin ellas, «Por facturar» listaría ventas ya emitidas
      // (y Facturar emite en ARCA al instante). Los recordatorios sí van atrás.
      if (ventasResponse.success && ventasResponse.data) {
        const facturadasRes = await apiService.listIdsVentasFacturadas(ventasResponse.data.map((v) => Number(v.id)))
        if (facturadasRes.success && facturadasRes.data) {
          setIdsVentasFacturadas(new Set(facturadasRes.data.map((id) => Number(id))))
        }
      }
      if (oppResponse.success && oppResponse.data && ventasResponse.success && ventasResponse.data) {
        void verificarRecordatorios(oppResponse.data, ventasResponse.data)
      }
    } catch (error) {
      console.error('Error cargando datos:', error)
    } finally {
      setLoading(false)
      setLastDataRefresh(new Date())
      setCrmBootstrapped(true)
    }
  }

  const accionPresupuestoPdf = useCallback(
    async (presupuesto: PresupuestoVentaRecord, modo: 'pdf' | 'a4' | 'whatsapp' | 'email') => {
      const detalle = await apiService.obtenerDetallePresupuestoVenta(presupuesto.id)
      if (!detalle.success || !detalle.data) {
        alert(detalle.error || 'No se pudo cargar el presupuesto')
        return
      }
      const { presupuesto: p, items } = detalle.data
      try {
        if (modo === 'pdf') await descargarPresupuestoVentaPDF(p, items)
        else if (modo === 'a4') await descargarPresupuestoVentaA4(p, items)
        else if (modo === 'whatsapp') await enviarPresupuestoPorWhatsapp(p, items)
        else await enviarPresupuestoPorEmail(p, items)
        if (p.estado === 'borrador') {
          await apiService.actualizarEstadoPresupuestoVenta(p.id, 'enviado', undefined, actorPresupuesto)
          void loadData()
        }
      } catch (e) {
        console.error(e)
        alert('Error al generar o enviar el PDF')
      }
    },
    [actorPresupuesto]
  )

  const abrirVentaDesdePresupuesto = useCallback(
    async (presupuesto: PresupuestoVentaRecord, itemsYaCargados?: PresupuestoVentaItemRecord[]) => {
      if (presupuesto.id_venta_asociada) {
        cerrarPresupuestoModal()
        setActiveTab('ventas')
        abrirVentaModal(presupuesto.id_venta_asociada)
        return
      }

      let actual = presupuesto
      if (actual.estado !== 'aceptado' && actual.estado !== 'convertido') {
        const resEstado = await apiService.actualizarEstadoPresupuestoVenta(
          actual.id,
          'aceptado',
          undefined,
          actorPresupuesto
        )
        if (resEstado.success) {
          actual = resEstado.data
            ? { ...actual, ...resEstado.data, estado: 'aceptado' }
            : { ...actual, estado: 'aceptado' }
          setPresupuestos((prev) => prev.map((p) => (p.id === actual.id ? actual : p)))
        }
      }

      let items = itemsYaCargados && itemsYaCargados.length > 0 ? itemsYaCargados : presupuestoModalItems
      if (items.length === 0) {
        const detalle = await apiService.obtenerDetallePresupuestoVenta(presupuesto.id)
        if (!detalle.success || !detalle.data) {
          alert(detalle.error || 'No se pudieron cargar los ítems del presupuesto para armar la venta.')
          return
        }
        items = detalle.data.items
      }

      // Condición IVA del modal (si está abierto) → cliente → inferida por CUIT.
      let condicionIva: CondicionIvaCliente | null = null
      if (presupuestoModal?.id === presupuesto.id) {
        const fromDraft = normalizarCondicionIvaCliente(presupuestoCabeceraDraft.cliente_condicion_iva)
        condicionIva = fromDraft || null
      }
      if (!condicionIva && presupuesto.id_cliente) {
        const cli = await apiService.getClientePorId(presupuesto.id_cliente)
        if (cli.success && cli.data) {
          const fromCli = normalizarCondicionIvaCliente(cli.data.condicion_iva)
          condicionIva = fromCli || null
        }
      }
      if (!condicionIva) {
        condicionIva = inferirCondicionIva(
          presupuestoCabeceraDraft.cliente_dni_cuit || presupuesto.cliente_dni_cuit
        ) || null
      }

      // Persistir en ficha cliente antes de abrir venta rápida / facturación.
      if (presupuesto.id_cliente && usuario?.id && condicionIva) {
        const cliUp = await apiService.actualizarClienteDatos(
          presupuesto.id_cliente,
          {
            condicion_iva: condicionIva,
            dni_cuit:
              (presupuestoModal?.id === presupuesto.id
                ? presupuestoCabeceraDraft.cliente_dni_cuit
                : presupuesto.cliente_dni_cuit
              )?.trim() || undefined
          },
          usuario.id
        )
        if (!cliUp.success) {
          console.warn('No se pudo arrastrar condición IVA al cliente al generar venta:', cliUp.error)
        }
      }

      void apiService.registrarAuditoriaPresupuestoVenta({
        idPresupuesto: actual.id,
        accion: 'generar_venta',
        actor: actorPresupuesto,
        detalle: { condicion_iva: condicionIva }
      })
      cerrarPresupuestoModal()
      setPresupuestoParaVenta({
        presupuesto: actual,
        items,
        condicion_iva: condicionIva
      })
      setShowVentaRapida(true)
    },
    [
      abrirVentaModal,
      actorPresupuesto,
      cerrarPresupuestoModal,
      presupuestoCabeceraDraft.cliente_condicion_iva,
      presupuestoCabeceraDraft.cliente_dni_cuit,
      presupuestoModal?.id,
      presupuestoModalItems,
      usuario?.id
    ]
  )

  const actualizarEstadoPresupuestoModal = useCallback(
    async (presupuesto: PresupuestoVentaRecord, estado: EstadoPresupuestoCliente, motivoPerdida?: string) => {
      // Perder o cancelar pide el motivo (alimenta el tablero de rendimiento y a RubiaAI).
      if ((estado === 'rechazado' || estado === 'cancelado') && motivoPerdida == null) {
        setPerdidaPendiente({ presupuesto, estado })
        return
      }
      try {
        const res = await apiService.actualizarEstadoPresupuestoVenta(
          presupuesto.id,
          estado,
          undefined,
          motivoPerdida ? { ...actorPresupuesto, motivo: motivoPerdida } : actorPresupuesto
        )
        if (res.success && motivoPerdida) {
          await apiService.guardarMotivoPerdidaPresupuesto(presupuesto.id, motivoPerdida)
        }
        if (!res.success) {
          alert(res.error || 'No se pudo actualizar el estado del presupuesto.')
          return
        }
        const base = res.data ? { ...presupuesto, ...res.data, estado } : { ...presupuesto, estado }
        const actualizado = motivoPerdida ? { ...base, motivo_perdida: motivoPerdida } : base
        setPresupuestos((prev) => prev.map((p) => (p.id === presupuesto.id ? actualizado : p)))
        const aud = await apiService.listAuditoriaPresupuestoVenta(presupuesto.id)
        if (aud.success && aud.data) setPresupuestoAuditoria(aud.data)
        if (estado === 'aceptado' || (estado === 'convertido' && !actualizado.id_venta_asociada)) {
          await abrirVentaDesdePresupuesto(actualizado)
        }
      } catch (error) {
        console.error('Error actualizando estado de presupuesto:', error)
        alert(error instanceof Error ? error.message : 'No se pudo actualizar el estado del presupuesto.')
      }
    },
    [abrirVentaDesdePresupuesto, actorPresupuesto]
  )

  // --- Bandeja de RubiaAI y ficha 360: abrir lo que la tarea señala ---
  const abrirPresupuestoDesdeCrm = useCallback(
    (id: number) => {
      setFichaCliente(null)
      setActiveTab('presupuestos')
      abrirPresupuestoModal(id)
    },
    [abrirPresupuestoModal]
  )
  const abrirVentaDesdeCrm = useCallback(
    (id: number) => {
      setFichaCliente(null)
      setActiveTab('ventas')
      abrirVentaModal(id)
    },
    [abrirVentaModal]
  )
  const pasarAVentaDesdeCrm = useCallback(
    (idPresupuesto: number) => {
      const p = presupuestos.find((x) => x.id === idPresupuesto)
      if (!p) {
        alert('No encontré ese presupuesto en la lista cargada. Actualizá la página y probá de nuevo.')
        return
      }
      setActiveTab('presupuestos')
      void abrirVentaDesdePresupuesto(p)
    },
    [presupuestos, abrirVentaDesdePresupuesto]
  )
  /** Abre RubiaAI (agente Ventas) con la pregunta ya escrita. */
  const preguntarPlotAI = useCallback(
    (texto: string) => {
      setFichaCliente(null)
      navigate(
        `${window.location.pathname}${window.location.search}#agentes?agente=comercial&contexto=${encodeURIComponent('Ventas y presupuestos')}&q=${encodeURIComponent(texto.slice(0, 1500))}`
      )
    },
    [navigate]
  )
  const nuevoPresupuestoParaCliente = useCallback((c: Ficha360['cliente']) => {
    setFichaCliente(null)
    setOportunidadParaPresupuesto(null)
    setCopiaPresupuesto({
      cliente: {
        id_cliente: c.id ?? null,
        nombre: c.nombre || '',
        dni_cuit: c.dni_cuit || '',
        telefono: c.telefono || '',
        email: c.email || '',
        empresa: c.empresa || '',
        direccion: c.direccion || ''
      },
      observaciones_cliente: '',
      observaciones_internas: '',
      sin_iva: false,
      tipo_lista: 'lista_1',
      formas_pago: [],
      items: []
    })
    setMostrarModalPresupuesto(true)
  }, [])

  const guardarPresupuestoModal = useCallback(async () => {
    if (!presupuestoModal) return
    const nombre = presupuestoCabeceraDraft.cliente_nombre.trim()
    if (!nombre) {
      alert('El nombre del cliente no puede quedar vacío.')
      return
    }
    const items = presupuestoItemsDraft
      .filter((it) => it.id || it.descripcion.trim() || parseDecimalDraft(it.precio_unitario) > 0)
      .map((it) => ({
        id: it.id,
        descripcion: it.descripcion.trim() || 'Ítem',
        cantidad: parseDecimalDraft(it.cantidad),
        precio_unitario: parseDecimalDraft(it.precio_unitario),
        descuento: descuentoPesosDesdePct(
          parseDecimalDraft(it.precio_unitario),
          parseDecimalDraft(it.cantidad),
          clampDescuentoPct(parseDecimalDraft(it.descuento))
        ),
        codigo_articulo: it.codigo_articulo || null,
        id_articulo_stock: it.id_articulo_stock ?? null
      }))
    setPresupuestoEditBusy(true)
    try {
      const res = await apiService.actualizarPresupuestoVentaCompleto({
        id: presupuestoModal.id,
        actor: actorPresupuesto,
        cliente_nombre: nombre,
        cliente_telefono: presupuestoCabeceraDraft.cliente_telefono.trim() || null,
        cliente_email: presupuestoCabeceraDraft.cliente_email.trim() || null,
        cliente_dni_cuit: presupuestoCabeceraDraft.cliente_dni_cuit.trim() || null,
        cliente_empresa: presupuestoCabeceraDraft.cliente_empresa.trim() || null,
        cliente_direccion: presupuestoCabeceraDraft.cliente_direccion.trim() || null,
        fecha_vencimiento: presupuestoCabeceraDraft.fecha_vencimiento || null,
        observaciones_cliente: presupuestoCabeceraDraft.observaciones_cliente,
        observaciones_internas: marcarObservacionesPreciosSinIva(
          presupuestoCabeceraDraft.observaciones_internas,
          presupuestoSacarIva
        ),
        tipo_lista_precio: presupuestoCabeceraDraft.tipo_lista_precio || null,
        formas_pago: presupuestoCabeceraDraft.formas_pago,
        items
      })
      if (!res.success) {
        alert(res.error || 'No se pudo guardar el presupuesto.')
        return
      }

      if (presupuestoModal.id_cliente && usuario?.id) {
        const iva = normalizarCondicionIvaCliente(presupuestoCabeceraDraft.cliente_condicion_iva)
        const cliUp = await apiService.actualizarClienteDatos(
          presupuestoModal.id_cliente,
          {
            condicion_iva: iva || undefined,
            dni_cuit: presupuestoCabeceraDraft.cliente_dni_cuit.trim() || undefined,
            telefono: presupuestoCabeceraDraft.cliente_telefono.trim() || undefined,
            email: presupuestoCabeceraDraft.cliente_email.trim() || undefined,
            direccion: presupuestoCabeceraDraft.cliente_direccion.trim() || undefined
          },
          usuario.id
        )
        if (!cliUp.success) {
          console.warn('No se pudo guardar condición IVA del cliente:', cliUp.error)
        }
      }

      const detalle = await apiService.obtenerDetallePresupuestoVenta(presupuestoModal.id)
      if (detalle.success && detalle.data) {
        setPresupuestos((prev) =>
          prev.map((p) => (p.id === presupuestoModal.id ? { ...p, ...detalle.data!.presupuesto } : p))
        )
        setPresupuestoModalItems(detalle.data.items)
      } else if (res.data) {
        setPresupuestos((prev) => prev.map((p) => (p.id === presupuestoModal.id ? { ...p, ...res.data } : p)))
      }
      const aud = await apiService.listAuditoriaPresupuestoVenta(presupuestoModal.id)
      if (aud.success && aud.data) setPresupuestoAuditoria(aud.data)
    } catch (error) {
      alert(error instanceof Error ? error.message : 'No se pudo guardar el presupuesto.')
    } finally {
      setPresupuestoEditBusy(false)
    }
  }, [
    actorPresupuesto,
    presupuestoCabeceraDraft,
    presupuestoItemsDraft,
    presupuestoModal,
    presupuestoSacarIva,
    usuario?.id
  ])

  // Filtros oportunidades
  useEffect(() => {
    let filtradas = oportunidades
    
    if (filtroEtapa !== 'todas') {
      filtradas = filtradas.filter(o => o.etapa === filtroEtapa)
    }

    if (filtroAlertaSeguimiento === 'criticas') {
      filtradas = filtradas.filter((o) => oportunidadRequiereAtencionInmediata(o))
    } else if (filtroAlertaSeguimiento === 'con_alerta') {
      filtradas = filtradas.filter((o) => {
        if (!o.activo || o.etapa === 'Cerrado' || o.etapa === 'Perdido') return false
        return urgenciaProximaAccion(o) !== null
      })
    }
    
    if (busquedaOportunidad) {
      const busqueda = busquedaOportunidad.toLowerCase()
      filtradas = filtradas.filter(o =>
        o.cliente_nombre.toLowerCase().includes(busqueda) ||
        o.numero_oportunidad.toLowerCase().includes(busqueda) ||
        o.cliente_empresa?.toLowerCase().includes(busqueda) ||
        o.numero_op?.toLowerCase().includes(busqueda)
      )
    }
    
    setOportunidadesFiltradas(filtradas)
  }, [oportunidades, filtroEtapa, filtroAlertaSeguimiento, busquedaOportunidad])

  // Filtros ventas
  useEffect(() => {
    let filtradas = ventas
    
    // Filtro por estado de pago
    if (filtroEstadoPago !== 'todos') {
      filtradas = filtradas.filter(v => v.estado_pago === filtroEstadoPago)
    }

    if (filtroSoloSinFactura) {
      filtradas = filtradas.filter((v) => v.estado_pago !== 'Cancelado' && !idsVentasFacturadas.has(Number(v.id)))
    }
    
    if (filtroSoloClaude) {
      filtradas = filtradas.filter(esVentaClaude)
    }

    // Filtro por método de pago
    if (filtroMetodoPago !== 'todos') {
      filtradas = filtradas.filter(v => v.metodo_pago === filtroMetodoPago)
    }
    
    // Filtro por vendedor
    if (filtroVendedor !== 'todos') {
      filtradas = filtradas.filter(v => v.nombre_vendedor === filtroVendedor)
    }
    
    // Filtro por fecha (día calendario Argentina)
    if (fechaDesde) {
      filtradas = filtradas.filter((v) => ventaDiaArgentina(v) >= fechaDesde)
    }

    if (fechaHasta) {
      filtradas = filtradas.filter((v) => ventaDiaArgentina(v) <= fechaHasta)
    }
    
    // Búsqueda de texto
    if (busquedaVenta) {
      const busqueda = busquedaVenta.toLowerCase().trim()
      if (busqueda) {
        filtradas = filtradas.filter(v => {
          // Buscar en cliente_nombre
          if (v.cliente_nombre?.toLowerCase().includes(busqueda)) return true
          
          // Buscar en numero_venta
          if (v.numero_venta?.toLowerCase().includes(busqueda)) return true
          
          // Buscar en numero_op (si existe)
          if (v.numero_op && v.numero_op.toLowerCase().includes(busqueda)) return true
          
          // Buscar en cliente_empresa
          if (v.cliente_empresa && v.cliente_empresa.toLowerCase().includes(busqueda)) return true
          
          // Buscar en cliente_telefono
          if (v.cliente_telefono && v.cliente_telefono.toLowerCase().includes(busqueda)) return true
          
          // Buscar en cliente_email
          if (v.cliente_email && v.cliente_email.toLowerCase().includes(busqueda)) return true
          
          // Buscar en cliente_dni_cuit
          if (v.cliente_dni_cuit && v.cliente_dni_cuit.toLowerCase().includes(busqueda)) return true
          
          // Buscar en nombre_vendedor
          if (v.nombre_vendedor && v.nombre_vendedor.toLowerCase().includes(busqueda)) return true
          
          // Buscar en metodo_pago
          if (v.metodo_pago && v.metodo_pago.toLowerCase().includes(busqueda)) return true
          
          // Buscar en observaciones
          if (v.observaciones && v.observaciones.toLowerCase().includes(busqueda)) return true
          
          // Buscar en items de la venta (descripción de artículos)
          if (v.items && v.items.length > 0) {
            const encontradoEnItems = v.items.some(item => 
              item.descripcion?.toLowerCase().includes(busqueda) ||
              item.codigo_articulo?.toLowerCase().includes(busqueda) ||
              item.observaciones?.toLowerCase().includes(busqueda)
            )
            if (encontradoEnItems) return true
          }
          
          // Buscar en valor_total (convertir a string)
          if (v.valor_total && v.valor_total.toString().includes(busqueda)) return true
          
          return false
        })
      }
    }
    
    setVentasFiltradas(filtradas)
  }, [ventas, filtroEstadoPago, filtroSoloClaude, filtroSoloSinFactura, idsVentasFacturadas, filtroMetodoPago, filtroVendedor, fechaDesde, fechaHasta, busquedaVenta])

  // Filtros presupuestos
  useEffect(() => {
    let filtrados = presupuestos
    
    // Filtro por estado
    if (filtroEstadoPresupuesto !== 'todos') {
      filtrados = filtrados.filter(p => p.estado === filtroEstadoPresupuesto)
    }
    
    // Filtro por fecha desde
    if (fechaDesdePresupuesto) {
      filtrados = filtrados.filter(p => {
        const fechaCreacion = isoToArgentinaDateKey(p.fecha_creacion || '')
        return fechaCreacion >= fechaDesdePresupuesto
      })
    }
    
    // Filtro por fecha hasta
    if (fechaHastaPresupuesto) {
      filtrados = filtrados.filter(p => {
        const fechaCreacion = isoToArgentinaDateKey(p.fecha_creacion || '')
        return fechaCreacion <= fechaHastaPresupuesto
      })
    }
    
    // Búsqueda de texto
    if (busquedaPresupuesto) {
      const busqueda = busquedaPresupuesto.toLowerCase().trim()
      if (busqueda) {
        filtrados = filtrados.filter(p => {
          if (p.numero_presupuesto?.toLowerCase().includes(busqueda)) return true
          if (p.cliente_nombre?.toLowerCase().includes(busqueda)) return true
          if (p.cliente_empresa?.toLowerCase().includes(busqueda)) return true
          if (p.cliente_email?.toLowerCase().includes(busqueda)) return true
          if (coincideTelefono(p.cliente_telefono, busqueda)) return true
          if (p.observaciones_cliente?.toLowerCase().includes(busqueda)) return true
          if (p.observaciones_internas?.toLowerCase().includes(busqueda)) return true
          if (p.nombre_vendedor?.toLowerCase().includes(busqueda)) return true
          if (p.precio_total?.toString().includes(busqueda)) return true
          return false
        })
      }
    }
    
    setPresupuestosFiltrados(filtrados)
  }, [presupuestos, filtroEstadoPresupuesto, fechaDesdePresupuesto, fechaHastaPresupuesto, busquedaPresupuesto])

  // Buscar clientes
  useEffect(() => {
    if (busquedaCliente.trim().length < 1) {
      setClientesEncontrados([])
      return
    }

    const q = busquedaCliente.trim()
    const timer = setTimeout(async () => {
      const myReq = ++clientSearchReqId.current
      setBuscandoClientes(true)
      try {
        const response = await apiService.buscarClientes(q)
        if (myReq !== clientSearchReqId.current) return
        if (response.success && response.data) {
          if (!oportunidadEditando && response.data.length === 1 && q.length >= CLIENTE_AUTOPICK_MIN_CHARS) {
            aplicarSeleccionCliente(response.data[0])
          } else {
            setClientesEncontrados(response.data)
          }
        } else {
          setClientesEncontrados([])
        }
      } catch (error) {
        console.error('Error buscando clientes:', error)
        if (myReq === clientSearchReqId.current) {
          setClientesEncontrados([])
        }
      } finally {
        if (myReq === clientSearchReqId.current) {
          setBuscandoClientes(false)
        }
      }
    }, 200)

    return () => clearTimeout(timer)
  }, [busquedaCliente, oportunidadEditando, aplicarSeleccionCliente])

  const seleccionarCliente = aplicarSeleccionCliente

  const handleCrearOportunidad = () => {
    setOportunidadEditando(null)
    setClienteSeleccionado(null)
    setBusquedaCliente('')
    setFormOportunidad({
      cliente_nombre: '',
      cliente_telefono: '',
      cliente_email: '',
      cliente_dni_cuit: '',
      cliente_empresa: '',
      cliente_direccion: '',
      descripcion: '',
      valor_estimado: '',
      probabilidad_cierre: 50,
      etapa: 'Prospecto',
      fecha_cierre_estimada: '',
      observaciones: '',
      id_cliente: null,
      id_atencion_conversacion: null,
      origen: 'manual'
    })
    setMostrarModalOportunidad(true)
  }

  const handleCrearOportunidadDesdeChat = useCallback(
    (lead: {
      id?: number
      cliente_nombre: string
      cliente_telefono?: string
      cliente_email?: string
      descripcion?: string
    }) => {
      setOportunidadEditando(null)
      setClienteSeleccionado(null)
      setBusquedaCliente(lead.cliente_nombre)
      setFormOportunidad({
        cliente_nombre: lead.cliente_nombre,
        cliente_telefono: lead.cliente_telefono || '',
        cliente_email: lead.cliente_email || '',
        cliente_dni_cuit: '',
        cliente_empresa: '',
        cliente_direccion: '',
        descripcion: lead.descripcion || '',
        valor_estimado: '',
        probabilidad_cierre: 55,
        etapa: 'Prospecto',
        fecha_cierre_estimada: '',
        observaciones: 'Generado desde chat (Atención al público).',
        id_cliente: null,
        id_atencion_conversacion: lead.id ?? null,
        origen: 'chat'
      })
      setMostrarModalOportunidad(true)
    },
    []
  )

  const handleAceptarSugerida = useCallback((sugerida: OportunidadSugerida) => {
    setOportunidadEditando(null)
    setClienteSeleccionado(null)
    setBusquedaCliente(sugerida.cliente_nombre)
    const cierre = new Date()
    cierre.setDate(cierre.getDate() + 30)
    const cierreKey = cierre.toISOString().slice(0, 10)
    setFormOportunidad({
      cliente_nombre: sugerida.cliente_nombre,
      cliente_telefono: sugerida.cliente_telefono || '',
      cliente_email: sugerida.cliente_email || '',
      cliente_dni_cuit: sugerida.cliente_dni_cuit || '',
      cliente_empresa: sugerida.cliente_empresa || '',
      cliente_direccion: '',
      descripcion: sugerida.motivo,
      valor_estimado:
        sugerida.valor_sugerido != null && Number(sugerida.valor_sugerido) > 0
          ? String(sugerida.valor_sugerido)
          : '',
      probabilidad_cierre: sugerida.probabilidad_sugerida ?? 55,
      etapa: sugerida.tipo === 'chat' ? 'Calificación' : 'Prospecto',
      fecha_cierre_estimada: cierreKey,
      observaciones:
        sugerida.tipo === 'recompra'
          ? `Sugerida por recompra${sugerida.ultima_op_numero ? ` · última OP ${sugerida.ultima_op_numero}` : ''}.`
          : 'Sugerida desde lead de chat.',
      id_cliente: sugerida.id_cliente ?? null,
      id_atencion_conversacion: sugerida.id_atencion_conversacion ?? null,
      origen: sugerida.tipo === 'chat' ? 'chat' : 'sugerida_recompra'
    })
    setMostrarModalOportunidad(true)
  }, [])

  const handleEditarOportunidad = (oportunidad: OportunidadVenta) => {
    setOportunidadEditando(oportunidad)
    setClienteSeleccionado(null)
    setBusquedaCliente(oportunidad.cliente_nombre)
    setFormOportunidad({
      cliente_nombre: oportunidad.cliente_nombre,
      cliente_telefono: oportunidad.cliente_telefono || '',
      cliente_email: oportunidad.cliente_email || '',
      cliente_dni_cuit: oportunidad.cliente_dni_cuit || '',
      cliente_empresa: oportunidad.cliente_empresa || '',
      cliente_direccion: oportunidad.cliente_direccion || '',
      descripcion: oportunidad.descripcion || '',
      valor_estimado: oportunidad.valor_estimado?.toString() || '',
      probabilidad_cierre: oportunidad.probabilidad_cierre,
      etapa: oportunidad.etapa,
      fecha_cierre_estimada: oportunidad.fecha_cierre_estimada || '',
      observaciones: oportunidad.observaciones || '',
      id_cliente: oportunidad.id_cliente ?? null,
      id_atencion_conversacion: oportunidad.id_atencion_conversacion ?? null,
      origen: oportunidad.origen || 'manual'
    })
    setMostrarModalOportunidad(true)
  }

  const handleDuplicarOportunidad = (o: OportunidadVenta) => {
    setOportunidadEditando(null)
    setClienteSeleccionado(null)
    setBusquedaCliente(o.cliente_nombre)
    setFormOportunidad({
      cliente_nombre: o.cliente_nombre,
      cliente_telefono: o.cliente_telefono || '',
      cliente_email: o.cliente_email || '',
      cliente_dni_cuit: o.cliente_dni_cuit || '',
      cliente_empresa: o.cliente_empresa || '',
      cliente_direccion: o.cliente_direccion || '',
      descripcion: o.descripcion ? `${o.descripcion}\n\n(duplicado desde ${o.numero_oportunidad})` : `(duplicado desde ${o.numero_oportunidad})`,
      valor_estimado: o.valor_estimado != null ? String(o.valor_estimado) : '',
      probabilidad_cierre: o.probabilidad_cierre,
      etapa: 'Prospecto',
      fecha_cierre_estimada: '',
      observaciones: o.observaciones || '',
      id_cliente: o.id_cliente ?? null,
      id_atencion_conversacion: null,
      origen: 'manual'
    })
    setMostrarModalOportunidad(true)
  }

  const handleGuardarOportunidad = async () => {
    if (!usuario) return
    
    if (!formOportunidad.cliente_nombre.trim()) {
      alert('El nombre del cliente es obligatorio')
      return
    }

    try {
      if (oportunidadEditando) {
        // Actualizar
        const response = await apiService.actualizarOportunidadVenta(oportunidadEditando.id, {
          cliente_nombre: formOportunidad.cliente_nombre,
          cliente_telefono: formOportunidad.cliente_telefono || undefined,
          cliente_email: formOportunidad.cliente_email || undefined,
          cliente_dni_cuit: formOportunidad.cliente_dni_cuit || undefined,
          cliente_empresa: formOportunidad.cliente_empresa || undefined,
          cliente_direccion: formOportunidad.cliente_direccion || undefined,
          descripcion: formOportunidad.descripcion || undefined,
          valor_estimado: formOportunidad.valor_estimado ? parseFloat(formOportunidad.valor_estimado) : undefined,
          probabilidad_cierre: formOportunidad.probabilidad_cierre,
          etapa: formOportunidad.etapa,
          fecha_cierre_estimada: formOportunidad.fecha_cierre_estimada || undefined,
          observaciones: formOportunidad.observaciones || undefined,
          id_cliente: formOportunidad.id_cliente || undefined
        })
        
        if (response.success) {
          await loadData()
          setMostrarModalOportunidad(false)
        } else {
          alert('Error al actualizar oportunidad: ' + response.error)
        }
      } else {
        // Buscar o crear cliente si no está seleccionado
        let idClienteFinal = formOportunidad.id_cliente
        if (!idClienteFinal && formOportunidad.cliente_nombre.trim()) {
          const clienteResponse = await apiService.buscarOCrearCliente({
            nombre: formOportunidad.cliente_nombre,
            dni_cuit: formOportunidad.cliente_dni_cuit || undefined,
            telefono: formOportunidad.cliente_telefono || undefined,
            email: formOportunidad.cliente_email || undefined,
            direccion: formOportunidad.cliente_direccion || undefined
          })
          if (clienteResponse.success && clienteResponse.data) {
            idClienteFinal = clienteResponse.data.id
          }
        }

        // Crear
        const response = await apiService.crearOportunidadVenta({
          cliente_nombre: formOportunidad.cliente_nombre,
          cliente_telefono: formOportunidad.cliente_telefono || undefined,
          cliente_email: formOportunidad.cliente_email || undefined,
          cliente_dni_cuit: formOportunidad.cliente_dni_cuit || undefined,
          cliente_empresa: formOportunidad.cliente_empresa || undefined,
          cliente_direccion: formOportunidad.cliente_direccion || undefined,
          descripcion: formOportunidad.descripcion || undefined,
          valor_estimado: formOportunidad.valor_estimado ? parseFloat(formOportunidad.valor_estimado) : undefined,
          probabilidad_cierre: formOportunidad.probabilidad_cierre,
          etapa: formOportunidad.etapa,
          fecha_cierre_estimada: formOportunidad.fecha_cierre_estimada || undefined,
          id_vendedor: usuario.id,
          nombre_vendedor: nombreOperador,
          observaciones: formOportunidad.observaciones || undefined,
          id_cliente: idClienteFinal || undefined,
          id_atencion_conversacion: formOportunidad.id_atencion_conversacion || undefined,
          origen: formOportunidad.origen || 'manual'
        })
        
        if (response.success) {
          await loadData()
          setMostrarModalOportunidad(false)
        } else {
          alert('Error al crear oportunidad: ' + response.error)
        }
      }
    } catch (error: any) {
      console.error('Error guardando oportunidad:', error)
      alert('Error al guardar oportunidad: ' + error.message)
    }
  }

  const handleAgregarSeguimiento = (oportunidad: OportunidadVenta) => {
    setOportunidadParaSeguimiento(oportunidad)
    setFormSeguimiento({
      tipo_seguimiento: 'Llamada',
      descripcion: '',
      proxima_accion: '',
      fecha_proxima_accion: ''
    })
    setMostrarModalSeguimiento(true)
  }

  const handleGuardarSeguimiento = async () => {
    if (!usuario || !oportunidadParaSeguimiento) return
    
    if (!formSeguimiento.descripcion.trim()) {
      alert('La descripción es obligatoria')
      return
    }

    try {
      const response = await apiService.crearSeguimientoVenta({
        id_oportunidad: oportunidadParaSeguimiento.id,
        tipo_seguimiento: formSeguimiento.tipo_seguimiento,
        descripcion: formSeguimiento.descripcion,
        proxima_accion: formSeguimiento.proxima_accion || undefined,
        fecha_proxima_accion: formSeguimiento.fecha_proxima_accion || undefined,
        id_usuario: usuario.id,
        nombre_usuario: nombreOperador
      })
      
      if (response.success) {
        await loadData()
        setMostrarModalSeguimiento(false)
      } else {
        alert('Error al crear seguimiento: ' + response.error)
      }
    } catch (error: any) {
      console.error('Error guardando seguimiento:', error)
      alert('Error al guardar seguimiento: ' + error.message)
    }
  }

  const handleConvertirAVenta = (oportunidad: OportunidadVenta) => {
    setOportunidadParaConvertir(oportunidad)
    setFormVenta({
      id_op: '',
      numero_op: '',
      valor_total: oportunidad.valor_estimado?.toString() || '',
      metodo_pago: 'Efectivo',
      estado_pago: 'Pendiente',
      fecha_venta: getArgentinaDateString(),
      observaciones: ''
    })
    setItemsVenta([])
    setBusquedaArticulo('')
    setArticulosEncontrados([])
    setMostrarModalConvertir(true)
  }

  const buscarArticulos = async () => {
    if (!busquedaArticulo.trim() || busquedaArticulo.trim().length < 2) {
      setArticulosEncontrados([])
      return
    }

    setBuscandoArticulos(true)
    try {
      const response = await apiService.getArticulosStock(busquedaArticulo.trim(), false)
      if (response.success && response.data) {
        setArticulosEncontrados(response.data)
      } else {
        setArticulosEncontrados([])
      }
    } catch (error) {
      console.error('Error buscando artículos:', error)
      setArticulosEncontrados([])
    } finally {
      setBuscandoArticulos(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      buscarArticulos()
    }, 500)

    return () => clearTimeout(timer)
  }, [busquedaArticulo])

  const agregarArticuloAVenta = (articulo: ArticuloStock) => {
    if (itemsVenta.some(item => item.id_articulo_stock === articulo.id)) {
      alert('Este artículo ya está en la lista')
      return
    }

    const nuevoItem = {
      id_articulo_stock: articulo.id,
      codigo_articulo: articulo.codigo || undefined,
      descripcion: articulo.descripcion,
      cantidad: 1,
      precio_unitario: articulo.precio || 0,
      descuento: 0,
      observaciones: articulo.stock !== null && articulo.stock <= 0 ? 'Stock agotado' : undefined
    }

    setItemsVenta([...itemsVenta, nuevoItem])
    setBusquedaArticulo('')
    setArticulosEncontrados([])
    calcularValorTotal([...itemsVenta, nuevoItem])
  }

  const eliminarItemVenta = (index: number) => {
    const nuevosItems = itemsVenta.filter((_, i) => i !== index)
    setItemsVenta(nuevosItems)
    calcularValorTotal(nuevosItems)
  }

  const actualizarItemVenta = (index: number, campo: string, valor: any) => {
    const nuevosItems = [...itemsVenta]
    nuevosItems[index] = { ...nuevosItems[index], [campo]: valor }
    
    // Recalcular precio_total si cambia cantidad, precio_unitario o descuento
    if (campo === 'cantidad' || campo === 'precio_unitario' || campo === 'descuento') {
      // No actualizamos precio_total directamente, se calcula en el backend
    }
    
    setItemsVenta(nuevosItems)
    calcularValorTotal(nuevosItems)
  }

  const calcularValorTotal = (items: typeof itemsVenta) => {
    const total = items.reduce((sum, item) => {
      const precioItem = (item.precio_unitario * item.cantidad) - item.descuento
      return sum + precioItem
    }, 0)
    setFormVenta(prev => ({ ...prev, valor_total: total.toFixed(2) }))
  }

  const handleEditarVenta = (venta: Venta) => {
    setVentaEditando(venta)
    setItemsVentaEditando(venta.items || [])
    setBusquedaArticuloEditar('')
    setArticulosEncontradosEditar([])
    setMostrarModalEditarVenta(true)
  }

  const emitirFacturaAfipDesdeVenta = async (
    venta: Venta,
    opts?: { persistirCabeceraModal?: boolean }
  ) => {
    if (facturandoAfipId != null) return
    setDropdownDocumentosAbierto(null)

    let ventaEmit = venta
    let overrides:
      | {
          cliente_nombre?: string
          cliente_dni_cuit?: string | null
          cliente_condicion_iva?: CondicionIvaCliente | '' | null
        }
      | undefined

    if (opts?.persistirCabeceraModal && ventaModalId === venta.id) {
      const ok = await guardarCabeceraVentaDetalle()
      if (!ok) return
      ventaEmit = {
        ...venta,
        cliente_nombre: ventaCabeceraDraft.cliente_nombre.trim() || venta.cliente_nombre,
        cliente_telefono: ventaCabeceraDraft.cliente_telefono.trim() || null,
        cliente_email: ventaCabeceraDraft.cliente_email.trim() || null,
        cliente_dni_cuit: ventaCabeceraDraft.cliente_dni_cuit.trim() || null
      }
      overrides = {
        cliente_nombre: ventaEmit.cliente_nombre,
        cliente_dni_cuit: ventaEmit.cliente_dni_cuit,
        // Sin cambio en el modal, la condición sale de la ficha del cliente al momento de emitir.
        cliente_condicion_iva:
          ventaCabeceraDraft.cliente_condicion_iva !== ivaVentaCargadoRef.current
            ? ventaCabeceraDraft.cliente_condicion_iva
            : undefined
      }
    }

    setFacturandoAfipId(ventaEmit.id)
    const clienteEmision = ventaEmit.cliente_nombre || 'Consumidor final'
    const totalEmision = Number(ventaEmit.valor_total) || 0
    try {
      const resultado = await emitirFacturaDesdeVenta(
        ventaEmit,
        (etapa) => {
          setEmisionAfip((prev) => (prev ? { ...prev, etapa } : prev))
        },
        overrides,
        {
          // La factura sale a ARCA y no se deshace: mostrar qué se emite y pedir el OK.
          confirmar: (datos) => {
            if (!window.confirm(textoConfirmacionFactura(datos))) return false
            setEmisionAfip({
              cliente: datos.cliente || clienteEmision,
              total: totalEmision,
              letra: letraComprobante(datos.tipo),
              etapa: 'comprobante',
              resultado: null
            })
            return true
          }
        }
      )
      if (resultado.cancelado) return
      setEmisionAfip((prev) =>
        prev
          ? { ...prev, etapa: 'cae', resultado }
          : { cliente: clienteEmision, total: totalEmision, letra: null, etapa: 'cae', resultado }
      )
      if (resultado.ok) {
        setIdsVentasFacturadas((prev) => {
          const next = new Set(prev)
          next.add(Number(ventaEmit.id))
          return next
        })
        const sync = await apiService.listIdsVentasFacturadas(
          ventas.map((v) => Number(v.id)).concat(Number(ventaEmit.id))
        )
        if (sync.success && sync.data) {
          setIdsVentasFacturadas((prev) => {
            const next = new Set(prev)
            for (const id of sync.data!) next.add(Number(id))
            next.add(Number(ventaEmit.id))
            return next
          })
        }
      }
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'No se pudo emitir la factura.'
      setEmisionAfip((prev) => (prev ? { ...prev, resultado: { ok: false, mensaje } } : prev))
    } finally {
      setFacturandoAfipId(null)
    }
  }

  useEffect(() => {
    if (!mostrarModalEditarVenta) return
    
    const timer = setTimeout(() => {
      if (!busquedaArticuloEditar.trim() || busquedaArticuloEditar.trim().length < 2) {
        setArticulosEncontradosEditar([])
        return
      }

      setBuscandoArticulosEditar(true)
      apiService.getArticulosStock(busquedaArticuloEditar.trim(), false)
        .then(response => {
          if (response.success && response.data) {
            setArticulosEncontradosEditar(response.data)
          } else {
            setArticulosEncontradosEditar([])
          }
        })
        .catch(error => {
          console.error('Error buscando artículos:', error)
          setArticulosEncontradosEditar([])
        })
        .finally(() => {
          setBuscandoArticulosEditar(false)
        })
    }, 500)

    return () => clearTimeout(timer)
  }, [busquedaArticuloEditar, mostrarModalEditarVenta])

  const agregarArticuloAVentaEditando = async (articulo: ArticuloStock) => {
    if (!ventaEditando) return
    
    if (itemsVentaEditando.some(item => item.id_articulo_stock === articulo.id)) {
      alert('Este artículo ya está en la lista')
      return
    }

    // Con ítems, el total pasa a ser la suma de los ítems: avisar si había un total cargado a mano
    if (itemsVentaEditando.length === 0 && Number(ventaEditando.valor_total) > 0) {
      const totalActual = Number(ventaEditando.valor_total).toLocaleString('es-AR', { minimumFractionDigits: 2 })
      if (
        !confirm(
          `Esta venta tiene un total cargado a mano de $${totalActual} y todavía no tiene ítems.\n\n` +
            'Al agregar el primer ítem, el total pasa a ser la suma de los ítems. ¿Continuar?'
        )
      ) {
        return
      }
    }

    try {
      const response = await apiService.agregarItemVenta({
        id_venta: ventaEditando.id,
        id_articulo_stock: articulo.id,
        codigo_articulo: articulo.codigo || undefined,
        descripcion: articulo.descripcion,
        cantidad: 1,
        precio_unitario: articulo.precio || 0,
        descuento: 0,
        observaciones: articulo.stock !== null && articulo.stock <= 0 ? 'Stock agotado' : undefined
      })

      if (response.success) {
        await loadData()
        // Recargar la venta actualizada
        const ventasResponse = await apiService.obtenerVentas(idVendedorScope)
        if (ventasResponse.success && ventasResponse.data) {
          const ventaActualizada = ventasResponse.data.find(v => v.id === ventaEditando.id)
          if (ventaActualizada) {
            setVentaEditando(ventaActualizada)
            setItemsVentaEditando(ventaActualizada.items || [])
          }
        }
        setBusquedaArticuloEditar('')
        setArticulosEncontradosEditar([])
      } else {
        alert('Error al agregar item: ' + response.error)
      }
    } catch (error: any) {
      console.error('Error agregando artículo:', error)
      alert('Error al agregar artículo: ' + error.message)
    }
  }

  const eliminarItemVentaEditando = async (itemId: number) => {
    if (!ventaEditando) return

    const motivo = window.prompt('¿Por qué se elimina este ítem?')
    if (!motivo?.trim()) return

    try {
      const response = await apiService.eliminarItemVenta(itemId, motivo.trim())
      if (response.success) {
        await loadData()
        // Recargar la venta actualizada
        const ventasResponse = await apiService.obtenerVentas(idVendedorScope)
        if (ventasResponse.success && ventasResponse.data) {
          const ventaActualizada = ventasResponse.data.find(v => v.id === ventaEditando.id)
          if (ventaActualizada) {
            setVentaEditando(ventaActualizada)
            setItemsVentaEditando(ventaActualizada.items || [])
          }
        }
      } else {
        alert('Error al eliminar item: ' + response.error)
      }
    } catch (error: any) {
      console.error('Error eliminando item:', error)
      alert('Error al eliminar item: ' + error.message)
    }
  }

  const actualizarEstadoPagoVenta = async (venta: Venta, nuevoEstado: 'Pendiente' | 'Parcial' | 'Pagado' | 'Cancelado') => {
    if (nuevoEstado === 'Pagado' || nuevoEstado === 'Parcial') {
      setCobroCajaModal({ venta, estadoDestino: nuevoEstado })
      return
    }

    if (!supabase) {
      alert('Error: Supabase no está inicializado')
      return
    }

    try {
      const response = await apiService.actualizarVenta(venta.id, { estado_pago: nuevoEstado })
      if (!response.success) throw new Error(response.error || 'Error al actualizar estado')

      const { dispararSyncCajaVenta } = await import('../features/control-cajas/plotlabVentaCajaSync')
      dispararSyncCajaVenta(
        { ...venta, estado_pago: nuevoEstado },
        {
          actorId: usuario?.id,
          actorNombre: nombreVisible || usuario?.nombre,
          esAdmin: isAdmin
        }
      )

      await loadData()
    } catch (error: any) {
      console.error('Error actualizando estado de pago:', error)
      alert('Error al actualizar estado de pago: ' + error.message)
    }
  }

  const confirmarCobroCaja = async (data: {
    cajaSlug: string
    montoPagado?: number
    fechaPago?: string
    observaciones?: string
  }) => {
    if (!cobroCajaModal) return
    const { venta, estadoDestino } = cobroCajaModal
    const montoEsteCobro = Number(data.montoPagado) || 0
    if (montoEsteCobro <= 0) throw new Error('Indicá el monto de este cobro')

    const reg = await apiService.registrarCobroVenta({
      id_venta: venta.id,
      monto: montoEsteCobro,
      fecha_pago: data.fechaPago || null,
      metodo_pago: venta.metodo_pago || null,
      caja_slug: data.cajaSlug,
      usuario_nombre: nombreVisible || usuario?.nombre || null,
      observaciones:
        data.observaciones ||
        (estadoDestino === 'Parcial' ? 'Cobro parcial' : 'Cobro saldo / total')
    })
    if (!reg.success || !reg.data) throw new Error(reg.error || 'No se pudo registrar el cobro')

    const ventaAct = { ...venta, ...reg.data.venta, caja_slug_cobro: data.cajaSlug }
    await forceResyncVenta(ventaAct, {
      cajaSlug: data.cajaSlug,
      actorId: usuario?.id,
      actorNombre: nombreVisible || usuario?.nombre,
      esAdmin: isAdmin
    })

    try {
      await generarReciboCobrosVentaPDFCompleto(ventaAct, reg.data.cobros || [])
    } catch (ex) {
      console.warn('No se pudo generar PDF de cobros', ex)
    }

    await loadData()
  }

  const handleResyncCajaVenta = async (venta: Venta) => {
    setResyncVentaId(venta.id)
    try {
      const r = await forceResyncVenta(venta, {
        actorId: usuario?.id,
        actorNombre: nombreVisible || usuario?.nombre,
        esAdmin: isAdmin
      })
      if (!r.ok && !r.omitido) alert(r.error)
    } finally {
      setResyncVentaId(null)
    }
  }

  const actualizarMetodoPagoVenta = async (
    venta: Venta,
    nuevoMetodo: 'Efectivo' | 'Transferencia' | 'Tarjeta' | 'Cheque' | 'Cuenta Corriente' | 'Otro'
  ) => {
    if (nuevoMetodo === venta.metodo_pago) return

    try {
      if (nuevoMetodo === 'Cuenta Corriente') {
        const hab = venta.id_cliente
          ? await apiService.clienteHabilitadoCuentaCorriente(venta.id_cliente)
          : { success: true, data: false }
        if (!hab.success || !hab.data) {
          alert(
            hab.error ||
              'Este cliente no está habilitado para cuenta corriente. Hay que darlo de alta y aprobarlo antes de vender a cuenta.'
          )
          return
        }
      }

      const r = await apiService.actualizarVenta(venta.id, { metodo_pago: nuevoMetodo })
      if (!r.success) {
        alert('Error al actualizar método de pago: ' + (r.error || 'desconocido'))
        return
      }
      await forceResyncVenta(
        { ...venta, metodo_pago: nuevoMetodo },
        {
          actorId: usuario?.id,
          actorNombre: nombreVisible || usuario?.nombre,
          esAdmin: isAdmin
        }
      )
      await loadData()
    } catch (error: any) {
      console.error('Error actualizando método de pago:', error)
      alert('Error al actualizar método de pago: ' + error.message)
    }
  }

  const ventaTieneOp = (venta: Venta) =>
    Boolean(venta.numero_op?.trim()) || (venta.id_op != null && venta.id_op > 0)

  const alternarVentaClaude = async (venta: Venta) => {
    setVentaEditBusy(true)
    try {
      const r = await apiService.actualizarVenta(venta.id, {
        origen: esVentaClaude(venta) ? 'equipo' : 'claude'
      })
      if (!r.success) throw new Error(r.error || 'No se pudo cambiar la etiqueta')
      await loadData()
    } catch (error) {
      alert(error instanceof Error ? error.message : 'No se pudo cambiar la etiqueta')
    } finally {
      setVentaEditBusy(false)
    }
  }

  const handleConvertirVentaAOP = async (venta: Venta) => {
    if (!usuario) {
      alert('Debes estar autenticado para convertir la venta a OP')
      return
    }

    if (venta.id_pedido_cliente) {
      if (
        !confirm(
          'Esta venta proviene de un pedido del portal. Se creará la OP con brief, archivos y se vinculará la venta existente. ¿Continuar?'
        )
      ) {
        return
      }
      try {
        const response = await apiService.convertirPedidoAOp({
          id_pedido: venta.id_pedido_cliente,
          id_usuario_convertidor: usuario.id,
          nombre_usuario_convertidor: nombreOperador,
          sector_inicial: 'Ingreso y Peritaje'
        })
        if (response.success && response.data) {
          const d = response.data
          alert(`Pedido convertido a OP ${d.numero_op}${d.numero_venta ? ` · Venta ${d.numero_venta}` : ''}`)
          navigate(`/op/${encodeURIComponent(d.numero_op || String(d.id_op))}`)
        } else {
          alert(response.error || 'No se pudo convertir el pedido a OP')
        }
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Error desconocido'
        alert('Error al convertir pedido a OP: ' + msg)
      }
      return
    }

    // Se elige en qué columna entra la OP.
    setVentaAOp(venta)
  }

  const handleGuardarVenta = async () => {
    if (!usuario || !oportunidadParaConvertir) return
    
    if (!formVenta.numero_op.trim()) {
      alert('El número de OP es obligatorio')
      return
    }
    
    if (!formVenta.valor_total || parseFloat(formVenta.valor_total) <= 0) {
      alert('El valor total debe ser mayor a 0')
      return
    }

    if (formVenta.metodo_pago === 'Cuenta Corriente') {
      const idCliente = oportunidadParaConvertir.id_cliente
      const hab = idCliente
        ? await apiService.clienteHabilitadoCuentaCorriente(idCliente)
        : { success: true, data: false }
      if (!hab.success || !hab.data) {
        alert(
          hab.error ||
            'Este cliente no está habilitado para cuenta corriente. Hay que darlo de alta y aprobarlo antes de vender a cuenta.'
        )
        return
      }
    }

    // Buscar ID de la OP
    const orden = ordenesDisponibles.find(o => o.numero_op === formVenta.numero_op)
    if (!orden) {
      alert('No se encontró la OP especificada')
      return
    }

    try {
      // Crear venta
      const response = await apiService.crearVentaDesdeOportunidad({
        id_oportunidad: oportunidadParaConvertir.id,
        id_op: orden.id,
        numero_op: formVenta.numero_op,
        valor_total: parseFloat(formVenta.valor_total),
        metodo_pago: formVenta.metodo_pago,
        estado_pago: formVenta.estado_pago,
        fecha_venta: formVenta.fecha_venta,
        id_vendedor: usuario.id,
        nombre_vendedor: nombreOperador,
        observaciones: formVenta.observaciones || undefined
      })
      
      if (response.success && response.data) {
        // Agregar items si hay. Con ítems el total queda como la suma de los ítems,
        // así que un ítem que falla dejaría la venta con menos total: se avisa.
        const itemsFallados: string[] = []
        if (itemsVenta.length > 0) {
          for (const item of itemsVenta) {
            const itemRes = await apiService.agregarItemVenta({
              id_venta: response.data.id,
              id_articulo_stock: item.id_articulo_stock,
              codigo_articulo: item.codigo_articulo,
              descripcion: item.descripcion,
              cantidad: item.cantidad,
              precio_unitario: item.precio_unitario,
              descuento: item.descuento,
              observaciones: item.observaciones
            })
            if (!itemRes.success) itemsFallados.push(`${item.descripcion}: ${itemRes.error || 'error'}`)
          }
          if (itemsFallados.length > 0) {
            alert(
              `La venta se creó, pero no se pudieron agregar estos ítems:\n\n${itemsFallados.join('\n')}\n\n` +
                'Revisá el total de la venta antes de facturarla.'
            )
          }
        }

        await loadData()
        setMostrarModalConvertir(false)
        setActiveTab('ventas')
      } else {
        alert('Error al crear venta: ' + response.error)
      }
    } catch (error: any) {
      console.error('Error guardando venta:', error)
      alert('Error al guardar venta: ' + error.message)
    }
  }

  const getEtapaColor = (etapa: string) => {
    const colores: Record<string, string> = {
      'Prospecto': '#8b5cf6',
      'Calificación': '#3b82f6',
      'Propuesta': '#f59e0b',
      'Negociación': '#ef4444',
      'Cerrado': '#10b981',
      'Perdido': '#6b7280'
    }
    return colores[etapa] || '#6b7280'
  }

  const getEstadoPagoColor = (estado: string) => {
    const colores: Record<string, string> = {
      'Pendiente': '#f59e0b',
      'Parcial': '#3b82f6',
      'Pagado': '#10b981',
      'Cancelado': '#ef4444'
    }
    return colores[estado] || '#6b7280'
  }

  if (loading && !crmBootstrapped) {
    return (
      <div className="ventas-page">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Cargando Ventas…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="ventas-page">
      {loading && crmBootstrapped ? (
        <div className="crm-refresh-banner" role="status">
          Actualizando datos…
        </div>
      ) : null}
      <header className="crm-header">
        <div className="crm-header__hero">
          <div className="crm-header__brand">
            <span className="crm-header__icon" aria-hidden>
              <HeaderNavGlyph id="key" size={22} />
            </span>
            <div>
              <p className="crm-header__kicker">Rubia Motors</p>
              <h1>Ventas</h1>
              <p className="crm-header__meta">
                {vistaPropia
                  ? 'Tus ventas, arqueos y egresos · el mismo criterio que tu caja'
                  : lastDataRefresh
                    ? `Actualizado ${lastDataRefresh.toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
                    : 'Pipeline de cobros y presupuestos'}
                <kbd className="crm-header__kbd">Ctrl+K</kbd>
              </p>
            </div>
          </div>
          <div className="header-actions">
            <button type="button" className="btn-primary crm-header-btn" onClick={() => setShowVentaRapida(true)}>
              <HeaderNavGlyph id="receipt" size={15} />
              Nueva venta
            </button>
            <button type="button" className="btn-secondary crm-header-btn" onClick={() => navigate('/')}>
              <HeaderNavGlyph id="kanban" size={15} />
              Tablero
            </button>
            {activeTab === 'oportunidades' && (
              <button type="button" className="btn-primary crm-header-btn" onClick={handleCrearOportunidad}>
                <HeaderNavGlyph id="spark" size={15} />
                Nueva oportunidad
              </button>
            )}
            <button
              type="button"
              className="btn-secondary crm-header-btn"
              onClick={() => navigate(VENTAS_REPORTES)}
            >
              <HeaderNavGlyph id="chart" size={15} />
              Reportes
            </button>
            {activeTab === 'ventas' && ventasFiltradas.length > 0 && (
              <div className="export-dropdown">
                <button
                  type="button"
                  className="btn-secondary crm-header-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    setDropdownExportVentasAbierto((v) => !v)
                  }}
                >
                  <HeaderNavGlyph id="file" size={15} />
                  Exportar {dropdownExportVentasAbierto ? '▴' : '▾'}
                </button>
                {dropdownExportVentasAbierto ? (
                  <div
                    className="export-menu export-menu-visible export-menu--below-trigger"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        exportarVentasPDF(ventasFiltradas, { fechaDesde, fechaHasta, estadoPago: filtroEstadoPago })
                        setDropdownExportVentasAbierto(false)
                      }}
                    >
                      📄 Exportar a PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportarVentasExcel(ventasFiltradas, { fechaDesde, fechaHasta, estadoPago: filtroEstadoPago })
                        setDropdownExportVentasAbierto(false)
                      }}
                    >
                      📊 Exportar a Excel
                    </button>
                  </div>
                ) : null}
              </div>
            )}
            {activeTab === 'oportunidades' && oportunidadesFiltradas.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn-secondary crm-header-btn"
                  onClick={() => exportarOportunidadesPDF(oportunidadesFiltradas)}
                >
                  <HeaderNavGlyph id="file" size={15} />
                  PDF
                </button>
                <button
                  type="button"
                  className="btn-secondary crm-header-btn"
                  onClick={() => exportarOportunidadesCSV(oportunidadesFiltradas)}
                >
                  <HeaderNavGlyph id="clipboard" size={15} />
                  CSV
                </button>
              </>
            )}
          </div>
        </div>

      <div className="crm-tabs" role="tablist" aria-label="Secciones de Ventas">
        {(
          [
            { id: 'inicio' as const, label: 'Inicio', glyph: 'grid' as HeaderGlyphId },
            { id: 'ventas' as const, label: 'Ventas', glyph: 'receipt' as HeaderGlyphId, count: ventasFiltradas.length },
            {
              id: 'por-facturar' as const,
              label: 'Por facturar',
              glyph: 'file' as HeaderGlyphId,
              count: ventasSinFactura.length,
              alerta: ventasSinFactura.length > 0
            },
            { id: 'lista-precios' as const, label: 'Lista de precios', glyph: 'clipboard' as HeaderGlyphId },
            {
              id: 'presupuestos' as const,
              label: 'Presupuestos',
              glyph: 'note' as HeaderGlyphId,
              count: presupuestosFiltrados.length
            },
            {
              // Conserva el id 'oportunidades' (pestaña guardada en sessionStorage): ahora es la bandeja de PlotAI.
              id: 'oportunidades' as const,
              label: 'Seguimiento',
              glyph: 'spark' as HeaderGlyphId,
              count: tareasBandeja ?? undefined,
              alerta: (tareasBandeja ?? 0) > 0,
              extra: chatLeadsSinLeer > 0 ? `${chatLeadsSinLeer} chat` : undefined
            },
            { id: 'rendimiento' as const, label: 'Rendimiento', glyph: 'chart' as HeaderGlyphId },
            ...(vistaPropia
              ? [
                  { id: 'arqueos' as const, label: 'Arqueos', glyph: 'vault' as HeaderGlyphId },
                  { id: 'egresos' as const, label: 'Egresos', glyph: 'cart' as HeaderGlyphId }
                ]
              : [])
          ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`crm-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            className={`tab-button${activeTab === tab.id ? ' active' : ''}${
              'alerta' in tab && tab.alerta ? ' tab-button--alerta' : ''
            }`}
            onClick={() => setActiveTab(tab.id)}
          >
            <HeaderNavGlyph id={tab.glyph} size={14} />
            <span>{tab.label}</span>
            {'count' in tab && tab.count != null ? <span className="crm-tab-count">{tab.count}</span> : null}
            {'extra' in tab && tab.extra ? <span className="crm-tab-extra">{tab.extra}</span> : null}
          </button>
        ))}
      </div>

      </header>

      {activeTab !== 'ventas' &&
        activeTab !== 'por-facturar' &&
        activeTab !== 'lista-precios' &&
        activeTab !== 'presupuestos' &&
        activeTab !== 'arqueos' &&
        activeTab !== 'egresos' &&
        activeTab !== 'rendimiento' &&
        activeTab !== 'inicio' && (
      <div className="crm-insights">
        {/* Gráficos de Tendencias */}
        {activeTab === 'oportunidades' && oportunidades.length > 0 && (
          <div style={{ marginTop: '32px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px' }}>
            {/* Gráfico de distribución por etapa */}
            <div style={{ background: 'rgba(255, 255, 255, 0.05)', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <h3 style={{ margin: '0 0 20px 0', color: 'white', fontSize: '1.1rem', fontWeight: 700 }}>Distribución por Etapa</h3>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Prospecto', value: oportunidades.filter(o => o.etapa === 'Prospecto').length, color: '#8b5cf6' },
                      { name: 'Calificación', value: oportunidades.filter(o => o.etapa === 'Calificación').length, color: '#3b82f6' },
                      { name: 'Propuesta', value: oportunidades.filter(o => o.etapa === 'Propuesta').length, color: '#f59e0b' },
                      { name: 'Negociación', value: oportunidades.filter(o => o.etapa === 'Negociación').length, color: '#ef4444' },
                      { name: 'Cerrado', value: oportunidades.filter(o => o.etapa === 'Cerrado').length, color: '#10b981' },
                      { name: 'Perdido', value: oportunidades.filter(o => o.etapa === 'Perdido').length, color: '#6b7280' }
                    ].filter(item => item.value > 0)}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${((percent || 0) * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {[
                      { name: 'Prospecto', value: oportunidades.filter(o => o.etapa === 'Prospecto').length, color: '#8b5cf6' },
                      { name: 'Calificación', value: oportunidades.filter(o => o.etapa === 'Calificación').length, color: '#3b82f6' },
                      { name: 'Propuesta', value: oportunidades.filter(o => o.etapa === 'Propuesta').length, color: '#f59e0b' },
                      { name: 'Negociación', value: oportunidades.filter(o => o.etapa === 'Negociación').length, color: '#ef4444' },
                      { name: 'Cerrado', value: oportunidades.filter(o => o.etapa === 'Cerrado').length, color: '#10b981' },
                      { name: 'Perdido', value: oportunidades.filter(o => o.etapa === 'Perdido').length, color: '#6b7280' }
                    ].filter(item => item.value > 0).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            {/* Gráfico de valor por etapa */}
            <div style={{ background: 'rgba(255, 255, 255, 0.05)', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <h3 style={{ margin: '0 0 20px 0', color: 'white', fontSize: '1.1rem', fontWeight: 700 }}>Valor Estimado por Etapa</h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={[
                  { etapa: 'Prospecto', valor: oportunidades.filter(o => o.etapa === 'Prospecto').reduce((sum, o) => sum + (o.valor_estimado || 0), 0) },
                  { etapa: 'Calificación', valor: oportunidades.filter(o => o.etapa === 'Calificación').reduce((sum, o) => sum + (o.valor_estimado || 0), 0) },
                  { etapa: 'Propuesta', valor: oportunidades.filter(o => o.etapa === 'Propuesta').reduce((sum, o) => sum + (o.valor_estimado || 0), 0) },
                  { etapa: 'Negociación', valor: oportunidades.filter(o => o.etapa === 'Negociación').reduce((sum, o) => sum + (o.valor_estimado || 0), 0) },
                  { etapa: 'Cerrado', valor: oportunidades.filter(o => o.etapa === 'Cerrado').reduce((sum, o) => sum + (o.valor_estimado || 0), 0) }
                ].filter(item => item.valor > 0)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.1)" />
                  <XAxis dataKey="etapa" stroke="rgba(255, 255, 255, 0.6)" fontSize={12} />
                  <YAxis stroke="rgba(255, 255, 255, 0.6)" fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(15, 23, 42, 0.95)', 
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      borderRadius: '8px',
                      color: 'white'
                    }}
                    formatter={(value: any) => `$${Number(value).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`}
                  />
                  <Bar dataKey="valor" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
        
        {/* Alertas y Recordatorios */}
        {usuario && (
          <div className="alertas-section" style={{ 
            marginTop: '24px', 
            padding: '16px', 
            background: 'rgba(245, 158, 11, 0.1)', 
            borderRadius: '12px',
            border: '1px solid rgba(245, 158, 11, 0.3)'
          }}>
            <h3 style={{ margin: '0 0 12px 0', color: '#fbbf24', fontSize: '1rem', fontWeight: 700 }}>
              ⚠️ Recordatorios Activos
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(() => {
                const hoy = new Date()
                hoy.setHours(0, 0, 0, 0)
                const hoyISO = hoy.toISOString().split('T')[0]
                const fechaLimite = new Date()
                fechaLimite.setDate(fechaLimite.getDate() + 7)
                const fechaLimiteISO = fechaLimite.toISOString().split('T')[0]

                const alertas: Array<{ tipo: string; mensaje: string; color: string }> = []

                // Oportunidades próximas a vencer
                if (activeTab === 'oportunidades') {
                  const oppsProximas = oportunidades.filter(opp => {
                    if (!opp.activo || opp.etapa === 'Cerrado' || opp.etapa === 'Perdido' || opp.id_vendedor !== usuario.id) return false
                    if (!opp.fecha_cierre_estimada) return false
                    const fechaCierre = new Date(opp.fecha_cierre_estimada)
                    fechaCierre.setHours(0, 0, 0, 0)
                    const fechaCierreISO = fechaCierre.toISOString().split('T')[0]
                    return fechaCierreISO >= hoyISO && fechaCierreISO <= fechaLimiteISO
                  })

                  if (oppsProximas.length > 0) {
                    alertas.push({
                      tipo: 'oportunidades',
                      mensaje: `${oppsProximas.length} oportunidad(es) próxima(s) a vencer en los próximos 7 días`,
                      color: '#f59e0b'
                    })
                  }

                  // Seguimientos pendientes
                  const seguimientosPendientes = oportunidades.reduce((count, opp) => {
                    if (!opp.activo || opp.etapa === 'Cerrado' || opp.etapa === 'Perdido' || opp.id_vendedor !== usuario.id) return count
                    if (!opp.seguimientos) return count
                    const pendientes = opp.seguimientos.filter(seg => {
                      if (!seg.fecha_proxima_accion) return false
                      const fechaAccion = new Date(seg.fecha_proxima_accion)
                      fechaAccion.setHours(0, 0, 0, 0)
                      return fechaAccion <= hoy
                    })
                    return count + pendientes.length
                  }, 0)

                  if (seguimientosPendientes > 0) {
                    alertas.push({
                      tipo: 'seguimientos',
                      mensaje: `${seguimientosPendientes} seguimiento(s) pendiente(s)`,
                      color: '#ef4444'
                    })
                  }
                }

                if (alertas.length === 0) {
                  return (
                    <p style={{ margin: 0, color: 'rgba(255, 255, 255, 0.6)', fontSize: '0.875rem' }}>
                      ✅ No hay recordatorios pendientes
                    </p>
                  )
                }

                return alertas.map((alerta, index) => (
                  <div key={index} style={{ 
                    padding: '8px 12px', 
                    background: 'rgba(255, 255, 255, 0.05)', 
                    borderRadius: '8px',
                    borderLeft: `3px solid ${alerta.color}`
                  }}>
                    <p style={{ margin: 0, color: 'white', fontSize: '0.875rem' }}>
                      {alerta.mensaje}
                    </p>
                  </div>
                ))
              })()}
            </div>
          </div>
        )}
      </div>
      )}

      {activeTab === 'lista-precios' && (
        <div className="crm-section" role="tabpanel" aria-labelledby="crm-tab-lista-precios">
          <VentasListaPreciosPanel onIrAPresupuesto={irAPresupuestoDesdeLista} />
        </div>
      )}

      {/* Tab: Oportunidades */}
      {activeTab === 'oportunidades' && (
        <div className="crm-section" role="tabpanel" aria-labelledby="crm-tab-oportunidades">
          <BandejaPlotAI
            onAbrirPresupuesto={abrirPresupuestoDesdeCrm}
            onAbrirVenta={abrirVentaDesdeCrm}
            onPasarAVenta={pasarAVentaDesdeCrm}
            onVerCliente={setFichaCliente}
            onPreguntarPlotAI={preguntarPlotAI}
            onCantidad={setTareasBandeja}
          />

          <CampanasWhatsApp onAbrirFicha={setFichaCliente} />

          <VentasOportunidadesChatLeads
            onCrearOportunidad={handleCrearOportunidadDesdeChat}
            onStatsChange={(s) => setChatLeadsSinLeer(s.sinLeer)}
          />

          <details className="crm-oportunidades-legado">
            <summary>Oportunidades cargadas a mano ({oportunidadesFiltradas.length})</summary>
          <VentasOportunidadesSugeridas onAceptar={handleAceptarSugerida} />

          <h3 className="crm-oportunidades-pipeline-title">Pipeline de oportunidades</h3>

          {/* Filtros */}
          <div className="filtros-section">
            <div className="filtro-group">
              <label>Etapa:</label>
              <select
                value={filtroEtapa}
                onChange={(e) => setFiltroEtapa(e.target.value)}
                className="filtro-select"
              >
                <option value="todas">Todas</option>
                <option value="Prospecto">Prospecto</option>
                <option value="Calificación">Calificación</option>
                <option value="Propuesta">Propuesta</option>
                <option value="Negociación">Negociación</option>
                <option value="Cerrado">Cerrado</option>
                <option value="Perdido">Perdido</option>
              </select>
            </div>
            <div className="filtro-group">
              <label>Seguimiento:</label>
              <select
                value={filtroAlertaSeguimiento}
                onChange={(e) =>
                  setFiltroAlertaSeguimiento(e.target.value as 'todas' | 'criticas' | 'con_alerta')
                }
                className="filtro-select"
              >
                <option value="todas">Todas</option>
                <option value="criticas">Urgentes (vencida / hoy)</option>
                <option value="con_alerta">Con alerta ≤ 7 días</option>
              </select>
            </div>
            <div className="filtro-group" style={{ flex: 1, minWidth: '300px' }}>
              <label>🔍 Buscar:</label>
              <input
                ref={busquedaOportunidadRef}
                type="text"
                placeholder="Buscar por cliente, número de oportunidad, OP, empresa..."
                value={busquedaOportunidad}
                onChange={(e) => setBusquedaOportunidad(e.target.value)}
                className="filtro-input"
                style={{ width: '100%' }}
              />
            </div>
          </div>

          {/* Lista de Oportunidades */}
          <div className="oportunidades-grid">
            {oportunidadesFiltradas.map((oportunidad) => {
              const proxFecha = fechaProximaAccionMasTemprana(oportunidad)
              const wa = whatsappHrefDesdeTelefono(oportunidad.cliente_telefono)
              const urg = urgenciaProximaAccion(oportunidad)
              const urgLabel = etiquetaUrgencia(urg)
              const ponderadoFila =
                oportunidad.valor_estimado != null
                  ? (oportunidad.valor_estimado * oportunidad.probabilidad_cierre) / 100
                  : null
              return (
              <div key={oportunidad.id} className="oportunidad-card">
                <div className="card-header">
                  <div>
                    <h3>{oportunidad.cliente_nombre}</h3>
                    <span className="numero-oportunidad">{oportunidad.numero_oportunidad}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                    {urgLabel ? (
                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '4px 10px',
                          borderRadius: 999,
                          background:
                            urg === 'vencida' ? '#b91c1c' : urg === 'hoy' ? '#c2410c' : '#a16207',
                          color: 'white',
                          fontWeight: 800
                        }}
                      >
                        {urgLabel}
                      </span>
                    ) : null}
                    <span
                      className="etapa-badge"
                      style={{ backgroundColor: getEtapaColor(oportunidad.etapa) }}
                    >
                      {oportunidad.etapa}
                    </span>
                  </div>
                </div>
                
                {oportunidad.cliente_empresa && (
                  <p className="cliente-empresa">🏢 {oportunidad.cliente_empresa}</p>
                )}
                
                {oportunidad.descripcion && (
                  <p className="descripcion">{oportunidad.descripcion}</p>
                )}

                <div className="crm-opp-signals">
                  {oportunidad.id_cliente ? (
                    <span className="crm-opp-signal">Cliente #{oportunidad.id_cliente}</span>
                  ) : null}
                  {oportunidad.origen && oportunidad.origen !== 'manual' ? (
                    <span className="crm-opp-signal crm-opp-signal--origen">{oportunidad.origen}</span>
                  ) : null}
                  {oportunidad.dias_sin_compra != null ? (
                    <span className="crm-opp-signal crm-opp-signal--warn">
                      {oportunidad.dias_sin_compra}d sin compra
                    </span>
                  ) : null}
                  {oportunidad.ultima_venta_fecha ? (
                    <span className="crm-opp-signal">
                      Últ. venta {formatArgentinaDate(String(oportunidad.ultima_venta_fecha).slice(0, 10))}
                      {oportunidad.ultima_venta_monto != null
                        ? ` · $${Number(oportunidad.ultima_venta_monto).toLocaleString('es-AR')}`
                        : ''}
                    </span>
                  ) : null}
                  {oportunidad.ultima_op_numero ? (
                    <span className="crm-opp-signal crm-opp-signal--op">
                      Últ. OP {oportunidad.ultima_op_numero}
                    </span>
                  ) : null}
                </div>
                
                <div className="card-info">
                  {oportunidad.valor_estimado != null && oportunidad.valor_estimado > 0 && (
                    <div className="info-item">
                      <strong>Valor estimado:</strong> ${oportunidad.valor_estimado.toLocaleString()}
                    </div>
                  )}
                  {ponderadoFila != null && (
                    <div className="info-item">
                      <strong>Valor ponderado:</strong> $
                      {ponderadoFila.toLocaleString('es-AR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </div>
                  )}
                  <div className="info-item">
                    <strong>Probabilidad:</strong> {oportunidad.probabilidad_cierre}%
                  </div>
                  {oportunidad.fecha_cierre_estimada && (
                    <div className="info-item">
                      <strong>Cierre estimado:</strong> {formatArgentinaDate(oportunidad.fecha_cierre_estimada)}
                    </div>
                  )}
                  {proxFecha ? (
                    <div className="info-item">
                      <strong>Próx. acción (seguimiento):</strong> {formatArgentinaDate(proxFecha)}
                    </div>
                  ) : null}
                  {oportunidad.numero_op && (
                    <div className="info-item">
                      <strong>OP asociada:</strong> {oportunidad.numero_op}
                    </div>
                  )}
                  <div className="info-item">
                    <strong>Vendedor:</strong> {oportunidad.nombre_vendedor}
                  </div>
                </div>

                {oportunidad.seguimientos && oportunidad.seguimientos.length > 0 && (
                  <div className="seguimientos-section">
                    <strong>Historial reciente:</strong>
                    {oportunidad.seguimientos.slice(0, 5).map((seg) => (
                      <div key={seg.id} className="seguimiento-item crm-seg-detalle">
                        <div>
                          <span className="tipo-seguimiento">{seg.tipo_seguimiento}</span>
                          <span className="fecha-seguimiento" style={{ marginLeft: 8 }}>
                            {formatArgentinaDate(seg.fecha_seguimiento, 'dd/MM/yyyy HH:mm')}
                          </span>
                        </div>
                        {seg.descripcion ? (
                          <div className="crm-seg-texto">
                            {seg.descripcion.length > 200 ? `${seg.descripcion.slice(0, 200)}…` : seg.descripcion}
                          </div>
                        ) : null}
                        {(seg.proxima_accion || seg.fecha_proxima_accion) && (
                          <div className="crm-seg-prox">
                            {seg.proxima_accion ? `${seg.proxima_accion} · ` : ''}
                            {seg.fecha_proxima_accion ? formatArgentinaDate(seg.fecha_proxima_accion) : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="card-actions">
                  <button
                    className="btn-action"
                    onClick={() => handleEditarOportunidad(oportunidad)}
                  >
                    ✏️ Editar
                  </button>
                  <button type="button" className="btn-action" onClick={() => handleDuplicarOportunidad(oportunidad)}>
                    📋 Duplicar
                  </button>
                  <button
                    type="button"
                    className="btn-action"
                    onClick={() => {
                      setOportunidadParaPresupuesto(oportunidad)
                      setMostrarModalPresupuesto(true)
                    }}
                  >
                    📄 Presupuesto
                  </button>
                  <button
                    className="btn-action"
                    onClick={() => handleAgregarSeguimiento(oportunidad)}
                  >
                    📝 Seguimiento
                  </button>
                  {wa ? (
                    <a className="btn-action" href={wa} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                      💬 WhatsApp
                    </a>
                  ) : null}
                  {oportunidad.cliente_email?.trim() ? (
                    <a
                      className="btn-action"
                      href={`mailto:${encodeURIComponent(oportunidad.cliente_email!.trim())}`}
                      style={{ textDecoration: 'none' }}
                    >
                      ✉️ Email
                    </a>
                  ) : null}
                  {oportunidad.etapa !== 'Cerrado' && oportunidad.etapa !== 'Perdido' && (
                    <button
                      className="btn-action btn-primary"
                      onClick={() => handleConvertirAVenta(oportunidad)}
                    >
                      💰 Convertir a Venta
                    </button>
                  )}
                </div>
              </div>
              )
            })}
          </div>

          {oportunidadesFiltradas.length === 0 && (
            <div className="empty-state">
              <p>No hay oportunidades que coincidan con los filtros</p>
            </div>
          )}
          </details>
        </div>
      )}

      {/* Tab: Inicio */}
      {activeTab === 'inicio' && (
        <div className="crm-section" role="tabpanel" aria-labelledby="crm-tab-inicio">
          <InicioCrm
            ventas={ventas}
            presupuestos={presupuestos}
            modelo={modeloCierre}
            nombre={nombreVisible || ''}
            soloMios={vistaPropia}
            idUsuario={usuario?.id ?? null}
            onIr={setActiveTab}
            onAbrirPresupuesto={abrirPresupuestoDesdeCrm}
            onPreguntarPlotAI={preguntarPlotAI}
          />
        </div>
      )}

      {/* Tab: Rendimiento */}
      {activeTab === 'rendimiento' && (
        <div className="crm-section" role="tabpanel" aria-labelledby="crm-tab-rendimiento">
          <RendimientoVentasPanel
            ventas={ventas}
            presupuestos={presupuestos}
            soloMios={vistaPropia}
            idUsuario={usuario?.id ?? null}
            onPreguntarPlotAI={preguntarPlotAI}
          />
        </div>
      )}

      {/* Tab: Ventas */}
      {activeTab === 'ventas' && (
        <div className="crm-section" role="tabpanel" aria-labelledby="crm-tab-ventas">
          {/* Filtros */}
          <div className="filtros-section">
            <div className="filtros-basicos" style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div className="filtro-group">
                <label>Estado de pago:</label>
                <select
                  value={filtroEstadoPago}
                  onChange={(e) => setFiltroEstadoPago(e.target.value)}
                  className="filtro-select"
                >
                  <option value="todos">Todos</option>
                  <option value="Pendiente">Pendiente</option>
                  <option value="Parcial">Parcial</option>
                  <option value="Pagado">Pagado</option>
                  <option value="Cancelado">Cancelado</option>
                </select>
              </div>
              <label className="filtro-group ventas-filtro-sin-factura">
                <input
                  type="checkbox"
                  checked={filtroSoloSinFactura}
                  onChange={(e) => setFiltroSoloSinFactura(e.target.checked)}
                />
                <span>Solo sin factura ({ventasSinFactura.length})</span>
              </label>
              <label className="filtro-group ventas-filtro-sin-factura">
                <input
                  type="checkbox"
                  checked={filtroSoloClaude}
                  onChange={(e) => setFiltroSoloClaude(e.target.checked)}
                />
                <span>Solo ventas de Claude ({ventasDeClaude})</span>
              </label>
              <div className="filtro-group ventas-filtro-fecha">
                <label>Período</label>
                <div className="ventas-filtro-fecha__row">
                  <input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => setFechaDesde(e.target.value)}
                    className="filtro-input"
                    aria-label="Desde"
                  />
                  <span className="ventas-filtro-fecha__sep">—</span>
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    className="filtro-input"
                    aria-label="Hasta"
                  />
                </div>
                <div className="ventas-filtro-fecha__presets">
                  <button
                    type="button"
                    className={`ventas-filtro-preset${
                      fechaDesde === getArgentinaDateString() && fechaHasta === getArgentinaDateString()
                        ? ' active'
                        : ''
                    }`}
                    onClick={() => {
                      const hoy = getArgentinaDateString()
                      setFechaDesde(hoy)
                      setFechaHasta(hoy)
                    }}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    className={`ventas-filtro-preset${!fechaDesde && !fechaHasta ? ' active' : ''}`}
                    onClick={() => {
                      setFechaDesde('')
                      setFechaHasta('')
                    }}
                  >
                    Todo
                  </button>
                </div>
              </div>
              <div className="filtro-group" style={{ flex: 1, minWidth: '300px' }}>
                <label>🔍 Buscar:</label>
                <input
                  ref={busquedaVentaRef}
                  type="text"
                  placeholder="Buscar por cliente, número de venta, OP, teléfono, email..."
                  value={busquedaVenta}
                  onChange={(e) => setBusquedaVenta(e.target.value)}
                  className="filtro-input"
                  style={{ width: '100%' }}
                />
              </div>
              <button
                className="btn-secondary"
                onClick={() => setMostrarFiltrosAvanzados(!mostrarFiltrosAvanzados)}
                style={{ padding: '10px 16px', fontSize: '0.875rem' }}
              >
                {mostrarFiltrosAvanzados ? '▲' : '▼'} Filtros Avanzados
              </button>
            </div>
            
            {mostrarFiltrosAvanzados && (
              <div className="filtros-avanzados" style={{ 
                marginTop: '16px', 
                padding: '16px', 
                background: 'rgba(255, 255, 255, 0.05)', 
                borderRadius: '12px',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                gap: '16px',
                flexWrap: 'wrap'
              }}>
                <div className="filtro-group">
                  <label>Método de pago:</label>
                  <select
                    value={filtroMetodoPago}
                    onChange={(e) => setFiltroMetodoPago(e.target.value)}
                    className="filtro-select"
                  >
                    <option value="todos">Todos</option>
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Tarjeta">Tarjeta</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Cuenta Corriente">Cuenta Corriente</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
                {!vistaPropia ? (
                  <div className="filtro-group">
                    <label>Vendedor:</label>
                    <select
                      value={filtroVendedor}
                      onChange={(e) => setFiltroVendedor(e.target.value)}
                      className="filtro-select"
                    >
                      <option value="todos">Todos</option>
                      {Array.from(new Set(ventas.map(v => v.nombre_vendedor).filter(Boolean))).map(vendedor => (
                        <option key={vendedor} value={vendedor}>{vendedor}</option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div className="filtro-group" style={{ flex: 1 }}>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setFiltroEstadoPago('todos')
                      setFiltroMetodoPago('todos')
                      setFiltroVendedor('todos')
                      const hoy = getArgentinaDateString()
                      setFechaDesde(hoy)
                      setFechaHasta(hoy)
                      setBusquedaVenta('')
                    }}
                    style={{ padding: '10px 16px', fontSize: '0.875rem' }}
                  >
                    🔄 Limpiar Filtros
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Pipeline de Ventas */}
          <div className="ventas-pipeline">
            {VENTA_PIPELINE_ESTADOS.map((estado) => {
              const columnVentas = ventasPorEstado[estado]
              const columnTotal = columnVentas.reduce((sum, v) => {
                if (estado === 'Parcial') {
                  return sum + (Number(v.monto_pagado) || 0)
                }
                return sum + Number(v.valor_total || 0)
              }, 0)
              return (
                <section
                  key={estado}
                  className={`ventas-pipeline__col${estado === 'Parcial' ? ' ventas-pipeline__col--parcial' : ''}`}
                >
                  <header className="ventas-pipeline__col-head">
                    <span
                      className="ventas-pipeline__dot"
                      style={{ backgroundColor: getEstadoPagoColor(estado) }}
                    />
                    <h3>{estado}</h3>
                    <span className="ventas-pipeline__count">{columnVentas.length}</span>
                    <span className="ventas-pipeline__total" title={estado === 'Parcial' ? 'Suma cobrada' : 'Total ventas'}>
                      ${columnTotal.toLocaleString()}
                      {estado === 'Parcial' ? ' cobrado' : ''}
                    </span>
                  </header>
                  <div className="ventas-pipeline__cards">
                    {columnVentas.slice(0, tarjetasVisibles['ventas:' + estado] ?? TARJETAS_POR_COLUMNA).map((venta) => (
                      <button
                        key={venta.id}
                        type="button"
                        className={`venta-pipeline-card${
                          venta.estado_pago !== 'Cancelado' && !ventaTieneFactura(venta.id)
                            ? ' venta-pipeline-card--sin-factura'
                            : ''
                        }${venta.estado_pago === 'Parcial' ? ' venta-pipeline-card--parcial' : ''}`}
                        onClick={() => abrirVentaModal(venta.id)}
                      >
                        <div className="venta-pipeline-card__top">
                          <span className="venta-pipeline-card__client">{venta.cliente_nombre}</span>
                          <span className="venta-pipeline-card__amount">
                            {venta.estado_pago === 'Parcial' ? (
                              <>
                                ${Number(venta.monto_pagado || 0).toLocaleString()}
                                <small className="venta-pipeline-card__saldo">
                                  {' '}
                                  / ${Number(venta.valor_total || 0).toLocaleString()}
                                </small>
                              </>
                            ) : (
                              `$${Number(venta.valor_total || 0).toLocaleString()}`
                            )}
                          </span>
                        </div>
                        <span className="venta-pipeline-card__num">{venta.numero_venta}</span>
                        <div className="venta-pipeline-card__meta">
                          <span>{formatArgentinaDate(venta.fecha_venta)}</span>
                          {venta.numero_op ? <span className="venta-pipeline-card__op">{venta.numero_op}</span> : null}
                          {esVentaClaude(venta) ? <span className="venta-tag-ai">{ETIQUETA_AI}</span> : null}
                          {esVentaLocal(venta) ? <span className="venta-detail-modal__chip">Equipamiento</span> : null}
                        </div>
                        {venta.cliente_empresa ? (
                          <span className="venta-pipeline-card__empresa">{venta.cliente_empresa}</span>
                        ) : null}
                        {(() => {
                          const pago = leyendaPagoVenta(venta)
                          return (
                            <span className={`venta-pipeline-card__pago venta-pipeline-card__pago--${pago.tipo}`}>
                              {pago.texto}
                            </span>
                          )
                        })()}
                        {venta.estado_pago !== 'Cancelado' && !ventaTieneFactura(venta.id) ? (
                          <span className="venta-pipeline-card__factura-pendiente">Sin factura</span>
                        ) : null}
                      </button>
                    ))}
                    {columnVentas.length > (tarjetasVisibles['ventas:' + estado] ?? TARJETAS_POR_COLUMNA) ? (
                      <button
                        type="button"
                        className="ventas-pipeline__mas"
                        onClick={() =>
                          setTarjetasVisibles((prev) => ({
                            ...prev,
                            ['ventas:' + estado]: (prev['ventas:' + estado] ?? TARJETAS_POR_COLUMNA) + TARJETAS_POR_COLUMNA
                          }))
                        }
                      >
                        Mostrar más ({columnVentas.length - (tarjetasVisibles['ventas:' + estado] ?? TARJETAS_POR_COLUMNA)} restantes)
                      </button>
                    ) : null}
                    {columnVentas.length === 0 ? (
                      <p className="ventas-pipeline__empty">Sin ventas</p>
                    ) : null}
                  </div>
                </section>
              )
            })}
          </div>

          {ventaModal ? (
            <div
              className="modal-overlay venta-detail-modal-overlay"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) cerrarVentaModal()
              }}
            >
              <div
                className={`modal-content venta-detail-modal${dropdownDocumentosAbierto === ventaModal.id ? ' venta-card--menu-open' : ''}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="venta-detail-title"
              >
                <div className="modal-header">
                  <div>
                    <h2 id="venta-detail-title">{ventaModal.cliente_nombre}</h2>
                    <p className="venta-detail-modal__sub">
                      {ventaModal.numero_venta}
                      {ventaModal.cliente_empresa ? ` · ${ventaModal.cliente_empresa}` : ''}
                    </p>
                  </div>
                  <button type="button" className="modal-close" onClick={cerrarVentaModal} aria-label="Cerrar">
                    ✕
                  </button>
                </div>

                <div className="modal-body venta-detail-modal__body">
                  <div className="venta-detail-modal__badges">
                    <span
                      className="estado-badge estado-badge--sm"
                      style={{ backgroundColor: getEstadoPagoColor(ventaModal.estado_pago) }}
                    >
                      {ventaModal.estado_pago}
                    </span>
                    {ventaModal.metodo_pago ? (
                      <span className="venta-detail-modal__chip">{ventaModal.metodo_pago}</span>
                    ) : null}
                    {ventaModal.estado_pago !== 'Cancelado' && !ventaTieneFactura(ventaModal.id) ? (
                      <span className="venta-detail-modal__chip venta-detail-modal__chip--alerta">
                        Sin factura
                      </span>
                    ) : ventaTieneFactura(ventaModal.id) ? (
                      <span className="venta-detail-modal__chip">Facturada</span>
                    ) : null}
                    {esVentaLocal(ventaModal) ? (
                      <span className="venta-detail-modal__chip">Equipamiento</span>
                    ) : (
                      <button
                        type="button"
                        className={esVentaClaude(ventaModal) ? 'venta-tag-ai' : 'venta-tag-ai venta-tag-ai--off'}
                        disabled={ventaEditBusy}
                        aria-pressed={esVentaClaude(ventaModal)}
                        title={
                          esVentaClaude(ventaModal)
                            ? 'Venta cargada por Claude. Tocá para quitar la etiqueta.'
                            : 'Marcar como venta cargada por Claude'
                        }
                        onClick={() => void alternarVentaClaude(ventaModal)}
                      >
                        {esVentaClaude(ventaModal) ? ETIQUETA_AI : `+ ${ETIQUETA_AI}`}
                      </button>
                    )}
                  </div>

                  {ventaModal.estado_pago === 'Cancelado' ? (
                    <p className="venta-detail-modal__locked">
                      Esta venta está eliminada/cancelada. Quedó registrado quién la borró y el motivo.
                    </p>
                  ) : null}

                  <div className="venta-compact-summary venta-compact-summary--modal">
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Cliente</span>
                      <input
                        className="venta-detail-input"
                        value={ventaCabeceraDraft.cliente_nombre}
                        disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                        onChange={(e) =>
                          setVentaCabeceraDraft((prev) => ({ ...prev, cliente_nombre: e.target.value }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">OP</span>
                      <span className="venta-compact-v">{ventaModal.numero_op || 'Sin OP'}</span>
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Total</span>
                      <span className="venta-compact-v">
                        ${Number(ventaModal.valor_total || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Fecha</span>
                      <input
                        type="date"
                        className="venta-detail-input"
                        value={ventaCabeceraDraft.fecha_venta}
                        disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                        onChange={(e) =>
                          setVentaCabeceraDraft((prev) => ({ ...prev, fecha_venta: e.target.value }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Vendedor</span>
                      <span className="venta-compact-v">{ventaModal.nombre_vendedor}</span>
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Tel</span>
                      <input
                        className="venta-detail-input"
                        value={ventaCabeceraDraft.cliente_telefono}
                        disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                        onChange={(e) =>
                          setVentaCabeceraDraft((prev) => ({ ...prev, cliente_telefono: e.target.value }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Email</span>
                      <input
                        className="venta-detail-input"
                        value={ventaCabeceraDraft.cliente_email}
                        disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                        onChange={(e) =>
                          setVentaCabeceraDraft((prev) => ({ ...prev, cliente_email: e.target.value }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">DNI/CUIT</span>
                      <input
                        className="venta-detail-input"
                        value={ventaCabeceraDraft.cliente_dni_cuit}
                        disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                        onChange={(e) =>
                          setVentaCabeceraDraft((prev) => ({ ...prev, cliente_dni_cuit: e.target.value }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Cond. IVA</span>
                      <select
                        className="venta-detail-input"
                        value={ventaCabeceraDraft.cliente_condicion_iva}
                        disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                        onChange={(e) =>
                          setVentaCabeceraDraft((prev) => ({
                            ...prev,
                            cliente_condicion_iva: e.target.value as CondicionIvaCliente | ''
                          }))
                        }
                      >
                        <option value="">Elegir…</option>
                        {CONDICIONES_IVA_CLIENTE.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    {ventaModal.estado_pago !== 'Cancelado' ? (
                      <div className="venta-detail-save-row">
                        <button
                          type="button"
                          className="btn-action btn-primary"
                          disabled={ventaEditBusy}
                          onClick={() => void guardarCabeceraVentaDetalle()}
                        >
                          {ventaEditBusy ? 'Guardando…' : 'Guardar datos'}
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <div className="venta-detail-block venta-detail-block--items">
                    <h3 className="venta-detail-block__title">
                      Ítems{' '}
                      <span className="venta-detail-block__count">{ventaModal.items?.length || 0}</span>
                    </h3>
                    {ventaModal.items && ventaModal.items.length > 0 ? (
                      <ul className="venta-detail-item-list">
                        {ventaModal.items.map((item) => {
                          const draft = ventaItemsDraft[item.id] || {
                            descripcion: item.descripcion,
                            cantidad: String(item.cantidad),
                            precio_unitario: String(item.precio_unitario),
                            descuento: String(item.descuento ?? 0)
                          }
                          const qty = Number(String(draft.cantidad).replace(',', '.')) || 0
                          const unit = Number(String(draft.precio_unitario).replace(',', '.')) || 0
                          const desc = Number(String(draft.descuento).replace(',', '.')) || 0
                          const preview = qty * unit - desc
                          return (
                            <li key={item.id} className="venta-detail-item venta-detail-item--edit">
                              <input
                                className="venta-detail-input venta-detail-input--wide"
                                value={draft.descripcion}
                                disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                                onChange={(e) =>
                                  setVentaItemsDraft((prev) => ({
                                    ...prev,
                                    [item.id]: { ...draft, descripcion: e.target.value }
                                  }))
                                }
                              />
                              {item.codigo_articulo ? (
                                <span className="venta-detail-item__code">{item.codigo_articulo}</span>
                              ) : null}
                              <div className="venta-detail-item__grid">
                                <label>
                                  Cant.
                                  <input
                                    className="venta-detail-input"
                                    inputMode="decimal"
                                    value={draft.cantidad}
                                    disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                                    onChange={(e) =>
                                      setVentaItemsDraft((prev) => ({
                                        ...prev,
                                        [item.id]: { ...draft, cantidad: e.target.value }
                                      }))
                                    }
                                  />
                                </label>
                                <label>
                                  Unit.
                                  <input
                                    className="venta-detail-input"
                                    inputMode="decimal"
                                    value={draft.precio_unitario}
                                    disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                                    onChange={(e) =>
                                      setVentaItemsDraft((prev) => ({
                                        ...prev,
                                        [item.id]: { ...draft, precio_unitario: e.target.value }
                                      }))
                                    }
                                  />
                                </label>
                                <label>
                                  Desc.
                                  <input
                                    className="venta-detail-input"
                                    inputMode="decimal"
                                    value={draft.descuento}
                                    disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                                    onChange={(e) =>
                                      setVentaItemsDraft((prev) => ({
                                        ...prev,
                                        [item.id]: { ...draft, descuento: e.target.value }
                                      }))
                                    }
                                  />
                                </label>
                                <span className="venta-detail-item__price">
                                  $
                                  {preview.toLocaleString('es-AR', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2
                                  })}
                                </span>
                              </div>
                              {ventaModal.estado_pago !== 'Cancelado' ? (
                                <div className="venta-detail-item__actions">
                                  <button
                                    type="button"
                                    className="btn-action"
                                    disabled={ventaEditBusy}
                                    onClick={() => void guardarItemVentaDetalle(item.id)}
                                  >
                                    Guardar ítem
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-action venta-detail-btn-danger"
                                    disabled={ventaEditBusy}
                                    onClick={() => {
                                      setVentaMotivoAccion({ tipo: 'item', itemId: item.id })
                                      setVentaMotivoTexto('')
                                    }}
                                  >
                                    Eliminar ítem
                                  </button>
                                </div>
                              ) : null}
                            </li>
                          )
                        })}
                      </ul>
                    ) : (
                      <p className="venta-detail-block__text">Sin ítems cargados.</p>
                    )}
                  </div>

                  {ventaModal.comprobante_pago_url ? (
                    <VentaComprobantePagoDetalle
                      ventaId={ventaModal.id}
                      url={ventaModal.comprobante_pago_url}
                      iaInicial={ventaModal.comprobante_pago_ia ?? null}
                      textoInicial={ventaModal.comprobante_pago_texto ?? null}
                      onGuardado={(ia, texto) => actualizarComprobanteIaVenta(ventaModal.id, ia, texto)}
                    />
                  ) : (
                    <div className="venta-detail-block venta-detail-block--comprobante">
                      <h3 className="venta-detail-block__title">Comprobante de pago</h3>
                      <p className="venta-detail-block__text">
                        Adjuntá el PDF o la foto del comprobante (transferencia, MP, etc.).
                      </p>
                      <input
                        ref={comprobanteVentaInputRef}
                        type="file"
                        accept="image/*,.pdf,application/pdf"
                        disabled={
                          ventaModal.estado_pago === 'Cancelado' ||
                          ventaEditBusy ||
                          subiendoComprobanteVenta
                        }
                        onChange={(e) => {
                          const f = e.target.files?.[0] ?? null
                          void subirComprobanteVentaDetalle(f)
                        }}
                      />
                      {subiendoComprobanteVenta ? (
                        <p className="venta-detail-block__text">Subiendo comprobante…</p>
                      ) : null}
                      {ventaModal.estado_pago === 'Cancelado' ? (
                        <p className="venta-detail-modal__locked">
                          Para subir el comprobante, cambiá el estado de Cancelado a Pendiente, Parcial o
                          Pagado abajo.
                        </p>
                      ) : null}
                    </div>
                  )}

                  <VentaCobrosPanel
                    venta={ventaModal}
                    disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                    onVentaActualizada={(v) => {
                      setVentas((prev) => prev.map((row) => (row.id === v.id ? { ...row, ...v } : row)))
                      void forceResyncVenta(
                        { ...ventaModal, ...v },
                        {
                          actorId: usuario?.id,
                          actorNombre: nombreVisible || usuario?.nombre,
                          esAdmin: isAdmin
                        }
                      )
                    }}
                  />

                  <div className="venta-detail-block venta-detail-block--notes">
                    <h3 className="venta-detail-block__title">Observaciones</h3>
                    <textarea
                      className="venta-detail-input venta-detail-input--area"
                      rows={3}
                      value={ventaCabeceraDraft.observaciones}
                      disabled={ventaModal.estado_pago === 'Cancelado' || ventaEditBusy}
                      onChange={(e) =>
                        setVentaCabeceraDraft((prev) => ({ ...prev, observaciones: e.target.value }))
                      }
                    />
                  </div>

                  {ventaAuditoria.length > 0 ? (
                    <div className="venta-detail-block venta-detail-block--audit">
                      <h3 className="venta-detail-block__title">Cambios</h3>
                      <ul className="venta-detail-audit">
                        {ventaAuditoria.map((row) => (
                          <li key={row.id}>
                            <strong>{row.actor_nombre || 'Usuario'}</strong>{' '}
                            {etiquetaAuditoriaVenta(row.accion)}
                            <span> · {formatArgentinaDate(row.created_at)}</span>
                            {row.motivo ? <em> — {row.motivo}</em> : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {ventaMotivoAccion ? (
                    <div className="venta-detail-motivo">
                      <h3 className="venta-detail-block__title">
                        {ventaMotivoAccion.tipo === 'venta'
                          ? '¿Por qué se elimina esta venta?'
                          : '¿Por qué se elimina este ítem?'}
                      </h3>
                      <textarea
                        className="venta-detail-input venta-detail-input--area"
                        rows={3}
                        value={ventaMotivoTexto}
                        placeholder="El motivo queda guardado con tu nombre"
                        onChange={(e) => setVentaMotivoTexto(e.target.value)}
                      />
                      <div className="venta-detail-item__actions">
                        <button
                          type="button"
                          className="btn-action"
                          disabled={ventaEditBusy}
                          onClick={() => {
                            setVentaMotivoAccion(null)
                            setVentaMotivoTexto('')
                          }}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          className="btn-action venta-detail-btn-danger"
                          disabled={ventaEditBusy || !ventaMotivoTexto.trim()}
                          onClick={() => void confirmarMotivoVenta()}
                        >
                          {ventaEditBusy ? 'Eliminando…' : 'Confirmar eliminación'}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="modal-footer venta-detail-modal__footer card-actions">
                  {ventaModal.id_cliente ? (
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() => navigate(clientesPerfil(ventaModal.id_cliente!))}
                    >
                      Perfil
                    </button>
                  ) : null}
                  {ventaTieneOp(ventaModal) ? (
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() => {
                        const numero = ventaModal.numero_op?.trim()
                        // OpViewPage resuelve por numero_op (no por id BD).
                        if (numero) {
                          navigate(`/op/${encodeURIComponent(numero)}`)
                          return
                        }
                        if (ventaModal.id_op) navigate(`/op/${ventaModal.id_op}`)
                      }}
                    >
                      Ver OP
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-action btn-primary"
                      onClick={() => handleConvertirVentaAOP(ventaModal)}
                    >
                      {ventaModal.id_pedido_cliente ? 'Pedido → OP' : 'A OP'}
                    </button>
                  )}
                  <button type="button" className="btn-action" onClick={() => handleEditarVenta(ventaModal)}>
                    Ítems
                  </button>
                  {ventaModal.estado_pago !== 'Cancelado' ? (
                    <>
                      <button
                        type="button"
                        className="btn-action"
                        disabled={ventaEditBusy || !usuario?.id}
                        onClick={() => setDevolucionVenta(ventaModal)}
                      >
                        NC / Dev.
                      </button>
                      <button
                        type="button"
                        className="btn-action venta-detail-btn-danger"
                        disabled={ventaEditBusy}
                        onClick={() => {
                          if (ventaTieneFactura(ventaModal.id)) {
                            setDevolucionVenta(ventaModal)
                            return
                          }
                          setVentaMotivoAccion({ tipo: 'venta' })
                          setVentaMotivoTexto('')
                        }}
                      >
                        {ventaTieneFactura(ventaModal.id) ? 'Anular' : 'Eliminar'}
                      </button>
                    </>
                  ) : null}
                  <div className="export-dropdown venta-docs-split">
                    <button
                      type="button"
                      className="btn-action btn-action--afip"
                      disabled={facturandoAfipId === ventaModal.id || ventaEditBusy}
                      onClick={(e) => {
                        e.stopPropagation()
                        void emitirFacturaAfipDesdeVenta(ventaModal, { persistirCabeceraModal: true })
                      }}
                    >
                      {facturandoAfipId === ventaModal.id ? 'Emitiendo…' : 'Factura AFIP'}
                    </button>
                    <button
                      type="button"
                      className="btn-action venta-docs-split__caret"
                      title="Documentos"
                      aria-expanded={dropdownDocumentosAbierto === ventaModal.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        setDropdownDocumentosAbierto(
                          dropdownDocumentosAbierto === ventaModal.id ? null : ventaModal.id
                        )
                      }}
                    >
                      {dropdownDocumentosAbierto === ventaModal.id ? '▴' : '▾'}
                    </button>
                    {dropdownDocumentosAbierto === ventaModal.id ? (
                      <div
                        className="export-menu export-menu-visible export-menu--anchored-up"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="export-menu-header">Documentos</div>
                        <button
                          type="button"
                          onClick={() => {
                            generarPagarePDF(ventaModal)
                            setDropdownDocumentosAbierto(null)
                          }}
                        >
                          Pagaré
                        </button>
                        <button
                          type="button"
                          title="Comprobante interno sin validez fiscal, mientras se regulariza el domicilio fiscal"
                          onClick={() => {
                            void (async () => {
                              const items = ventaModal.items?.length
                                ? ventaModal.items
                                : ((await apiService.getItemsVenta(ventaModal.id)).data ?? [])
                              await descargarFacturaProvisoriaPdf({
                                venta: {
                                  numero_venta: ventaModal.numero_venta,
                                  numero_op: ventaModal.numero_op,
                                  fecha_venta: ventaCabeceraDraft.fecha_venta || ventaModal.fecha_venta,
                                  cliente_nombre: ventaCabeceraDraft.cliente_nombre || ventaModal.cliente_nombre,
                                  cliente_empresa: ventaModal.cliente_empresa,
                                  cliente_dni_cuit:
                                    ventaCabeceraDraft.cliente_dni_cuit || ventaModal.cliente_dni_cuit,
                                  cliente_direccion: ventaModal.cliente_direccion,
                                  cliente_telefono:
                                    ventaCabeceraDraft.cliente_telefono || ventaModal.cliente_telefono,
                                  cliente_email: ventaCabeceraDraft.cliente_email || ventaModal.cliente_email,
                                  cliente_condicion_iva: ventaCabeceraDraft.cliente_condicion_iva || null,
                                  nombre_vendedor: ventaModal.nombre_vendedor,
                                  metodo_pago: ventaModal.metodo_pago,
                                  estado_pago: ventaModal.estado_pago,
                                  valor_total: ventaModal.valor_total,
                                  monto_pagado: ventaModal.monto_pagado,
                                  observaciones: ventaCabeceraDraft.observaciones || ventaModal.observaciones
                                },
                                items,
                                motivo: 'Domicilio fiscal en regularización'
                              })
                              setDropdownDocumentosAbierto(null)
                            })()
                          }}
                        >
                          Comprobante provisorio
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRemitoVentaId(ventaModal.id)
                            setDropdownDocumentosAbierto(null)
                          }}
                        >
                          Remito
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void (async () => {
                              const items = ventaModal.items?.length
                                ? ventaModal.items
                                : ((await apiService.getItemsVenta(ventaModal.id)).data ?? [])
                              await descargarOrdenEntregaPdf({
                                venta: {
                                  numero_venta: ventaModal.numero_venta,
                                  numero_op: ventaModal.numero_op,
                                  cliente_nombre: ventaModal.cliente_nombre,
                                  cliente_dni_cuit: ventaModal.cliente_dni_cuit,
                                  cliente_direccion: ventaModal.cliente_direccion,
                                  cliente_telefono: ventaModal.cliente_telefono,
                                  nombre_vendedor: ventaModal.nombre_vendedor,
                                  estado_pago: ventaModal.estado_pago,
                                  valor_total: ventaModal.valor_total,
                                  monto_pagado: ventaModal.monto_pagado,
                                  observaciones: ventaModal.observaciones
                                },
                                items
                              })
                              setDropdownDocumentosAbierto(null)
                            })()
                          }}
                        >
                          Orden de entrega
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void (async () => {
                              const res = await apiService.listarCobrosVenta(ventaModal.id)
                              await generarReciboCobrosVentaPDFCompleto(ventaModal, res.data || [])
                              setDropdownDocumentosAbierto(null)
                            })()
                          }}
                        >
                          Cobros / saldo
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="btn-action"
                    title="Nueva venta con el mismo cliente y las mismas líneas (sin número, cobros, OP ni facturas)"
                    onClick={() => {
                      void (async () => {
                        const items = ventaModal.items?.length
                          ? ventaModal.items
                          : ((await apiService.getItemsVenta(ventaModal.id)).data ?? [])
                        setCopiaVenta(plantillaVenta(ventaModal, items))
                        cerrarVentaModal()
                        setShowVentaRapida(true)
                      })()
                    }}
                  >
                    Copiar
                  </button>
                  <button
                    type="button"
                    className="btn-action"
                    title="Re-sincronizar con Control de Cajas"
                    disabled={resyncVentaId === ventaModal.id}
                    onClick={() => void handleResyncCajaVenta(ventaModal)}
                  >
                    {resyncVentaId === ventaModal.id ? '…' : 'Caja'}
                  </button>
                  {(ventaModal.estado_pago === 'Pendiente' || ventaModal.estado_pago === 'Parcial') && (
                    <button
                      type="button"
                      className="btn-action btn-action--mp"
                      onClick={() => setMpVentaModal(ventaModal)}
                    >
                      Mercado Pago
                    </button>
                  )}
                  <select
                    className="venta-estado-select"
                    value={ventaModal.metodo_pago || 'Otro'}
                    onChange={(e) =>
                      actualizarMetodoPagoVenta(
                        ventaModal,
                        e.target.value as
                          | 'Efectivo'
                          | 'Transferencia'
                          | 'Tarjeta'
                          | 'Cheque'
                          | 'Cuenta Corriente'
                          | 'Otro'
                      )
                    }
                  >
                    <option value="Efectivo">💵 Efectivo</option>
                    <option value="Tarjeta">💳 Tarjeta</option>
                    <option value="Transferencia">🏦 Transferencia</option>
                    <option value="Cheque">📄 Cheque</option>
                    <option value="Cuenta Corriente">📒 Cta. cte.</option>
                    <option value="Otro">Otro</option>
                  </select>
                  <select
                    className="venta-estado-select"
                    value={ventaModal.estado_pago}
                    onChange={(e) => actualizarEstadoPagoVenta(ventaModal, e.target.value as any)}
                  >
                    <option value="Pendiente">💳 Pendiente</option>
                    <option value="Parcial">💳 Parcial</option>
                    <option value="Pagado">💳 Pagado</option>
                    <option value="Cancelado">💳 Cancelado</option>
                  </select>
                </div>
              </div>
            </div>
          ) : null}

          {ventasFiltradas.length === 0 && (
            <div className="empty-state">
              <p>No hay ventas que coincidan con los filtros</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'por-facturar' && (
        <div className="crm-section" role="tabpanel" aria-labelledby="crm-tab-por-facturar">
          <p className="ventas-por-facturar__intro">
            Solo ventas sin factura AFIP vigente. Las ya facturadas (o con CAE) no aparecen. Transferencias van con
            alerta roja.
          </p>
          <div className="ventas-por-facturar__chips" role="group" aria-label="Filtrar por medio de pago">
            <button
              type="button"
              className={filtroPorFacturarMedio === 'todos' ? 'is-on' : ''}
              onClick={() => setFiltroPorFacturarMedio('todos')}
            >
              Todas ({ventasSinFactura.length})
            </button>
            <button
              type="button"
              className={`is-transfer${filtroPorFacturarMedio === 'transferencia' ? ' is-on' : ''}`}
              onClick={() => setFiltroPorFacturarMedio('transferencia')}
            >
              Transferencia ({ventasSinFacturaTransferencia.length})
            </button>
          </div>
          <div className="ventas-pipeline ventas-pipeline--por-facturar">
            {VENTA_PIPELINE_ESTADOS.filter((estado) => estado !== 'Cancelado').map((estado) => {
              const columnVentas = ventasPorFacturarVisibles.filter((v) => v.estado_pago === estado)
              const columnTotal = columnVentas.reduce((sum, v) => sum + Number(v.valor_total || 0), 0)
              return (
                <section key={estado} className="ventas-pipeline__col">
                  <header className="ventas-pipeline__col-head">
                    <span
                      className="ventas-pipeline__dot"
                      style={{ backgroundColor: getEstadoPagoColor(estado) }}
                    />
                    <h3>{estado}</h3>
                    <span className="ventas-pipeline__count">{columnVentas.length}</span>
                    <span className="ventas-pipeline__total">${columnTotal.toLocaleString()}</span>
                  </header>
                  <div className="ventas-pipeline__cards">
                    {columnVentas.slice(0, tarjetasVisibles['facturar:' + estado] ?? TARJETAS_POR_COLUMNA).map((venta) => {
                      const esTransfer = ventaEsTransferencia(venta)
                      const pago = leyendaPagoVenta(venta)
                      return (
                      <article
                        key={venta.id}
                        className={`venta-pipeline-card venta-pipeline-card--sin-factura${
                          esTransfer ? ' venta-pipeline-card--alerta-transferencia' : ''
                        }`}
                      >
                        <button
                          type="button"
                          className="venta-pipeline-card__open"
                          onClick={() => {
                            setActiveTab('ventas')
                            abrirVentaModal(venta.id)
                          }}
                        >
                          <div className="venta-pipeline-card__top">
                            <span className="venta-pipeline-card__client">{venta.cliente_nombre}</span>
                            <span className="venta-pipeline-card__amount">
                              ${Number(venta.valor_total || 0).toLocaleString()}
                            </span>
                          </div>
                          <span className="venta-pipeline-card__num">{venta.numero_venta}</span>
                          <div className="venta-pipeline-card__meta">
                            <span>{formatArgentinaDate(venta.fecha_venta)}</span>
                            {venta.numero_op ? (
                              <span className="venta-pipeline-card__op">{venta.numero_op}</span>
                            ) : null}
                            {esVentaClaude(venta) ? <span className="venta-tag-ai">{ETIQUETA_AI}</span> : null}
                          {esVentaLocal(venta) ? <span className="venta-detail-modal__chip">Equipamiento</span> : null}
                          </div>
                          {venta.cliente_empresa ? (
                            <span className="venta-pipeline-card__empresa">{venta.cliente_empresa}</span>
                          ) : null}
                          <span
                            className={`venta-pipeline-card__pago venta-pipeline-card__pago--${pago.tipo}${
                              esTransfer ? ' is-alerta' : ''
                            }`}
                          >
                            {pago.texto}
                          </span>
                          <span className="venta-pipeline-card__badges">
                            <span className="venta-pipeline-card__factura-pendiente">Sin factura</span>
                            {esTransfer ? (
                              <span className="venta-pipeline-card__alerta-transferencia">Transferencia</span>
                            ) : null}
                          </span>
                        </button>
                        <div className="venta-pipeline-card__actions">
                          <button
                            type="button"
                            className="btn-action"
                            onClick={() => {
                              setActiveTab('ventas')
                              abrirVentaModal(venta.id)
                            }}
                          >
                            Ver
                          </button>
                          <button
                            type="button"
                            className="btn-action btn-primary"
                            disabled={facturandoAfipId === venta.id}
                            onClick={() => void emitirFacturaAfipDesdeVenta(venta)}
                          >
                            {facturandoAfipId === venta.id ? 'Emitiendo…' : 'Facturar'}
                          </button>
                        </div>
                      </article>
                      )
                    })}
                    {columnVentas.length > (tarjetasVisibles['facturar:' + estado] ?? TARJETAS_POR_COLUMNA) ? (
                      <button
                        type="button"
                        className="ventas-pipeline__mas"
                        onClick={() =>
                          setTarjetasVisibles((prev) => ({
                            ...prev,
                            ['facturar:' + estado]: (prev['facturar:' + estado] ?? TARJETAS_POR_COLUMNA) + TARJETAS_POR_COLUMNA
                          }))
                        }
                      >
                        Mostrar más ({columnVentas.length - (tarjetasVisibles['facturar:' + estado] ?? TARJETAS_POR_COLUMNA)} restantes)
                      </button>
                    ) : null}
                    {columnVentas.length === 0 ? (
                      <p className="ventas-pipeline__empty">Sin ventas</p>
                    ) : null}
                  </div>
                </section>
              )
            })}
          </div>
          {ventasPorFacturarVisibles.length === 0 && (
            <div className="empty-state">
              <p>
                {filtroPorFacturarMedio === 'transferencia'
                  ? ventasSinFactura.length === 0
                    ? 'Todas las ventas de este listado ya tienen factura.'
                    : 'No hay ventas por transferencia sin factura.'
                  : 'Todas las ventas de este listado ya tienen factura.'}
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'arqueos' && vistaPropia && usuario && (
        <div className="crm-section ventas-caja-embed" role="tabpanel" aria-labelledby="crm-tab-arqueos">
          <CajaSectionHistorial
            usuarioNombre={usuarioEtiquetaCaja}
            usuarioId={usuario.id}
            soloArqueos
          />
        </div>
      )}

      {activeTab === 'egresos' && vistaPropia && usuario && (
        <div className="crm-section ventas-caja-embed" role="tabpanel" aria-labelledby="crm-tab-egresos">
          <CajaSectionEgresos
            isAdmin={false}
            usuarioNombre={usuarioEtiquetaCaja}
            usuarioId={usuario.id}
          />
        </div>
      )}

      {/* Tab: Presupuestos (presenciales — distinto de PCL portal online) */}
      {activeTab === 'presupuestos' && (
        <div className="crm-section" role="tabpanel" aria-labelledby="crm-tab-presupuestos">
          <div className="ventas-presupuestos-intro">
            <div>
              <h2>Presupuestos presenciales</h2>
              <p>
                Pipeline compartido: todos pueden ver, cambiar estado, aprobar y generar venta. Queda quién lo armó y el trazado de cada cambio.
                Armá desde la <button type="button" className="ventas-link-btn" onClick={() => setActiveTab('lista-precios')}>Lista de precios</button>{' '}
                (Lista 1 efectivo/débito · Lista 2 cuenta corriente). Los presupuestos online del portal (PCL) se gestionan en Portal de Clientes.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setOportunidadParaPresupuesto(null)
                setMostrarModalPresupuesto(true)
              }}
            >
              + Nuevo presupuesto
            </button>
          </div>
          {/* Filtros */}
          <div className="filtros-section">
            <div className="filtro-group">
              <label>Estado:</label>
              <select
                value={filtroEstadoPresupuesto}
                onChange={(e) => setFiltroEstadoPresupuesto(e.target.value)}
                className="filtro-select"
              >
                <option value="todos">Todos</option>
                <option value="borrador">Borrador</option>
                <option value="enviado">Enviado</option>
                <option value="aceptado">Aceptado</option>
                <option value="rechazado">Rechazado</option>
                <option value="cancelado">Cancelado</option>
                <option value="convertido">Convertido</option>
              </select>
            </div>
            <div className="filtro-group ventas-filtro-fecha">
              <label>Período</label>
              <div className="ventas-filtro-fecha__row">
                <input
                  type="date"
                  value={fechaDesdePresupuesto}
                  onChange={(e) => setFechaDesdePresupuesto(e.target.value)}
                  className="filtro-input"
                  aria-label="Desde"
                />
                <span className="ventas-filtro-fecha__sep">—</span>
                <input
                  type="date"
                  value={fechaHastaPresupuesto}
                  onChange={(e) => setFechaHastaPresupuesto(e.target.value)}
                  className="filtro-input"
                  aria-label="Hasta"
                />
              </div>
              <div className="ventas-filtro-fecha__presets">
                <button
                  type="button"
                  className={`ventas-filtro-preset${
                    fechaDesdePresupuesto === getArgentinaDateString() &&
                    fechaHastaPresupuesto === getArgentinaDateString()
                      ? ' active'
                      : ''
                  }`}
                  onClick={() => {
                    const hoy = getArgentinaDateString()
                    setFechaDesdePresupuesto(hoy)
                    setFechaHastaPresupuesto(hoy)
                  }}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  className={`ventas-filtro-preset${
                    !fechaDesdePresupuesto && !fechaHastaPresupuesto ? ' active' : ''
                  }`}
                  onClick={() => {
                    setFechaDesdePresupuesto('')
                    setFechaHastaPresupuesto('')
                  }}
                >
                  Todo
                </button>
              </div>
            </div>
            <div className="filtro-group" style={{ flex: 1, minWidth: '300px' }}>
              <label>🔍 Buscar:</label>
              <input
                ref={busquedaPresupuestoRef}
                type="text"
                placeholder="Buscar por número, cliente, teléfono, empresa, email..."
                value={busquedaPresupuesto}
                onChange={(e) => setBusquedaPresupuesto(e.target.value)}
                className="filtro-input"
                style={{ width: '100%' }}
              />
            </div>
          </div>

          {/* Pipeline de presupuestos */}
          <div className="ventas-pipeline ventas-pipeline--presupuestos">
            {PRESUPUESTO_PIPELINE_ESTADOS.map((estado) => {
              const columnPresupuestos = presupuestosPorEstado[estado]
              const columnTotal = columnPresupuestos.reduce(
                (sum, p) => sum + Number(p.precio_total || 0),
                0
              )
              return (
                <section key={estado} className="ventas-pipeline__col">
                  <header className="ventas-pipeline__col-head">
                    <span
                      className="ventas-pipeline__dot"
                      style={{ backgroundColor: getEstadoPresupuestoColor(estado) }}
                    />
                    <h3>{labelEstadoPresupuesto(estado)}</h3>
                    <span className="ventas-pipeline__count">{columnPresupuestos.length}</span>
                    <span className="ventas-pipeline__total">${columnTotal.toLocaleString()}</span>
                    {estado === 'enviado' || estado === 'aceptado' || estado === 'borrador' ? (() => {
                      const esperado = columnPresupuestos.reduce((s, p) => s + (Number(p.precio_total || 0) * (modeloCierre.prob(p)?.pct ?? 0)) / 100, 0)
                      return esperado > 0 ? (
                        <span className="ventas-pipeline__esperado" title="Monto × probabilidad de cierre de cada presupuesto">
                          ≈ ${Math.round(esperado).toLocaleString()} esperados
                        </span>
                      ) : null
                    })() : null}
                  </header>
                  <div className="ventas-pipeline__cards">
                    {columnPresupuestos.slice(0, tarjetasVisibles['presupuestos:' + estado] ?? TARJETAS_POR_COLUMNA).map((presupuesto) => (
                      <button
                        key={presupuesto.id}
                        type="button"
                        className="venta-pipeline-card"
                        onClick={() => abrirPresupuestoModal(presupuesto.id)}
                      >
                        <div className="venta-pipeline-card__top">
                          <span className="venta-pipeline-card__client">
                            {nombreSinRepeticion(presupuesto.cliente_nombre) || 'Cliente'}
                          </span>
                          <span className="venta-pipeline-card__amount">
                            ${Number(presupuesto.precio_total || 0).toLocaleString()}
                          </span>
                        </div>
                        <span className="venta-pipeline-card__num">{presupuesto.numero_presupuesto}</span>
                        <span className="venta-pipeline-card__autor">
                          {presupuesto.nombre_vendedor || 'Sin autor'}
                        </span>
                        <div className="venta-pipeline-card__meta">
                          <span>{formatArgentinaDate(presupuesto.fecha_creacion)}</span>
                          {presupuesto.tipo_lista_precio ? (
                            <span className="venta-pipeline-card__lista">
                              {labelListaPrecio(presupuesto.tipo_lista_precio)}
                            </span>
                          ) : null}
                        </div>
                        {presupuesto.cliente_empresa ? (
                          <span className="venta-pipeline-card__empresa">{presupuesto.cliente_empresa}</span>
                        ) : null}
                        {estado === 'enviado' ? (() => {
                          // Antigüedad sin respuesta: tibio desde 7 días, frío desde 21.
                          const dias = Math.floor((Date.now() - Date.parse(String(presupuesto.fecha_envio || presupuesto.fecha_creacion))) / 86400000)
                          return Number.isFinite(dias) ? (
                            <span className={`venta-pipeline-card__edad${dias >= diasFrio ? ' is-frio' : dias >= diasTibio ? ' is-tibio' : ''}`}>
                              {dias <= 0 ? 'Enviado hoy' : `Sin respuesta hace ${dias} d`}
                            </span>
                          ) : null
                        })() : null}
                        {(() => {
                          const pr = modeloCierre.prob(presupuesto)
                          if (!pr) return null
                          const nivel = pr.pct >= 60 ? 'alta' : pr.pct >= 30 ? 'media' : 'baja'
                          return (
                            <span className={`venta-pipeline-card__prob is-${nivel}`} title={pr.factores.join('\n')}>
                              <span className="venta-pipeline-card__prob-bar"><i style={{ width: `${pr.pct}%` }} /></span>
                              {pr.pct}% de cierre
                            </span>
                          )
                        })()}
                        {(estado === 'rechazado' || estado === 'cancelado') && presupuesto.motivo_perdida ? (
                          <span className="venta-pipeline-card__perdida">Motivo: {presupuesto.motivo_perdida}</span>
                        ) : null}
                      </button>
                    ))}
                    {columnPresupuestos.length > (tarjetasVisibles['presupuestos:' + estado] ?? TARJETAS_POR_COLUMNA) ? (
                      <button
                        type="button"
                        className="ventas-pipeline__mas"
                        onClick={() =>
                          setTarjetasVisibles((prev) => ({
                            ...prev,
                            ['presupuestos:' + estado]: (prev['presupuestos:' + estado] ?? TARJETAS_POR_COLUMNA) + TARJETAS_POR_COLUMNA
                          }))
                        }
                      >
                        Mostrar más ({columnPresupuestos.length - (tarjetasVisibles['presupuestos:' + estado] ?? TARJETAS_POR_COLUMNA)} restantes)
                      </button>
                    ) : null}
                    {columnPresupuestos.length === 0 ? (
                      <p className="ventas-pipeline__empty">Sin presupuestos</p>
                    ) : null}
                  </div>
                </section>
              )
            })}
          </div>

          {presupuestoModal ? (
            <div
              className="modal-overlay venta-detail-modal-overlay"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) cerrarPresupuestoModal()
              }}
            >
              <div
                className="modal-content venta-detail-modal presupuesto-detail-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="presupuesto-detail-title"
              >
                <div className="modal-header">
                  <div>
                    <h2 id="presupuesto-detail-title">
                      {presupuestoCabeceraDraft.cliente_nombre || presupuestoModal.cliente_nombre || 'Cliente'}
                    </h2>
                    <p className="venta-detail-modal__sub">
                      {presupuestoModal.numero_presupuesto}
                      {presupuestoModal.cliente_empresa ? ` · ${presupuestoModal.cliente_empresa}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="modal-close"
                    onClick={cerrarPresupuestoModal}
                    aria-label="Cerrar"
                  >
                    ✕
                  </button>
                </div>

                <div className="modal-body venta-detail-modal__body">
                  <div className="venta-detail-modal__badges">
                    <span
                      className="estado-badge estado-badge--sm"
                      style={{ backgroundColor: getEstadoPresupuestoColor(presupuestoModal.estado) }}
                    >
                      {labelEstadoPresupuesto(presupuestoModal.estado)}
                    </span>
                    {presupuestoModal.tipo_lista_precio ? (
                      <span className="venta-detail-modal__chip">
                        {labelListaPrecio(presupuestoModal.tipo_lista_precio)}
                      </span>
                    ) : null}
                  </div>

                  <div className="venta-compact-summary venta-compact-summary--modal">
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Cliente</span>
                      <input
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.cliente_nombre}
                        disabled={presupuestoEditBusy}
                        onChange={(e) =>
                          setPresupuestoCabeceraDraft((prev) => ({ ...prev, cliente_nombre: e.target.value }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Empresa</span>
                      <input
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.cliente_empresa}
                        disabled={presupuestoEditBusy}
                        onChange={(e) =>
                          setPresupuestoCabeceraDraft((prev) => ({ ...prev, cliente_empresa: e.target.value }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Total</span>
                      <span className="venta-compact-v">
                        $
                        {presupuestoItemsDraft
                          .reduce((sum, it) => {
                            return (
                              sum +
                              importeLineaVentaPct(
                                parseDecimalDraft(it.precio_unitario),
                                parseDecimalDraft(it.cantidad),
                                clampDescuentoPct(parseDecimalDraft(it.descuento))
                              )
                            )
                          }, 0)
                          .toLocaleString('es-AR', { maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Lista</span>
                      <select
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.tipo_lista_precio}
                        disabled={presupuestoEditBusy}
                        onChange={(e) =>
                          setPresupuestoCabeceraDraft((prev) => ({
                            ...prev,
                            tipo_lista_precio: e.target.value as '' | TipoListaPrecioVentas
                          }))
                        }
                      >
                        <option value="">Sin lista</option>
                        <option value="lista_1">{LISTAS_PRECIO_VENTAS.lista_1.label}</option>
                        <option value="lista_2">{LISTAS_PRECIO_VENTAS.lista_2.label}</option>
                      </select>
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Creación</span>
                      <span className="venta-compact-v">
                        {formatArgentinaDate(presupuestoModal.fecha_creacion)}
                      </span>
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Vencimiento</span>
                      <input
                        type="date"
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.fecha_vencimiento}
                        disabled={presupuestoEditBusy}
                        onChange={(e) =>
                          setPresupuestoCabeceraDraft((prev) => ({
                            ...prev,
                            fecha_vencimiento: e.target.value
                          }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Lo hizo</span>
                      <span className="venta-compact-v">
                        {presupuestoModal.nombre_vendedor || 'Sin autor registrado'}
                      </span>
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Tel / WhatsApp</span>
                      <input
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.cliente_telefono}
                        disabled={presupuestoEditBusy}
                        onChange={(e) =>
                          setPresupuestoCabeceraDraft((prev) => ({
                            ...prev,
                            cliente_telefono: e.target.value
                          }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Email</span>
                      <input
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.cliente_email}
                        disabled={presupuestoEditBusy}
                        onChange={(e) =>
                          setPresupuestoCabeceraDraft((prev) => ({ ...prev, cliente_email: e.target.value }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">DNI/CUIT</span>
                      <input
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.cliente_dni_cuit}
                        disabled={presupuestoEditBusy}
                        onChange={(e) =>
                          setPresupuestoCabeceraDraft((prev) => ({
                            ...prev,
                            cliente_dni_cuit: e.target.value
                          }))
                        }
                      />
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Cond. IVA</span>
                      <select
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.cliente_condicion_iva}
                        disabled={presupuestoEditBusy || !presupuestoModal.id_cliente}
                        title={
                          presupuestoModal.id_cliente
                            ? 'Condición frente al IVA del cliente'
                            : 'Vinculá un cliente de la ficha para editar la condición de IVA'
                        }
                        onChange={(e) => {
                          const iva = e.target.value as CondicionIvaCliente | ''
                          setPresupuestoCabeceraDraft((prev) => ({
                            ...prev,
                            cliente_condicion_iva: iva
                          }))
                          if (esClienteIvaExento(iva)) setPresupuestoSacarIva(true)
                        }}
                      >
                        <option value="">Elegir…</option>
                        {CONDICIONES_IVA_CLIENTE.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="venta-compact-row">
                      <span className="venta-compact-k">Dirección</span>
                      <input
                        className="venta-detail-input"
                        value={presupuestoCabeceraDraft.cliente_direccion}
                        disabled={presupuestoEditBusy}
                        onChange={(e) =>
                          setPresupuestoCabeceraDraft((prev) => ({
                            ...prev,
                            cliente_direccion: e.target.value
                          }))
                        }
                      />
                    </div>
                    {!presupuestoModal.id_cliente ? (
                      <p className="venta-detail-modal__sub" style={{ margin: '4px 0 0' }}>
                        Sin cliente vinculado: la condición de IVA se edita cuando el presupuesto tiene ficha de cliente.
                      </p>
                    ) : null}
                    <div className="venta-detail-save-row">
                      <button
                        type="button"
                        className="btn-action btn-primary"
                        disabled={presupuestoEditBusy}
                        onClick={() => void guardarPresupuestoModal()}
                      >
                        {presupuestoEditBusy ? 'Guardando…' : 'Guardar cambios'}
                      </button>
                    </div>
                  </div>

                  {presupuestoModalLoading ? (
                    <p className="presupuesto-detail-loading">Cargando ítems…</p>
                  ) : (
                    <div className="venta-detail-block venta-detail-block--items">
                      <h3 className="venta-detail-block__title">
                        Ítems <span className="venta-detail-block__count">{presupuestoItemsDraft.length}</span>
                      </h3>
                      {presupuestoItemsDraft.length > 0 ? (
                        <ul className="venta-detail-item-list">
                          {presupuestoItemsDraft.map((item) => {
                            const qty = parseDecimalDraft(item.cantidad)
                            const unit = parseDecimalDraft(item.precio_unitario)
                            const descPct = clampDescuentoPct(parseDecimalDraft(item.descuento))
                            const preview = importeLineaVentaPct(unit, qty, descPct)
                            return (
                              <li key={item.key} className="venta-detail-item venta-detail-item--edit">
                                <input
                                  className="venta-detail-input venta-detail-input--wide"
                                  value={item.descripcion}
                                  disabled={presupuestoEditBusy}
                                  onChange={(e) =>
                                    setPresupuestoItemsDraft((prev) =>
                                      prev.map((it) =>
                                        it.key === item.key ? { ...it, descripcion: e.target.value } : it
                                      )
                                    )
                                  }
                                />
                                {item.codigo_articulo ? (
                                  <span className="venta-detail-item__code">{item.codigo_articulo}</span>
                                ) : null}
                                <div className="venta-detail-item__grid">
                                  <label>
                                    Cant.
                                    <input
                                      className="venta-detail-input"
                                      inputMode="decimal"
                                      value={item.cantidad}
                                      disabled={presupuestoEditBusy}
                                      onChange={(e) =>
                                        setPresupuestoItemsDraft((prev) =>
                                          prev.map((it) =>
                                            it.key === item.key ? { ...it, cantidad: e.target.value } : it
                                          )
                                        )
                                      }
                                    />
                                  </label>
                                  <label>
                                    Unit.
                                    <input
                                      className="venta-detail-input"
                                      inputMode="decimal"
                                      value={item.precio_unitario}
                                      disabled={presupuestoEditBusy}
                                      onChange={(e) =>
                                        setPresupuestoItemsDraft((prev) =>
                                          prev.map((it) =>
                                            it.key === item.key
                                              ? { ...it, precio_unitario: e.target.value, precioEditado: true }
                                              : it
                                          )
                                        )
                                      }
                                    />
                                  </label>
                                  <label>
                                    Desc. %
                                    <input
                                      className="venta-detail-input"
                                      inputMode="decimal"
                                      value={item.descuento}
                                      disabled={presupuestoEditBusy}
                                      onChange={(e) =>
                                        setPresupuestoItemsDraft((prev) =>
                                          prev.map((it) =>
                                            it.key === item.key ? { ...it, descuento: e.target.value } : it
                                          )
                                        )
                                      }
                                    />
                                  </label>
                                  <span className="venta-detail-item__sub">
                                    ${preview.toLocaleString('es-AR', { maximumFractionDigits: 2 })}
                                  </span>
                                </div>
                                <div className="venta-detail-item__actions">
                                  <button
                                    type="button"
                                    className="btn-action"
                                    disabled={presupuestoEditBusy}
                                    onClick={() =>
                                      setPresupuestoItemsDraft((prev) => prev.filter((it) => it.key !== item.key))
                                    }
                                  >
                                    Quitar
                                  </button>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      ) : (
                        <p className="venta-detail-block__text">Sin ítems. Buscá en la lista o agregá uno libre.</p>
                      )}

                      <div className="presupuesto-detail-catalogo">
                        <p className="presupuesto-detail-catalogo__hint">
                          Misma lista que precios ·{' '}
                          <strong>
                            {presupuestoSacarIva ? 'neto Flexxus (sin IVA/recargos)' : 'con IVA y recargos'}
                          </strong>
                          {presupuestoCabeceraDraft.tipo_lista_precio
                            ? ` · ${labelListaPrecio(presupuestoListaActiva)}`
                            : ' · Lista 1 (por defecto)'}
                          {presupuestoSacarIva
                            ? ' · el PDF no discrimina IVA'
                            : ' · en el PDF se discrimina neto / IVA / total'}
                        </p>
                        <label className="formas-pago-check" style={{ marginBottom: 10 }}>
                          <input
                            type="checkbox"
                            checked={presupuestoSacarIva}
                            disabled={presupuestoEditBusy}
                            onChange={(e) => setPresupuestoSacarIva(e.target.checked)}
                          />
                          <span>Sacar el IVA de los precios</span>
                        </label>
                        <div className="lista-precios-filtros">
                          <input
                            type="text"
                            className="venta-detail-input venta-detail-input--wide"
                            placeholder="Buscar por código, nombre o rubro…"
                            value={presupuestoBusquedaArticulo}
                            disabled={presupuestoEditBusy}
                            onChange={(e) => setPresupuestoBusquedaArticulo(e.target.value)}
                            autoComplete="off"
                          />
                          {presupuestoCategoriasArticulos.length > 0 ? (
                            <select
                              className="venta-detail-input lista-precios-categoria"
                              value={presupuestoCategoriaArticulo}
                              disabled={presupuestoEditBusy}
                              onChange={(e) => setPresupuestoCategoriaArticulo(e.target.value)}
                            >
                              <option value="todas">Todos los rubros</option>
                              {presupuestoCategoriasArticulos.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </div>
                        <div className="lista-precios-panel">
                          {presupuestoCatalogoLoading ? (
                            <p className="lista-precios-empty">Cargando catálogo…</p>
                          ) : presupuestoArticulosFiltrados.length === 0 ? (
                            <p className="lista-precios-empty">
                              {presupuestoBusquedaArticulo.trim() || presupuestoCategoriaArticulo !== 'todas'
                                ? 'Sin resultados. Probá con otras palabras o rubro.'
                                : 'No hay artículos en la lista de precios.'}
                            </p>
                          ) : (
                            <div className="lista-precios-scroll">
                              {presupuestoArticulosFiltrados.slice(0, 80).map((articulo) => {
                                const precio = resolvePrecioParaPresupuesto(
                                  articulo,
                                  presupuestoListaActiva,
                                  presupuestoSacarIva,
                                  presupuestoAjustesPrecios
                                )
                                const yaAgregado = presupuestoItemsDraft.some(
                                  (it) =>
                                    it.id_articulo_empresa === articulo.id ||
                                    (!!articulo.codigo &&
                                      !!it.codigo_articulo &&
                                      it.codigo_articulo.trim().toLowerCase() ===
                                        articulo.codigo.trim().toLowerCase())
                                )
                                return (
                                  <button
                                    key={articulo.id}
                                    type="button"
                                    className={`lista-precios-row${yaAgregado ? ' lista-precios-row--added' : ''}`}
                                    disabled={presupuestoEditBusy || precio == null || yaAgregado}
                                    onClick={() => agregarArticuloPresupuestoDraft(articulo)}
                                  >
                                    <span className="lista-precios-row__codigo" title={articulo.codigo || ''}>
                                      {articulo.codigo || '—'}
                                    </span>
                                    <span
                                      className="lista-precios-row__nombre"
                                      title={articulo.descripcion?.trim() || articulo.nombre}
                                    >
                                      <span className="lista-precios-row__nombre-wrap">
                                        <span className="lista-precios-row__nombre-text">{articulo.nombre}</span>
                                        {articulo.descripcion?.trim() &&
                                        articulo.descripcion.trim() !== articulo.nombre.trim() ? (
                                          <span className="lista-precios-row__desc">{articulo.descripcion}</span>
                                        ) : null}
                                      </span>
                                    </span>
                                    <span className="lista-precios-row__precio">
                                      {precio != null
                                        ? `$${precio.toLocaleString('es-AR', { minimumFractionDigits: 2 })} / ${etiquetaUnidadCorta(articulo.unidad_medida)}`
                                        : '—'}
                                    </span>
                                  </button>
                                )
                              })}
                              {presupuestoArticulosFiltrados.length > 80 ? (
                                <p className="lista-precios-more">
                                  Mostrando 80 de {presupuestoArticulosFiltrados.length}. Acotá la búsqueda
                                  para ver más.
                                </p>
                              ) : null}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn-action"
                          disabled={presupuestoEditBusy}
                          onClick={() =>
                            setPresupuestoItemsDraft((prev) => [
                              ...prev,
                              {
                                key: `n-${Date.now()}`,
                                descripcion: '',
                                cantidad: '1',
                                precio_unitario: '',
                                descuento: '',
                                precioEditado: true
                              }
                            ])
                          }
                        >
                          + Ítem libre (sin lista)
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="venta-detail-block venta-detail-block--formas-pago">
                    <h3 className="venta-detail-block__title">Formas de pago (PDF)</h3>
                    <p className="venta-detail-block__text">
                      Marcá las que querés ofrecer; se dibujan en el recuadro del presupuesto.
                    </p>
                    <div className="formas-pago-checklist" role="group" aria-label="Formas de pago">
                      {presupuestoMediosChecklist.map((medio) => {
                        const checked = presupuestoCabeceraDraft.formas_pago.includes(medio.codigo)
                        return (
                          <label key={medio.codigo} className="formas-pago-check">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={presupuestoEditBusy}
                              onChange={() =>
                                setPresupuestoCabeceraDraft((prev) => ({
                                  ...prev,
                                  formas_pago: checked
                                    ? prev.formas_pago.filter((c) => c !== medio.codigo)
                                    : [...prev.formas_pago, medio.codigo]
                                }))
                              }
                            />
                            <span>{medio.label}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>

                  <div className="venta-detail-block venta-detail-block--notes venta-detail-block--notes-client">
                    <h3 className="venta-detail-block__title">Observaciones cliente</h3>
                    <textarea
                      className="venta-detail-input venta-detail-input--area"
                      rows={3}
                      value={presupuestoCabeceraDraft.observaciones_cliente}
                      disabled={presupuestoEditBusy}
                      onChange={(e) =>
                        setPresupuestoCabeceraDraft((prev) => ({
                          ...prev,
                          observaciones_cliente: e.target.value
                        }))
                      }
                    />
                  </div>

                  <div className="venta-detail-block venta-detail-block--audit">
                    <h3 className="venta-detail-block__title">Trazado de cambios</h3>
                    {presupuestoAuditoria.length > 0 ? (
                      <ul className="venta-detail-audit">
                        {presupuestoAuditoria.map((row) => (
                          <li key={row.id}>
                            <strong>{row.actor_nombre || 'Usuario'}</strong>{' '}
                            {etiquetaAuditoriaPresupuesto(row)}
                            <span> · {formatArgentinaDate(row.created_at)}</span>
                            {row.motivo ? <em> — {row.motivo}</em> : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="venta-detail-block__text">Todavía no hay cambios registrados.</p>
                    )}
                  </div>

                  <div className="venta-detail-block venta-detail-block--notes venta-detail-block--notes-internal">
                    <h3 className="venta-detail-block__title">Observaciones internas</h3>
                    <textarea
                      className="venta-detail-input venta-detail-input--area"
                      rows={3}
                      value={presupuestoCabeceraDraft.observaciones_internas}
                      disabled={presupuestoEditBusy}
                      onChange={(e) =>
                        setPresupuestoCabeceraDraft((prev) => ({
                          ...prev,
                          observaciones_internas: e.target.value
                        }))
                      }
                    />
                    {(() => {
                      const urls = extraerUrlsDeObservaciones(
                        presupuestoCabeceraDraft.observaciones_internas
                      ).filter(
                        (u) =>
                          !u.includes('wa.me/') &&
                          (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(u) ||
                            u.includes('/storage/') ||
                            u.includes('presupuesto-web'))
                      )
                      if (!urls.length) return null
                      return (
                        <div className="presupuesto-adjuntos">
                          {urls.map((url) => (
                            <a
                              key={url}
                              className="presupuesto-adjunto"
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Abrir imagen"
                            >
                              <img src={url} alt="Adjunto del presupuesto" />
                            </a>
                          ))}
                        </div>
                      )
                    })()}
                  </div>
                </div>

                <div className="modal-footer venta-detail-modal__footer">
                  <button
                    type="button"
                    className="btn-action btn-primary"
                    disabled={presupuestoEditBusy}
                    onClick={() => void guardarPresupuestoModal()}
                  >
                    {presupuestoEditBusy ? 'Guardando…' : 'Guardar cambios'}
                  </button>
                  <button
                    type="button"
                    className="btn-action"
                    onClick={() => void accionPresupuestoPdf(presupuestoModal, 'pdf')}
                  >
                    📥 PDF
                  </button>
                  <button
                    type="button"
                    className="btn-action"
                    title="Presupuesto en hoja A4 para imprimir"
                    onClick={() => void accionPresupuestoPdf(presupuestoModal, 'a4')}
                  >
                    📄 PDF A4
                  </button>
                  <button
                    type="button"
                    className="btn-action"
                    title="Presupuesto nuevo con el mismo cliente y las mismas líneas (sin número, fechas ni estado)"
                    onClick={() => {
                      setCopiaPresupuesto(plantillaPresupuesto(presupuestoModal, presupuestoModalItems))
                      cerrarPresupuestoModal()
                      setMostrarModalPresupuesto(true)
                    }}
                  >
                    📋 Copiar como nuevo
                  </button>
                  <button
                    type="button"
                    className="btn-action"
                    onClick={() => void accionPresupuestoPdf(presupuestoModal, 'whatsapp')}
                  >
                    💬 WhatsApp
                  </button>
                  {(presupuestoModal.cliente_email || presupuestoModal.cliente_telefono) && (
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() =>
                        void accionPresupuestoPdf(
                          presupuestoModal,
                          presupuestoModal.cliente_email ? 'email' : 'whatsapp'
                        )
                      }
                    >
                      ✉️ Enviar
                    </button>
                  )}
                  {presupuestoModal.id_cliente ? (
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() => {
                        cerrarPresupuestoModal()
                        navigate(clientesPerfil(presupuestoModal.id_cliente!))
                      }}
                    >
                      👤 Cliente
                    </button>
                  ) : null}
                  {presupuestoModal.id_op_asociada ? (
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() => {
                        cerrarPresupuestoModal()
                        navigate(`/op/${presupuestoModal.id_op_asociada}`)
                      }}
                    >
                      👁️ Ver OP
                    </button>
                  ) : null}
                  {presupuestoModal.id_venta_asociada ? (
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() => {
                        cerrarPresupuestoModal()
                        setActiveTab('ventas')
                        abrirVentaModal(presupuestoModal.id_venta_asociada!)
                      }}
                    >
                      🧾 Ver venta
                    </button>
                  ) : presupuestoModal.estado !== 'rechazado' && presupuestoModal.estado !== 'cancelado' ? (
                    <button
                      type="button"
                      className="btn-action btn-action--venta"
                      onClick={() => void abrirVentaDesdePresupuesto(presupuestoModal)}
                    >
                      🧾 Generar venta
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn-action"
                    onClick={() => setFichaCliente({ id_cliente: presupuestoModal.id_cliente ?? null, nombre: presupuestoModal.cliente_nombre })}
                  >
                    👤 Ficha del cliente
                  </button>
                  <label className="presupuesto-estado-select">
                    <span>Estado</span>
                    <select
                      value={presupuestoModal.estado}
                      onChange={(e) =>
                        void actualizarEstadoPresupuestoModal(
                          presupuestoModal,
                          e.target.value as EstadoPresupuestoCliente
                        )
                      }
                    >
                      {PRESUPUESTO_PIPELINE_ESTADOS.map((e) => (
                        <option key={e} value={e}>
                          {labelEstadoPresupuesto(e)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </div>
          ) : null}

          {presupuestosFiltrados.length === 0 && (
            <div className="empty-state">
              <p>No hay presupuestos que coincidan con los filtros</p>
            </div>
          )}
        </div>
      )}

      {fichaCliente && (
        <ClienteFicha360Modal
          consulta={fichaCliente}
          onCerrar={() => setFichaCliente(null)}
          onNuevoPresupuesto={nuevoPresupuestoParaCliente}
          onPreguntarPlotAI={preguntarPlotAI}
          onAbrirPresupuesto={abrirPresupuestoDesdeCrm}
          onAbrirVenta={abrirVentaDesdeCrm}
        />
      )}

      {perdidaPendiente && (
        <MotivoPerdidaModal
          numero={perdidaPendiente.presupuesto.numero_presupuesto}
          estado={perdidaPendiente.estado}
          onCancelar={() => setPerdidaPendiente(null)}
          onConfirmar={(motivo) => {
            const { presupuesto, estado } = perdidaPendiente
            setPerdidaPendiente(null)
            void actualizarEstadoPresupuestoModal(presupuesto, estado, motivo)
          }}
        />
      )}

      {/* Modal: Crear/Editar Oportunidad */}
      {mostrarModalOportunidad && (
        <div className="modal-overlay" onClick={() => setMostrarModalOportunidad(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{oportunidadEditando ? 'Editar Oportunidad' : 'Nueva Oportunidad'}</h2>
              <button className="modal-close" onClick={() => setMostrarModalOportunidad(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Cliente *</label>
                <div className="cliente-search-container" style={{ position: 'relative' }}>
                  <input
                    type="text"
                    value={busquedaCliente}
                    onChange={(e) => {
                      setBusquedaCliente(e.target.value)
                      setFormOportunidad({ ...formOportunidad, cliente_nombre: e.target.value })
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return
                      if (clientesEncontrados.length === 0) return
                      e.preventDefault()
                      seleccionarCliente(clientesEncontrados[0])
                    }}
                    placeholder="Buscar cliente: nombre, DNI, tel. (Enter = 1.º · 4+ letras y 1 solo match = autoselección)"
                    style={{ paddingRight: buscandoClientes ? '35px' : '12px' }}
                  />
                  {buscandoClientes && (
                    <span className="loading-spinner" style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)' }}>⏳</span>
                  )}
                  {clientesEncontrados.length > 0 && (
                    <div className="dropdown-results" style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, background: 'var(--surface-card)', border: '1px solid var(--surface-border)', borderRadius: '8px', maxHeight: '300px', overflowY: 'auto', marginTop: '4px' }}>
                      {clientesEncontrados.map((cliente) => (
                        <div
                          key={cliente.id}
                          className="dropdown-item"
                          onClick={() => seleccionarCliente(cliente)}
                          style={{ padding: '12px 16px', cursor: 'pointer', borderBottom: '1px solid var(--surface-border)' }}
                        >
                          <strong>{cliente.nombre}</strong>
                          {cliente.dni_cuit && <div className="dropdown-subtext">DNI/CUIT: {cliente.dni_cuit}</div>}
                          {cliente.telefono && <div className="dropdown-subtext">Tel: {cliente.telefono}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {clienteSeleccionado && (
                  <div style={{ marginTop: '8px', padding: '8px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '6px', fontSize: '0.9rem' }}>
                    ✓ Cliente seleccionado: <strong>{clienteSeleccionado.nombre}</strong>
                  </div>
                )}
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Teléfono</label>
                  <input
                    type="text"
                    value={formOportunidad.cliente_telefono}
                    onChange={(e) => setFormOportunidad({ ...formOportunidad, cliente_telefono: e.target.value })}
                    placeholder="Teléfono"
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    value={formOportunidad.cliente_email}
                    onChange={(e) => setFormOportunidad({ ...formOportunidad, cliente_email: e.target.value })}
                    placeholder="Email"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>DNI/CUIT</label>
                  <input
                    type="text"
                    value={formOportunidad.cliente_dni_cuit}
                    onChange={(e) => setFormOportunidad({ ...formOportunidad, cliente_dni_cuit: e.target.value })}
                    placeholder="DNI/CUIT"
                  />
                </div>
                <div className="form-group">
                  <label>Empresa</label>
                  <input
                    type="text"
                    value={formOportunidad.cliente_empresa}
                    onChange={(e) => setFormOportunidad({ ...formOportunidad, cliente_empresa: e.target.value })}
                    placeholder="Empresa"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Dirección</label>
                <input
                  type="text"
                  value={formOportunidad.cliente_direccion}
                  onChange={(e) => setFormOportunidad({ ...formOportunidad, cliente_direccion: e.target.value })}
                  placeholder="Dirección"
                />
              </div>
              <div className="form-group">
                <label>Descripción</label>
                <textarea
                  value={formOportunidad.descripcion}
                  onChange={(e) => setFormOportunidad({ ...formOportunidad, descripcion: e.target.value })}
                  placeholder="Descripción del proyecto o necesidad"
                  rows={3}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Valor Estimado</label>
                  <input
                    type="number"
                    value={formOportunidad.valor_estimado}
                    onChange={(e) => setFormOportunidad({ ...formOportunidad, valor_estimado: e.target.value })}
                    placeholder="0.00"
                    step="0.01"
                  />
                </div>
                <div className="form-group">
                  <label>Probabilidad de Cierre (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formOportunidad.probabilidad_cierre}
                    onChange={(e) => setFormOportunidad({ ...formOportunidad, probabilidad_cierre: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Etapa</label>
                  <select
                    value={formOportunidad.etapa}
                    onChange={(e) => setFormOportunidad({ ...formOportunidad, etapa: e.target.value as any })}
                  >
                    <option value="Prospecto">Prospecto</option>
                    <option value="Calificación">Calificación</option>
                    <option value="Propuesta">Propuesta</option>
                    <option value="Negociación">Negociación</option>
                    <option value="Cerrado">Cerrado</option>
                    <option value="Perdido">Perdido</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Fecha Cierre Estimada</label>
                  <input
                    type="date"
                    value={formOportunidad.fecha_cierre_estimada}
                    onChange={(e) => setFormOportunidad({ ...formOportunidad, fecha_cierre_estimada: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Observaciones</label>
                <textarea
                  value={formOportunidad.observaciones}
                  onChange={(e) => setFormOportunidad({ ...formOportunidad, observaciones: e.target.value })}
                  placeholder="Observaciones adicionales"
                  rows={2}
                />
              </div>

              <div className="plotai-opp-panel">
                <div className="plotai-opp-header">
                  <div>
                    <div className="plotai-opp-title">✨ RubiaAI</div>
                    <div className="plotai-opp-sub">Informe sugerido para esta oportunidad (solo acá).</div>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={generarInformePlotAiOportunidad}
                    disabled={plotAiInformeLoading}
                  >
                    {plotAiInformeLoading ? 'Generando…' : 'Generar informe'}
                  </button>
                </div>
                {plotAiInformeError ? <div className="plotai-opp-error">{plotAiInformeError}</div> : null}
                {plotAiInforme ? (
                  <pre className="plotai-opp-output">{plotAiInforme}</pre>
                ) : (
                  <div className="plotai-opp-placeholder">
                    Completá cliente, descripción y valor estimado para un informe más preciso.
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setMostrarModalOportunidad(false)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={handleGuardarOportunidad}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Agregar Seguimiento */}
      {mostrarModalSeguimiento && oportunidadParaSeguimiento && (
        <div className="modal-overlay" onClick={() => setMostrarModalSeguimiento(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Agregar Seguimiento - {oportunidadParaSeguimiento.cliente_nombre}</h2>
              <button className="modal-close" onClick={() => setMostrarModalSeguimiento(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Tipo de Seguimiento</label>
                <select
                  value={formSeguimiento.tipo_seguimiento}
                  onChange={(e) => setFormSeguimiento({ ...formSeguimiento, tipo_seguimiento: e.target.value as any })}
                >
                  <option value="Llamada">Llamada</option>
                  <option value="Email">Email</option>
                  <option value="Reunión">Reunión</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Visita">Visita</option>
                  <option value="Propuesta">Propuesta</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>
              <div className="form-group">
                <label>Descripción *</label>
                <textarea
                  value={formSeguimiento.descripcion}
                  onChange={(e) => setFormSeguimiento({ ...formSeguimiento, descripcion: e.target.value })}
                  placeholder="Detalles del seguimiento"
                  rows={4}
                />
              </div>
              <div className="form-group">
                <label>Próxima Acción</label>
                <input
                  type="text"
                  value={formSeguimiento.proxima_accion}
                  onChange={(e) => setFormSeguimiento({ ...formSeguimiento, proxima_accion: e.target.value })}
                  placeholder="Qué hacer a continuación"
                />
              </div>
              <div className="form-group">
                <label>Fecha Próxima Acción</label>
                <input
                  type="date"
                  value={formSeguimiento.fecha_proxima_accion}
                  onChange={(e) => setFormSeguimiento({ ...formSeguimiento, fecha_proxima_accion: e.target.value })}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setMostrarModalSeguimiento(false)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={handleGuardarSeguimiento}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Convertir a Venta */}
      {mostrarModalConvertir && oportunidadParaConvertir && (
        <div className="modal-overlay" onClick={() => setMostrarModalConvertir(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Convertir a Venta - {oportunidadParaConvertir.cliente_nombre}</h2>
              <button className="modal-close" onClick={() => setMostrarModalConvertir(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Número de OP *</label>
                <input
                  type="text"
                  list="ordenes-list"
                  value={formVenta.numero_op}
                  onChange={(e) => {
                    setFormVenta({ ...formVenta, numero_op: e.target.value })
                    const orden = ordenesDisponibles.find(o => o.numero_op === e.target.value)
                    if (orden) {
                      setFormVenta(prev => ({ ...prev, id_op: orden.id.toString() }))
                    }
                  }}
                  placeholder="Número de OP"
                />
                <datalist id="ordenes-list">
                  {ordenesDisponibles.map((orden) => (
                    <option key={orden.id} value={orden.numero_op}>
                      {orden.cliente} - {orden.numero_op}
                    </option>
                  ))}
                </datalist>
              </div>
              <div className="form-row">
              <div className="form-group">
                <label>Valor Total *</label>
                <input
                  type="number"
                  value={formVenta.valor_total}
                  onChange={(e) => setFormVenta({ ...formVenta, valor_total: e.target.value })}
                  placeholder="0.00"
                  step="0.01"
                  readOnly={itemsVenta.length > 0}
                  style={itemsVenta.length > 0 ? { backgroundColor: 'rgba(255, 255, 255, 0.05)', cursor: 'not-allowed' } : {}}
                />
                {itemsVenta.length > 0 && (
                  <small style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                    Calculado automáticamente desde items
                  </small>
                )}
              </div>
                <div className="form-group">
                  <label>Método de Pago</label>
                  <select
                    value={formVenta.metodo_pago}
                    onChange={(e) => setFormVenta({ ...formVenta, metodo_pago: e.target.value as any })}
                  >
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Tarjeta">Tarjeta</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Cuenta Corriente">Cuenta Corriente</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Estado de Pago</label>
                  <select
                    value={formVenta.estado_pago}
                    onChange={(e) => setFormVenta({ ...formVenta, estado_pago: e.target.value as any })}
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="Parcial">Parcial</option>
                    <option value="Pagado">Pagado</option>
                    <option value="Cancelado">Cancelado</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Fecha de Venta</label>
                  <input
                    type="date"
                    value={formVenta.fecha_venta}
                    onChange={(e) => setFormVenta({ ...formVenta, fecha_venta: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Observaciones</label>
                <textarea
                  value={formVenta.observaciones}
                  onChange={(e) => setFormVenta({ ...formVenta, observaciones: e.target.value })}
                  placeholder="Observaciones adicionales"
                  rows={2}
                />
              </div>

              {/* Sección de Items desde Stock */}
              <div className="form-section-divider" style={{ marginTop: '24px', marginBottom: '16px' }}>
                <h3>📦 Items de Venta (desde Stock)</h3>
                <p className="section-description">Busca y agrega artículos del stock a esta venta</p>
              </div>

              {/* Búsqueda de artículos */}
              <div className="form-group">
                <label>Buscar Artículo en Stock</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    value={busquedaArticulo}
                    onChange={(e) => setBusquedaArticulo(e.target.value)}
                    placeholder="Buscar por código o descripción (mín. 2 caracteres)..."
                    style={{ paddingRight: '40px' }}
                  />
                  {buscandoArticulos && (
                    <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }}>
                      🔍
                    </span>
                  )}
                </div>
                {articulosEncontrados.length > 0 && (
                  <div className="dropdown-list" style={{ position: 'relative', marginTop: '8px', maxHeight: '200px' }}>
                    {articulosEncontrados.map((articulo) => (
                      <div
                        key={articulo.id}
                        className="dropdown-item"
                        onClick={() => agregarArticuloAVenta(articulo)}
                        style={{ cursor: 'pointer' }}
                      >
                        <div>
                          <strong>{articulo.descripcion}</strong>
                          {articulo.codigo && <div className="dropdown-subtext">Código: {articulo.codigo}</div>}
                          <div className="dropdown-subtext">
                            Precio: ${articulo.precio?.toLocaleString() || '0'} | 
                            Stock: {articulo.stock !== null ? articulo.stock : 'N/A'} {articulo.unidad || 'unidades'}
                            {articulo.stock !== null && articulo.stock <= 0 && (
                              <span style={{ color: '#ef4444', marginLeft: '8px' }}>⚠️ Agotado</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Lista de items agregados */}
              {itemsVenta.length > 0 && (
                <div className="items-venta-section" style={{ marginTop: '16px' }}>
                  <h4 style={{ marginBottom: '12px', color: 'var(--text-primary)' }}>Items Agregados:</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {itemsVenta.map((item, index) => (
                      <div key={index} className="item-venta-card" style={{ 
                        padding: '12px', 
                        background: 'rgba(255, 255, 255, 0.03)', 
                        borderRadius: '8px',
                        border: '1px solid var(--surface-border)'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                          <div style={{ flex: 1 }}>
                            <strong style={{ color: 'var(--text-primary)' }}>{item.descripcion}</strong>
                            {item.codigo_articulo && (
                              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                Código: {item.codigo_articulo}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => eliminarItemVenta(index)}
                            style={{
                              background: 'rgba(239, 68, 68, 0.2)',
                              border: '1px solid rgba(239, 68, 68, 0.4)',
                              color: '#ef4444',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '0.75rem'
                            }}
                          >
                            ✕
                          </button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px' }}>
                          <div>
                            <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Cantidad</label>
                            <input
                              type="number"
                              min="0.001"
                              step="0.001"
                              value={item.cantidad}
                              onChange={(e) => actualizarItemVenta(index, 'cantidad', parseFloat(e.target.value) || 0)}
                              style={{ width: '100%', padding: '6px', fontSize: '0.9rem' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Precio Unit.</label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.precio_unitario}
                              onChange={(e) => actualizarItemVenta(index, 'precio_unitario', parseFloat(e.target.value) || 0)}
                              style={{ width: '100%', padding: '6px', fontSize: '0.9rem' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Descuento</label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.descuento}
                              onChange={(e) => actualizarItemVenta(index, 'descuento', parseFloat(e.target.value) || 0)}
                              style={{ width: '100%', padding: '6px', fontSize: '0.9rem' }}
                            />
                          </div>
                        </div>
                        <div style={{ marginTop: '8px', fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                          Subtotal: ${((item.precio_unitario * item.cantidad) - item.descuento).toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      Total: ${formVenta.valor_total}
                    </strong>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setMostrarModalConvertir(false)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={handleGuardarVenta}>
                Crear Venta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Editar Venta */}
      {mostrarModalEditarVenta && ventaEditando && (
        <div className="modal-overlay" onClick={() => setMostrarModalEditarVenta(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '800px' }}>
            <div className="modal-header">
              <h2>Editar Venta - {ventaEditando.cliente_nombre}</h2>
              <button className="modal-close" onClick={() => setMostrarModalEditarVenta(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="card-info" style={{ marginBottom: '24px', padding: '16px', background: 'rgba(255, 255, 255, 0.02)' }}>
                <div className="info-item">
                  <strong>Número de Venta:</strong> {ventaEditando.numero_venta}
                </div>
                <div className="info-item">
                  <strong>OP:</strong> {ventaEditando.numero_op}
                </div>
                <div className="info-item">
                  <strong>Valor Total:</strong> ${ventaEditando.valor_total.toLocaleString()}
                </div>
                <div className="info-item">
                  <strong>Estado de Pago:</strong> {ventaEditando.estado_pago}
                </div>
                {ventaEditando.comprobante_pago_url && (
                  <div className="info-item">
                    <strong>Comprobante de pago:</strong>{' '}
                    <a
                      href={ventaEditando.comprobante_pago_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Abrir archivo
                    </a>
                  </div>
                )}
              </div>

              {/* Búsqueda de artículos */}
              <div className="form-section-divider" style={{ marginTop: '24px', marginBottom: '16px' }}>
                <h3>📦 Agregar Items desde Stock</h3>
              </div>

              <div className="form-group">
                <label>Buscar Artículo en Stock</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    value={busquedaArticuloEditar}
                    onChange={(e) => setBusquedaArticuloEditar(e.target.value)}
                    placeholder="Buscar por código o descripción (mín. 2 caracteres)..."
                    style={{ paddingRight: '40px' }}
                  />
                  {buscandoArticulosEditar && (
                    <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }}>
                      🔍
                    </span>
                  )}
                </div>
                {articulosEncontradosEditar.length > 0 && (
                  <div className="dropdown-list" style={{ position: 'relative', marginTop: '8px', maxHeight: '200px' }}>
                    {articulosEncontradosEditar.map((articulo) => (
                      <div
                        key={articulo.id}
                        className="dropdown-item"
                        onClick={() => agregarArticuloAVentaEditando(articulo)}
                        style={{ cursor: 'pointer' }}
                      >
                        <div>
                          <strong>{articulo.descripcion}</strong>
                          {articulo.codigo && <div className="dropdown-subtext">Código: {articulo.codigo}</div>}
                          <div className="dropdown-subtext">
                            Precio: ${articulo.precio?.toLocaleString() || '0'} | 
                            Stock: {articulo.stock !== null ? articulo.stock : 'N/A'} {articulo.unidad || 'unidades'}
                            {articulo.stock !== null && articulo.stock <= 0 && (
                              <span style={{ color: '#ef4444', marginLeft: '8px' }}>⚠️ Agotado</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Lista de items actuales */}
              <div className="items-venta-section" style={{ marginTop: '24px' }}>
                <h4 style={{ marginBottom: '12px', color: 'var(--text-primary)' }}>Items de la Venta:</h4>
                {itemsVentaEditando.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>No hay items agregados</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {itemsVentaEditando.map((item) => (
                      <div key={item.id} className="item-venta-card" style={{ 
                        padding: '12px', 
                        background: 'rgba(255, 255, 255, 0.03)', 
                        borderRadius: '8px',
                        border: '1px solid var(--surface-border)'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                          <div style={{ flex: 1 }}>
                            <strong style={{ color: 'var(--text-primary)' }}>{item.descripcion}</strong>
                            {item.codigo_articulo && (
                              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                Código: {item.codigo_articulo}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => eliminarItemVentaEditando(item.id)}
                            style={{
                              background: 'rgba(239, 68, 68, 0.2)',
                              border: '1px solid rgba(239, 68, 68, 0.4)',
                              color: '#ef4444',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '0.75rem'
                            }}
                          >
                            ✕ Eliminar
                          </button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px', fontSize: '0.9rem' }}>
                          <div>
                            <span style={{ color: 'var(--text-secondary)' }}>Cantidad: </span>
                            <strong>{item.cantidad}</strong>
                          </div>
                          <div>
                            <span style={{ color: 'var(--text-secondary)' }}>Precio Unit.: </span>
                            <strong>${item.precio_unitario.toLocaleString()}</strong>
                          </div>
                          <div>
                            <span style={{ color: 'var(--text-secondary)' }}>Total: </span>
                            <strong style={{ color: 'var(--brand)' }}>${item.precio_total.toLocaleString()}</strong>
                          </div>
                        </div>
                        {item.descuento && item.descuento > 0 && (
                          <div style={{ marginTop: '4px', fontSize: '0.85rem', color: '#10b981' }}>
                            Descuento: ${item.descuento.toLocaleString()}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setMostrarModalEditarVenta(false)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Buscador de Clientes */}
      {mostrarBuscadorClientes && (
        <BuscadorClientesModal
          onClose={() => setMostrarBuscadorClientes(false)}
        />
      )}

      {/* Modal Crear Presupuesto */}
      {devolucionVenta && usuario?.id ? (
        <VentaDevolucionModal
          venta={devolucionVenta}
          actorId={usuario.id}
          actorNombre={nombreOperador}
          esAdmin={isAdmin}
          onClose={() => setDevolucionVenta(null)}
          onDone={(mensaje) => {
            alert(mensaje)
            void refrescarVentaTrasCambio(devolucionVenta.id)
            void loadData()
          }}
        />
      ) : null}

      {cobroCajaModal && (
        <CajaCobroVentaModal
          venta={cobroCajaModal.venta}
          estadoDestino={cobroCajaModal.estadoDestino}
          onClose={() => setCobroCajaModal(null)}
          onConfirm={confirmarCobroCaja}
          isAdmin={isAdmin}
          cajaPropia={
            cajaSlugPropia
              ? { slug: cajaSlugPropia, nombre: cajaNombrePropia || cajaSlugPropia }
              : usuario?.id
                ? {
                    slug: `u-${usuario.id}`,
                    nombre: `Caja ${nombreVisible || usuario.nombre}`
                  }
                : null
          }
        />
      )}

      {mpVentaModal && (
        <div className="mp-checkout-modal-backdrop" onClick={() => setMpVentaModal(null)}>
          <div className="mp-checkout-modal" onClick={(e) => e.stopPropagation()}>
            <MercadoPagoCheckoutPanel
              tipo="venta"
              payload={{ venta_id: mpVentaModal.id }}
              amountHint={mpVentaModal.valor_total}
              title={`Cobrar venta ${mpVentaModal.numero_venta}`}
              note="El cliente escanea el QR y paga. Al confirmarse, la venta queda Pagada y el movimiento llega a caja con el número de pago MP."
              onPaid={async ({ mpPaymentId }) => {
                setMpVentaModal(null)
                await loadData()
                if (mpPaymentId) {
                  alert(`Pago confirmado. MP: ${mpPaymentId}`)
                }
              }}
            />
            <button type="button" className="mp-checkout-modal-close" onClick={() => setMpVentaModal(null)}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      {remitoVentaId !== null &&
        (() => {
          const ventaRemito = ventas.find((v) => v.id === remitoVentaId)
          return ventaRemito ? (
            <RemitoNuevoModal venta={ventaRemito} onClose={() => setRemitoVentaId(null)} />
          ) : null
        })()}

      {mostrarModalPresupuesto && usuario && (
        <CrearPresupuestoModal
          key={oportunidadParaPresupuesto ? `opp-${oportunidadParaPresupuesto.id}` : 'presupuesto-nuevo'}
          onClose={() => {
            setMostrarModalPresupuesto(false)
            setOportunidadParaPresupuesto(null)
            setCopiaPresupuesto(null)
          }}
          onSuccess={() => {
            setMostrarModalPresupuesto(false)
            setOportunidadParaPresupuesto(null)
            setCopiaPresupuesto(null)
            loadData()
          }}
          usuarioId={usuario.id}
          usuarioNombre={nombreOperador}
          prefillDesdeOportunidad={oportunidadParaPresupuesto}
          prefillDesdeCopia={copiaPresupuesto}
        />
      )}

      {emisionAfip ? (
        <EmisionFacturaOverlay
          cliente={emisionAfip.cliente}
          total={emisionAfip.total}
          letra={emisionAfip.letra}
          etapa={emisionAfip.etapa}
          resultado={emisionAfip.resultado}
          onClose={() => setEmisionAfip(null)}
        />
      ) : null}

      {ventaAOp ? (
        <div className="modal-overlay">
          <div
            className="venta-a-op-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Pasar a OP la venta ${ventaAOp.numero_venta}`}
          >
            <button
              type="button"
              className="venta-a-op-modal__cerrar"
              onClick={() => setVentaAOp(null)}
              aria-label="Cerrar"
            >
              ×
            </button>
            <VentaOpSimplificada
              key={ventaAOp.id}
              venta={ventaAOp}
              creadorNombre={nombreOperador}
              observaciones={ventaAOp.observaciones ?? undefined}
              sectorPorDefecto="Ingreso y Peritaje"
              onCreated={(numeroOp, ordenId) => {
                setVentaAOp(null)
                void loadData()
                navigate(`/op/${encodeURIComponent(numeroOp?.trim() || String(ordenId))}`)
              }}
            />
          </div>
        </div>
      ) : null}

      {showVentaRapida && usuario && (
        <VentaRapidaModal
          uiVariant="mostrador"
          onClose={() => {
            setShowVentaRapida(false)
            setPresupuestoParaVenta(null)
            setCopiaVenta(null)
          }}
          onSuccess={() => {
            setShowVentaRapida(false)
            setPresupuestoParaVenta(null)
            setCopiaVenta(null)
            void loadData()
            setActiveTab('ventas')
          }}
          usuarioId={usuario.id}
          usuarioNombre={nombreOperador}
          prefillDesdePresupuesto={presupuestoParaVenta}
          prefillDesdeVenta={copiaVenta}
        />
      )}
    </div>
  )
}

export default CRMVentasPage

