import { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense, startTransition } from 'react'
import { flushSync } from 'react-dom'
import { Routes, Route, useNavigate, Navigate, useParams, useLocation } from 'react-router-dom'
import ControlAreas from '../components/ControlAreas'
import NavegacionStaff from '../components/NavegacionStaff'
import OperarioExternoGate from '../features/work-pool/OperarioExternoGate'
import OperarioExternoHomeRedirect from '../features/work-pool/OperarioExternoHomeRedirect'
import type { TaskStatus } from '../types/board'
const BoardPage = lazy(() => import('../pages/BoardPage'))
// Lazy load de páginas menos críticas para mejorar tiempo de carga inicial
const StatisticsPage = lazy(() => import('../pages/StatisticsPage'))
const ChatPage = lazy(() => import('../pages/ChatPage'))
const MensajeriaPage = lazy(() => import('../pages/MensajeriaPage'))
const MensajeriaProofVerifyPage = lazy(() => import('../pages/MensajeriaProofVerifyPage'))
const ClienteConsultaPage = lazy(() => import('../pages/ClienteConsultaPage'))
const UsuariosPage = lazy(() => import('../pages/UsuariosPage'))
const ImpresorasPage = lazy(() => import('../pages/ImpresorasPage'))
const TotemImpresionBackofficePage = lazy(() => import('../pages/TotemImpresionBackofficePage'))
const CalendarPage = lazy(() => import('../pages/CalendarPage'))
const OpViewPage = lazy(() => import('../pages/OpViewPage'))
const HerramientaPage = lazy(() => import('../pages/HerramientaPage'))
const MostradorDashboardPage = lazy(() => import('../pages/MostradorDashboardPage'))
const DisenoDashboardPage = lazy(() => import('../pages/DisenoDashboardPage'))
const PlotcenterAiStudioPage = lazy(() => import('../pages/PlotcenterAiStudioPage'))
const ManualUsuarioPage = lazy(() => import('../pages/ManualUsuarioPage'))
const GaleriaTrabajosPage = lazy(() => import('../pages/GaleriaTrabajosPage'))
const BriefsPendientesPage = lazy(() => import('../pages/BriefsPendientesPage'))
const OrdenesListasPage = lazy(() => import('../pages/OrdenesListasPage'))
const BuscarClientePage = lazy(() => import('../pages/BuscarClientePage'))
const ClientesDashboardPage = lazy(() => import('../pages/ClientesDashboardPage'))
const AgregarClientePage = lazy(() => import('../pages/AgregarClientePage'))
const SolicitudesAltaClientePage = lazy(() => import('../pages/SolicitudesAltaClientePage'))
const RecibirArchivosQrPage = lazy(() => import('../pages/RecibirArchivosQrPage'))
const EntregaPage = lazy(() => import('../pages/EntregaPage'))
const MostradorCalendarioPage = lazy(() => import('../pages/MostradorCalendarioPage'))
const ReportesMostradorPage = lazy(() => import('../pages/ReportesMostradorPage'))
const ClientesFrecuentesPage = lazy(() => import('../pages/ClientesFrecuentesPage'))
const CuentaCorrientePage = lazy(() => import('../pages/CuentaCorrientePage'))
const CuentaCorrientePerfilPage = lazy(() => import('../pages/CuentaCorrientePerfilPage'))
const ClientePerfilPage = lazy(() => import('../pages/ClientePerfilPage'))
const AtencionPublicoDashboardPage = lazy(() => import('../pages/AtencionPublicoDashboardPage'))
const ComprasDashboardPage = lazy(() => import('../pages/ComprasDashboardPage'))
const ComprasEstadisticasPage = lazy(() => import('../pages/ComprasEstadisticasPage'))
const DeudasProveedoresPage = lazy(() => import('../pages/DeudasProveedoresPage'))
const PagosProveedoresPage = lazy(() => import('../pages/PagosProveedoresPage'))
const MovimientosProveedoresPage = lazy(() => import('../pages/MovimientosProveedoresPage'))
const DeudaCcProveedoresPage = lazy(() => import('../pages/DeudaCcProveedoresPage'))
const PedidoCompraDetallePage = lazy(() => import('../pages/PedidoCompraDetallePage'))
const ReportesStockPage = lazy(() => import('../pages/ReportesStockPage'))
const GestionStockPage = lazy(() => import('../pages/GestionStockPage'))
const ProveedoresPage = lazy(() => import('../pages/ProveedoresPage'))
const PresupuestosPage = lazy(() => import('../pages/PresupuestosPage'))
const ReportesComprasPage = lazy(() => import('../pages/ReportesComprasPage'))
const CrearPedidoCompraPage = lazy(() => import('../pages/CrearPedidoCompraPage'))
const MisPedidosPage = lazy(() => import('../pages/MisPedidosPage'))
const ConciliacionBancariaPage = lazy(() => import('../pages/ConciliacionBancariaPage'))
const ConciliacionMercadoPagoPage = lazy(() => import('../pages/ConciliacionMercadoPagoPage'))
const RecursosHumanosDashboardPage = lazy(() => import('../pages/RecursosHumanosDashboardPage'))
const ClientesWebDashboardPage = lazy(() => import('../pages/ClientesWebDashboardPage'))
const PortalClientesBandejaPage = lazy(() => import('../pages/PortalClientesBandejaPage'))
const PortalClientesLayout = lazy(() => import('../components/portal-clientes/PortalClientesLayout'))
const ClientesWebGestionPage = lazy(() => import('../pages/ClientesWebGestionPage'))
const PedidosClientesPage = lazy(() => import('../pages/PedidosClientesPage'))
const ArticulosEmpresaPage = lazy(() => import('../pages/ArticulosEmpresaPage'))
const CategoriasArticulosPage = lazy(() => import('../pages/CategoriasArticulosPage'))
const RecursosHumanosUsuariosPage = lazy(() => import('../pages/RecursosHumanosUsuariosPage'))
const RecursosHumanosReportesPage = lazy(() => import('../pages/RecursosHumanosReportesPage'))
const RecursosHumanosHorariosPage = lazy(() => import('../pages/RecursosHumanosHorariosPage'))
const RecursosHumanosEvaluacionesPage = lazy(() => import('../pages/RecursosHumanosEvaluacionesPage'))
const RecursosHumanosEstadisticasPage = lazy(() => import('../pages/RecursosHumanosEstadisticasPage'))
const RecursosHumanosPermisosPage = lazy(() => import('../pages/RecursosHumanosPermisosPage'))
const RecursosHumanosHorasExtraPage = lazy(() => import('../pages/RecursosHumanosHorasExtraPage'))
const MisHorasExtraPage = lazy(() => import('../pages/MisHorasExtraPage'))
const CajaDashboardPage = lazy(() => import('../pages/CajaDashboardPage'))
const RecursosHumanosNotificacionesPage = lazy(() => import('../pages/RecursosHumanosNotificacionesPage'))
const RecursosHumanosFormacionPage = lazy(() => import('../pages/RecursosHumanosFormacionPage'))
const RecursosHumanosMenuDiarioPage = lazy(() => import('../pages/RecursosHumanosMenuDiarioPage'))
const RecursosHumanosIncidenciasPage = lazy(() => import('../pages/RecursosHumanosIncidenciasPage'))
const RecursosHumanosNovedadesPage = lazy(() => import('../pages/RecursosHumanosNovedadesPage'))
const RecursosHumanosPostulacionesPage = lazy(() => import('../pages/RecursosHumanosPostulacionesPage'))
const RecursosHumanosDesvinculacionesPage = lazy(
  () => import('../pages/RecursosHumanosDesvinculacionesPage')
)
const RecursosHumanosLiquidacionPage = lazy(() => import('../pages/RecursosHumanosLiquidacionPage'))
const RecursosHumanosSimuladorPage = lazy(() => import('../pages/RecursosHumanosSimuladorPage'))
const RecursosHumanosLibroSueldosPage = lazy(() => import('../pages/RecursosHumanosLibroSueldosPage'))
const RecursosHumanosVacacionesPage = lazy(() => import('../pages/RecursosHumanosVacacionesPage'))
const RecursosHumanosOnboardingPage = lazy(() => import('../pages/RecursosHumanosOnboardingPage'))
const RecursosHumanosOrganigramaPage = lazy(() => import('../pages/RecursosHumanosOrganigramaPage'))
const RecursosHumanosMedicinaPage = lazy(() => import('../pages/RecursosHumanosMedicinaPage'))
const RecursosHumanosRecibosPage = lazy(() => import('../pages/RecursosHumanosRecibosPage'))
const RecursosHumanosClimaPage = lazy(() => import('../pages/RecursosHumanosClimaPage'))
const MisRecibosPage = lazy(() => import('../pages/MisRecibosPage'))
const AvisarAusenciaPage = lazy(() => import('../pages/AvisarAusenciaPage'))
const EncuestaClimaPage = lazy(() => import('../pages/EncuestaClimaPage'))
const MisPruebasPage = lazy(() => import('../pages/MisPruebasPage'))
const CapacitacionesPage = lazy(() => import('../pages/CapacitacionesPage'))
const MenuDiarioPage = lazy(() => import('../pages/MenuDiarioPage'))
const MenuOnlyPage = lazy(() => import('../pages/MenuOnlyPage'))
const AdminHomePage = lazy(() => import('../pages/AdminHomePage'))
const AdminActividadUsuariosPage = lazy(() => import('../pages/AdminActividadUsuariosPage'))
const ActividadesOperariosPage = lazy(() => import('../pages/ActividadesOperariosPage'))
const CRMVentasPage = lazy(() => import('../pages/CRMVentasPage'))
const ReportesVentasPage = lazy(() => import('../pages/ReportesVentasPage'))
const VehiculosPage = lazy(() => import('../features/concesionaria/paginas/VehiculosPage'))
const OperacionesPage = lazy(() => import('../features/concesionaria/paginas/OperacionesPage'))
const ConsultasPage = lazy(() => import('../features/concesionaria/paginas/ConsultasPage'))
const TasacionesPage = lazy(() => import('../features/concesionaria/paginas/TasacionesPage'))
const GestoriaPage = lazy(() => import('../features/concesionaria/paginas/GestoriaPage'))
const AgendaPage = lazy(() => import('../features/concesionaria/paginas/AgendaPage'))
const FinanciacionPage = lazy(() => import('../features/concesionaria/paginas/FinanciacionPage'))
const TallerPage = lazy(() => import('../features/concesionaria/paginas/TallerPage'))
const LocalPage = lazy(() => import('../features/local/LocalPage'))
const FlotaPage = lazy(() => import('../pages/FlotaPage'))
const FlotaAdminDashboard = lazy(() => import('../pages/FlotaAdminDashboard'))
const ERPDashboardPage = lazy(() => import('../pages/ERPDashboardPage'))
const FacturasPage = lazy(() => import('../pages/FacturasPage'))
const FacturaDetallePage = lazy(() => import('../pages/FacturaDetallePage'))
const CrearFacturaPage = lazy(() => import('../pages/CrearFacturaPage'))
const OfflineDiagnosticoPage = lazy(() => import('../pages/OfflineDiagnosticoPage'))
const CrearNotaPage = lazy(() => import('../pages/CrearNotaPage.tsx'))
const AsientosContablesPage = lazy(() => import('../pages/AsientosContablesPage'))
const ConfiguracionAFIPPage = lazy(() => import('../pages/ConfiguracionAFIPPage'))
const ErpTesoreriaPage = lazy(() => import('../pages/ErpTesoreriaPage.tsx'))
const ErpCuentasBancariasPage = lazy(() => import('../pages/ErpCuentasBancariasPage'))
const ErpContabilidadPage = lazy(() => import('../pages/ErpContabilidadPage.tsx'))
const ErpContabilidadReportesPage = lazy(() => import('../pages/ErpContabilidadReportesPage.tsx'))
const ErpImpuestosPage = lazy(() => import('../pages/ErpImpuestosPage.tsx'))
const ErpRetencionesPage = lazy(() => import('../pages/ErpRetencionesPage.tsx'))
const ErpLiquidacionIvaPage = lazy(() => import('../pages/ErpLiquidacionIvaPage.tsx'))
const ErpPeriodosContablesPage = lazy(() => import('../pages/ErpPeriodosContablesPage.tsx'))
const ErpChequesPage = lazy(() => import('../pages/ErpChequesPage.tsx'))
const ErpCobradoresPage = lazy(() => import('../pages/ErpCobradoresPage.tsx'))
const ErpCuentasConsolidadasPage = lazy(() => import('../pages/ErpCuentasConsolidadasPage.tsx'))
const ErpAsientosHerramientasPage = lazy(() => import('../pages/ErpAsientosHerramientasPage.tsx'))
const ErpCuentasPorCobrarPage = lazy(() => import('../pages/ErpCuentasPorCobrarPage.tsx'))
const ErpComisionesPage = lazy(() => import('../pages/ErpComisionesPage.tsx'))
const RemitosPage = lazy(() => import('../pages/RemitosPage.tsx'))
const ErpCuentasPorPagarPage = lazy(() => import('../pages/ErpCuentasPorPagarPage.tsx'))
const ErpPlanCuentasPage = lazy(() => import('../pages/ErpPlanCuentasPage.tsx'))
const ErpCostosPage = lazy(() => import('../pages/ErpCostosPage.tsx'))
const ErpReportesPage = lazy(() => import('../pages/ErpReportesPage.tsx'))
const ErpBalanceEconomicoPage = lazy(() => import('../pages/ErpBalanceEconomicoPage.tsx'))
const ErpComprasPage = lazy(() => import('../pages/ErpComprasPage'))
const ErpStockPage = lazy(() => import('../pages/ErpStockPage'))
const ErpCrmPage = lazy(() => import('../pages/ErpCrmPage'))
const ErpAdminPage = lazy(() => import('../pages/ErpAdminPage'))
const ErpConfiguracionesPage = lazy(() => import('../pages/ErpConfiguracionesPage'))
const ErpConfigCondicionesVentaPage = lazy(() => import('../pages/ErpConfigCondicionesVentaPage'))
const ErpGastosPage = lazy(() => import('../pages/ErpGastosPage'))
const ErpGastosFijosPage = lazy(() => import('../pages/ErpGastosFijosPage'))
const ErpCompromisosPage = lazy(() => import('../pages/ErpCompromisosPage'))
const AgentesPage = lazy(() => import('../pages/AgentesPage'))
const ErpUsoIaPage = lazy(() => import('../pages/ErpUsoIaPage'))
const AgenteContextualButton = lazy(() => import('../components/agentes/AgenteContextualButton'))

/** RubiaAI (agentes IA) se abre como modal con #agentes sobre cualquier pantalla. */
function AgentesModalHost() {
  const { hash } = useLocation()
  return hash.startsWith('#agentes') ? <AgentesPage /> : null
}

/** Compatibilidad: /agentes?agente=erp abre el modal sobre el inicio. */
function AgentesRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/#agentes${search}`} replace />
}
const ErpFlujoCajaPage = lazy(() => import('../pages/ErpFlujoCajaPage'))
const ErpCobranzaPage = lazy(() => import('../pages/ErpCobranzaPage'))
const ErpRentabilidadPage = lazy(() => import('../pages/ErpRentabilidadPage'))
const ErpTableroDuenoPage = lazy(() => import('../pages/ErpTableroDuenoPage'))
const ErpPresupuestoPage = lazy(() => import('../pages/ErpPresupuestoPage'))
const ErpCierreMensualPage = lazy(() => import('../pages/ErpCierreMensualPage'))
const ErpAnomaliasPage = lazy(() => import('../pages/ErpAnomaliasPage'))
const TallerGraficoInventarioPage = lazy(() => import('../pages/TallerGraficoInventarioPage'))
const MetalurgicaInventarioPage = lazy(() => import('../pages/MetalurgicaInventarioPage'))
const SectorInventarioPage = lazy(() => import('../pages/SectorInventarioPage'))
const TallerGraficoDashboardPage = lazy(() => import('../pages/TallerGraficoDashboardPage'))
const TallerImprentaPanolDashboardPage = lazy(() => import('../pages/TallerImprentaPanolDashboardPage'))
const SectorEtapaKanbanPage = lazy(() => import('../pages/SectorEtapaKanbanPage'))
const InstalacionesMetalurgicaCampoPage = lazy(() => import('../pages/InstalacionesMetalurgicaCampoPage'))
const PlotDesignPage = lazy(() => import('../pages/PlotDesignPage'))
const BolsaPlotPage = lazy(() => import('../pages/BolsaPlotPage'))
const WorkPoolLegacyRedirect = lazy(() => import('../pages/WorkPoolLegacyRedirect'))
const PresupuestosClientesAdminPage = lazy(() => import('../pages/PresupuestosClientesAdminPage'))
const PresupuestoClienteDetalleAdminPage = lazy(() => import('../pages/PresupuestoClienteDetalleAdminPage'))
const PedidoClienteDetalleAdminPage = lazy(() => import('../pages/PedidoClienteDetalleAdminPage'))
const ConvertirPedidoAOpPage = lazy(() => import('../pages/ConvertirPedidoAOpPage'))
const LibroActasSectorPage = lazy(() => import('../pages/LibroActasSectorPage'))
const LibroActasPage = lazy(() => import('../pages/LibroActasPage'))
const ProtocolosBasesPage = lazy(() => import('../pages/ProtocolosBasesPage'))
const AsesorPresupuestosPage = lazy(() => import('../pages/AsesorPresupuestosPage'))
const TallerGraficoPedidoEntregaOverlay = lazy(() => import('../components/TallerGraficoPedidoEntregaOverlay'))
const TallerImprentaPedidoEntregaOverlay = lazy(() => import('../components/TallerImprentaPedidoEntregaOverlay'))
import { useAuth } from '../hooks/useAuth'
import { useAvisosCompromisos } from '../features/compromisos/avisosNavegador'
import { ventasNuevaVenta } from '../utils/ventasRoutes'
import { usePlatformActivityTracker } from '../hooks/usePlatformActivityTracker'
import { nombreVisibleDesdeRecord } from '../utils/usuarioDisplayName'
import { clearPlotlabAuthStorage } from '../utils/plotlabSession'
import type { ActivityEvent, Task, TeamMember } from '../types/board'
import type {
  HistorialMovimiento,
  MaterialRecord,
  OrdenTrabajo,
  SectorRecord,
  UsuarioRecord
} from '../types/api'
import { getApiService } from '../services/apiLoader'
import { formatSupabaseStatementTimeoutError } from '../utils/supabaseErrors'
import { historialToActivity } from '../utils/dataMappers'
import { registerUsuariosLegajoDisplay } from '../utils/legajoDisplayRegistry'
import { subscribeOrdenesBroadcast } from '../utils/ordenesBroadcast'
import { routeNeedsBoardSync } from '../utils/boardRouteSync'
import {
  readOrdenesTableroCacheAsync,
  writeOrdenesTableroCacheAsync
} from '../utils/ordenesTableroCache'
import { ordenesTableroFingerprint, syncTasksFromOrdenesFetch, applyOrdenRealtimeBatch } from '../utils/syncTasksFromOrdenes'
import {
  isMarcarEntregaPayload,
  isTableroMoverPayload,
  isVentaRapidaPayload,
  registerSyncHandler
} from '../utils/syncQueue'
import PlotLabConnectivityBanner from '../components/PlotLabConnectivityBanner'
import { PendingTableroSyncProvider } from '../contexts/PendingTableroSyncContext'
import { isPlotLabOfflinePartialEnabled } from '../utils/plotLabOffline'
import { pushOfflineConflict } from '../utils/plotLabOfflineConflicts'
import { clearPlotLabOfflineForCurrentUser } from '../utils/plotLabOfflineClear'
import { patchOfflineCacheMeta } from '../utils/plotLabOfflineMeta'
import { supabase } from '../services/supabaseClient'

const DEFAULT_SECTORES: SectorRecord[] = [
  { id: 1, nombre: 'Ingreso y Peritaje', color: '#FF7F50' },
  { id: 2, nombre: 'Chapa y Pintura', color: '#8F7EF3' },
  { id: 3, nombre: 'Estética y Lavado', color: '#4FD1C5' },
  { id: 4, nombre: 'Gestoría', color: '#F6AD55' },
  { id: 5, nombre: 'Fotos y Publicación', color: '#63B3ED' },
  { id: 6, nombre: 'Mostrador', color: '#E53E3E' },
  { id: 7, nombre: 'Caja', color: '#48BB78' }
]

const normNumeroOp = (n: unknown) => String(n ?? '').trim().toLowerCase()

const mapUsuariosToTeamMembers = (usuarios: UsuarioRecord[]): TeamMember[] =>
  usuarios.map((usuario) => {
    const display = nombreVisibleDesdeRecord(usuario)
    return {
      id: usuario.id.toString(),
      name: display,
      role: usuario.rol,
      avatar: display
        .split(' ')
        .map((part) => part.charAt(0))
        .join('')
        .slice(0, 2)
        .toUpperCase(),
      productivity: 0
    }
  })

export default function StaffAppHost() {
  const navigate = useNavigate()
  const location = useLocation()
  const boardSyncActive = routeNeedsBoardSync(location.pathname)
  const boardSyncActiveRef = useRef(boardSyncActive)
  boardSyncActiveRef.current = boardSyncActive
  const [tasks, setTasks] = useState<Task[]>([])
  const [activity, setActivity] = useState<ActivityEvent[]>([])
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [sectores, setSectores] = useState<SectorRecord[]>(DEFAULT_SECTORES)
  const [materiales, setMateriales] = useState<MaterialRecord[]>([])
  const { setUsuario, usuario, canAccessMostradorViews } = useAuth()
  usePlatformActivityTracker(usuario?.id)
  useAvisosCompromisos(usuario?.id, navigate)
  const [dataLoading, setDataLoading] = useState(false)
  const [dataError, setDataError] = useState<string | null>(null)
  const isBoardDraggingRef = useRef(false)
  const needsSyncAfterDragRef = useRef(false)
  /** Durante creación OP multi-sector: ignorar realtime de esa OP para evitar parpadeo/rebote antes del refetch. */
  const multiSectorSettleRef = useRef<{ numeroOpNorm: string } | null>(null)
  /** Encola refrescos silenciosos del tablero para no disparar varios getOrdenes a la vez. */
  const silentReloadBusyRef = useRef(false)
  const silentReloadAgainRef = useRef(false)
  const ordenBroadcastRefreshTimerRef = useRef<number | null>(null)
  const lastOrdenesFingerprintRef = useRef<string | null>(null)
  /** Entrega procesada fuera del tablero: al volver, forzar refetch. */
  const pendingEntregaReloadRef = useRef(false)
  const pageVisibleRef = useRef(typeof document !== 'undefined' ? !document.hidden : true)

  // Flush offline: reaplicar jobs encolados al volver la red.
  useEffect(() => {
    registerSyncHandler('tablero_mover', async (job) => {
      if (!isTableroMoverPayload(job.payload)) throw new Error('Payload tablero_mover inválido')
      const { ordenId, nuevoEstado, usuarioId, estadoOrigen } = job.payload
      const api = await getApiService()

      // Conflicto: otro cambió el estado mientras estábamos offline.
      try {
        const cur = await api.getOrden(ordenId)
        const estadoActual =
          cur.success && cur.data ? String(cur.data.estado || '') : ''
        if (estadoActual && estadoActual === nuevoEstado) {
          return
        }
        if (estadoOrigen && estadoActual && estadoActual !== estadoOrigen) {
          pushOfflineConflict({
            kind: 'tablero_mover',
            ordenId,
            estadoOrigen,
            estadoActual,
            nuevoEstado,
            applied: true
          })
          patchOfflineCacheMeta({ lastConflictAt: Date.now() })
          window.dispatchEvent(
            new CustomEvent('plotlab-sync-conflict', {
              detail: {
                kind: 'tablero_mover',
                ordenId,
                estadoOrigen,
                estadoActual,
                nuevoEstado
              }
            })
          )
        }
      } catch {
        /* seguir con move */
      }

      const resp = await api.moveOrden(ordenId, nuevoEstado, usuarioId)
      if (!resp.success) throw new Error(resp.error || 'No se pudo sincronizar el movimiento')
    })

    registerSyncHandler('venta_rapida', async (job) => {
      if (!isVentaRapidaPayload(job.payload)) throw new Error('Payload venta_rapida inválido')
      const p = job.payload
      const api = await getApiService()
      const resp = await api.crearVentaConItems({
        venta: p.venta as Parameters<typeof api.crearVentaConItems>[0]['venta'],
        items: p.items
      })
      if (!resp.success || !resp.data) throw new Error(resp.error || 'No se pudo sincronizar la venta')

      for (const row of p.stockEmpresa || []) {
        const stockRes = await api.descontarStockComercialArticulo({
          idArticuloEmpresa: row.idArticuloEmpresa,
          cantidadVendida: row.cantidadVendida,
          canal: 'mostrador',
          idVenta: resp.data.id,
          numeroReferencia: resp.data.numero_venta,
          permitirStockNegativo: true
        })
        if (!stockRes.success) {
          console.warn('Sync venta: stock empresa', stockRes.error)
        }
      }

      if (p.presupuestoId) {
        const vinculo = await api.vincularPresupuestoVentaAVenta(p.presupuestoId, resp.data.id, {
          id: p.actorId,
          nombre: p.actorNombre
        })
        if (!vinculo.success) {
          console.warn('Sync venta: presupuesto', vinculo.error)
        }
      }

      window.dispatchEvent(
        new CustomEvent('venta-creada', {
          detail: { ventaId: resp.data.id, numeroVenta: resp.data.numero_venta, fromSyncQueue: true }
        })
      )
    })

    registerSyncHandler('marcar_entrega', async (job) => {
      if (!isMarcarEntregaPayload(job.payload)) throw new Error('Payload marcar_entrega inválido')
      const p = job.payload
      const api = await getApiService()
      const resp = await api.procesarEntrega(p.ordenId, {
        firmaDataUrl: p.firmaDataUrl,
        entregadoA: p.entregadoA,
        dniRetira: p.dniRetira,
        observaciones: p.observaciones,
        usuarioId: p.usuarioId,
        usuarioNombre: p.usuarioNombre
      })
      if (!resp.success) throw new Error(resp.error || 'No se pudo sincronizar la entrega')
      window.dispatchEvent(
        new CustomEvent('plotrello-orden-entregada', { detail: { ordenId: p.ordenId, fromSyncQueue: true } })
      )
    })
  }, [])

  // Manual RubiaAI: no bloquear primer paint (idle o timeout corto).
  useEffect(() => {
    const run = () => {
      void import('../services/plotAIManualService')
        .then((m) => m.initializeManual())
        .catch((error) => {
          console.warn('Error precargando manual:', error)
        })
    }
    const ric = typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 4000 }) : null
    const tid = ric == null ? window.setTimeout(run, 1) : null
    return () => {
      if (ric != null && typeof cancelIdleCallback === 'function') cancelIdleCallback(ric as number)
      if (tid != null) window.clearTimeout(tid)
    }
  }, [])

  // Precarga idle de lista de precios + stock para lectura offline.
  useEffect(() => {
    let stop: (() => void) | undefined
    void import('../utils/plotLabOfflinePrecache').then((m) => {
      stop = m.schedulePlotLabOfflinePrecache()
    })
    return () => stop?.()
  }, [])

  // Atajo global: V abre Venta rápida, excepto mientras el usuario está escribiendo.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!usuario || !canAccessMostradorViews || event.defaultPrevented || event.repeat) return
      if (event.key.toLowerCase() !== 'v' || event.altKey || event.ctrlKey || event.metaKey) return

      const target = event.target as HTMLElement | null
      if (target) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return
      }
      if (document.querySelector('.venta-rapida-modal-overlay')) return

      event.preventDefault()
      navigate(ventasNuevaVenta())
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [usuario, canAccessMostradorViews, navigate])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    console.log('🔍 Variables de Entorno:')
    console.log('VITE_SUPABASE_URL:', import.meta.env.VITE_SUPABASE_URL ? '✅ Configurada' : '❌ NO CONFIGURADA')
    console.log('VITE_SUPABASE_ANON_KEY:', import.meta.env.VITE_SUPABASE_ANON_KEY ? '✅ Configurada' : '❌ NO CONFIGURADA')
    console.log('VITE_SUPABASE_SCHEMA:', import.meta.env.VITE_SUPABASE_SCHEMA || 'NO CONFIGURADA')
    console.log('VITE_API_BASE_URL:', import.meta.env.VITE_API_BASE_URL || 'NO CONFIGURADA')
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
      console.warn('⚠️ Supabase no está configurado. La app usará datos mock o fallback.')
    }
  }, [])


  const handleLogout = () => {
    void clearPlotLabOfflineForCurrentUser()
    clearPlotlabAuthStorage()
    flushSync(() => setUsuario(null))
    setTasks([])
    setActivity([])
    setTeamMembers([])
    setSectores(DEFAULT_SECTORES)
    setMateriales([])
    navigate('/login', { replace: true })
    void import('../services/staffAuthApi')
      .then((m) => m.staffLogout())
      .catch(() => {
        clearPlotlabAuthStorage()
      })
  }

  const loadRemoteData = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent === true
    if (!silent) {
      setDataLoading(true)
      setDataError(null)
      // Pintar tablero desde IDB YA (antes de la red) para que un F5 offline no deje todo vacío.
      if (isPlotLabOfflinePartialEnabled()) {
        try {
          const cachedEarly = await readOrdenesTableroCacheAsync()
          if (cachedEarly?.length) {
            const fp = ordenesTableroFingerprint(cachedEarly)
            lastOrdenesFingerprintRef.current = fp
            startTransition(() => {
              setTasks((prev) => (prev.length === 0 ? syncTasksFromOrdenesFetch(prev, cachedEarly) : prev))
            })
          }
        } catch {
          /* sin caché */
        }
      }
    }
    try {
      if (!supabase) {
        if (!silent) {
          setDataLoading(false)
          const cached = await readOrdenesTableroCacheAsync()
          if (cached?.length) {
            startTransition(() => {
              setTasks((prev) => syncTasksFromOrdenesFetch(prev, cached))
            })
            setDataError('Sin red · tablero desde caché local')
          } else {
            const errorMsg = 'Supabase no está configurado. Define las variables VITE_SUPABASE_* y vuelve a intentar.'
            setDataError(errorMsg)
            console.error('❌', errorMsg)
            setTasks([])
            setActivity([])
            setTeamMembers([])
            setSectores([])
            setMateriales([])
          }
        }
        return
      }

      // Verificar que Supabase esté realmente disponible
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
      
      if (!supabaseUrl || !supabaseKey) {
        if (!silent) {
          const errorMsg = 'Variables de entorno de Supabase no configuradas. Verifica VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'
          setDataError(errorMsg)
          setDataLoading(false)
          console.error('❌', errorMsg)
        }
        return
      }

      // Offline: no spamear red; quedarse con la caché ya hidratada.
      if (
        isPlotLabOfflinePartialEnabled() &&
        typeof navigator !== 'undefined' &&
        navigator.onLine === false
      ) {
        const cached = await readOrdenesTableroCacheAsync()
        if (cached?.length) {
          const fp = ordenesTableroFingerprint(cached)
          lastOrdenesFingerprintRef.current = fp
          startTransition(() => {
            setTasks((prev) => syncTasksFromOrdenesFetch(prev, cached))
          })
          setDataError('Sin red · tablero desde caché local (movimientos se encolan)')
        } else if (!silent) {
          setDataError('Sin conexión y sin tablero en caché. Abrí online una vez para guardarlo.')
        }
        if (!silent) setDataLoading(false)
        return
      }

      // Refresco ligero: solo órdenes (Kanban compartido / realtime ausente o RLS en eventos)
      if (silent) {
        if (!boardSyncActiveRef.current) return
        if (!pageVisibleRef.current) {
          silentReloadAgainRef.current = true
          return
        }
        if (silentReloadBusyRef.current) {
          silentReloadAgainRef.current = true
          return
        }
        silentReloadBusyRef.current = true
        try {
          const api = await getApiService()
          const ordenesResp = await api.getOrdenes({
            skipInFlightDedupe: true,
            attachLineasM2: false,
            soloActivasEnTablero: true
          })
          if (ordenesResp.success && ordenesResp.data) {
            const fp = ordenesTableroFingerprint(ordenesResp.data)
            if (fp !== lastOrdenesFingerprintRef.current) {
              lastOrdenesFingerprintRef.current = fp
              void writeOrdenesTableroCacheAsync(ordenesResp.data)
              startTransition(() => {
                setTasks((prev) => syncTasksFromOrdenesFetch(prev, ordenesResp.data!))
                setDataError(null)
              })
            }
          } else if (!ordenesResp.success) {
            if (import.meta.env.DEV) {
              console.warn('🔄 Actualización silenciosa: órdenes no disponibles', ordenesResp.error)
            }
          }
        } finally {
          silentReloadBusyRef.current = false
          if (silentReloadAgainRef.current) {
            silentReloadAgainRef.current = false
            void loadRemoteData({ silent: true })
          }
        }
        return
      }

      if (import.meta.env.DEV) {
        console.log('🔄 Intentando cargar datos de Supabase...')
      }

      const api = await getApiService()
      const [ordenesResp, usuariosResp, sectoresResp] = await Promise.all([
        api.getOrdenes({ attachLineasM2: false, soloActivasEnTablero: true }),
        api.getUsuarios(),
        api.getSectores()
      ])

      if (ordenesResp.success && ordenesResp.data) {
        const fp = ordenesTableroFingerprint(ordenesResp.data)
        if (fp !== lastOrdenesFingerprintRef.current) {
          lastOrdenesFingerprintRef.current = fp
          await writeOrdenesTableroCacheAsync(ordenesResp.data)
          startTransition(() => {
            setTasks((prev) => syncTasksFromOrdenesFetch(prev, ordenesResp.data!))
            setDataError(null)
          })
        } else {
          // Misma huella: igual reforzá el snapshot por si F5 llegó antes de grabar.
          void writeOrdenesTableroCacheAsync(ordenesResp.data)
          setDataError(null)
        }
        if (import.meta.env.DEV) {
          console.log('✅ Órdenes cargadas:', ordenesResp.data.length)
        }
      } else {
        const cached = await readOrdenesTableroCacheAsync()
        if (cached?.length) {
          const fp = ordenesTableroFingerprint(cached)
          lastOrdenesFingerprintRef.current = fp
          startTransition(() => {
            setTasks((prev) => syncTasksFromOrdenesFetch(prev, cached))
          })
          setDataError('Sin red · tablero desde caché local (movimientos se encolan)')
        } else {
          const errorMsg = formatSupabaseStatementTimeoutError(
            ordenesResp.error || 'No se pudieron cargar las órdenes (Supabase no respondió)'
          )
          setDataError(errorMsg)
          if (import.meta.env.DEV) {
            console.error('❌ Error cargando órdenes:', errorMsg)
          }
        }
      }

      if (!silent) {
        setDataLoading(false)
      }

      if (usuariosResp.success && usuariosResp.data) {
        registerUsuariosLegajoDisplay(usuariosResp.data)
        startTransition(() => setTeamMembers(mapUsuariosToTeamMembers(usuariosResp.data!)))
      } else {
        startTransition(() => setTeamMembers([]))
        setDataError((prev) =>
          prev ?? formatSupabaseStatementTimeoutError(usuariosResp.error ?? 'No se pudieron cargar los usuarios')
        )
      }

      if (sectoresResp.success && sectoresResp.data && sectoresResp.data.length > 0) {
        startTransition(() => setSectores(sectoresResp.data!))
      } else {
        startTransition(() => setSectores(DEFAULT_SECTORES))
        setDataError((prev) =>
          prev ?? formatSupabaseStatementTimeoutError(sectoresResp.error ?? 'No se pudieron cargar los sectores')
        )
      }

      // Historial y materiales: no bloquean el primer paint del tablero.
      const loadSecondary = () => {
        void (async () => {
          try {
            const [historialResp, materialesResp] = await Promise.all([
              api.getHistorialMovimientos({ limit: 50 }),
              api.getMateriales()
            ])
            if (historialResp.success && historialResp.data) {
              const act = historialResp.data.map((registro) => historialToActivity(registro))
              startTransition(() => setActivity(act))
            }
            if (materialesResp.success && materialesResp.data) {
              startTransition(() => setMateriales(materialesResp.data!))
            }
          } catch {
            /* secundario */
          }
        })()
      }
      const ric =
        typeof requestIdleCallback === 'function'
          ? requestIdleCallback(loadSecondary, { timeout: 6000 })
          : null
      if (ric == null) window.setTimeout(loadSecondary, 1500)
    } catch (error: any) {
      console.error('❌ Error cargando datos desde Supabase:', error)
      const errorMessage = error?.message || 'Error desconocido'
      const cached = await readOrdenesTableroCacheAsync()
      if (cached?.length) {
        const fp = ordenesTableroFingerprint(cached)
        lastOrdenesFingerprintRef.current = fp
        startTransition(() => {
          setTasks((prev) => syncTasksFromOrdenesFetch(prev, cached))
        })
        setDataError('Sin red · tablero desde caché local (movimientos se encolan)')
      } else if (errorMessage.includes('Failed to fetch') || error?.name === 'TypeError') {
        setDataError(
          'Error de conexión: No se pudo conectar con Supabase. Verifica tu conexión a internet y que las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY estén correctamente configuradas.'
        )
      } else if (errorMessage.includes('CORS')) {
        setDataError('Error de CORS: Verifica la configuración de Supabase y que el dominio esté permitido.')
      } else {
        setDataError(
          formatSupabaseStatementTimeoutError(
            `No se pudieron sincronizar los datos con Supabase: ${errorMessage}`
          )
        )
      }
    } finally {
      if (!silent) {
        setDataLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const onVisibility = () => {
      const visible = !document.hidden
      pageVisibleRef.current = visible
      if (visible && boardSyncActiveRef.current && silentReloadAgainRef.current) {
        silentReloadAgainRef.current = false
        void loadRemoteData({ silent: true })
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [loadRemoteData])

  // Al recuperar red / tras flush OK: vaciar cola y recién entonces refrescar tablero
  // (evita que un reload paralelo pise movimientos aún no sincronizados).
  useEffect(() => {
    const onOnline = () => {
      void (async () => {
        try {
          const { syncQueueFlush } = await import('../utils/syncQueue')
          await syncQueueFlush()
        } catch {
          /* ignore */
        }
        if (boardSyncActiveRef.current) void loadRemoteData({ silent: true })
      })()
    }
    const onFlushed = (ev: Event) => {
      const ok = (ev as CustomEvent<{ ok?: number }>).detail?.ok ?? 0
      if (ok > 0 && boardSyncActiveRef.current) void loadRemoteData({ silent: true })
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('plotlab-sync-flushed', onFlushed)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('plotlab-sync-flushed', onFlushed)
    }
  }, [loadRemoteData])

  useEffect(() => {
    if (!boardSyncActive) return
    if (pendingEntregaReloadRef.current) {
      pendingEntregaReloadRef.current = false
      lastOrdenesFingerprintRef.current = null
    }
    void loadRemoteData()
  }, [boardSyncActive, loadRemoteData])

  // Tras procesar entrega (mostrador/tablet): sacar la ficha ya y refrescar
  useEffect(() => {
    const onOrdenEntregada = (event: Event) => {
      const ordenId = (event as CustomEvent<{ ordenId?: number }>).detail?.ordenId
      if (ordenId != null) {
        const taskId = String(ordenId)
        startTransition(() => {
          setTasks((prev) => prev.filter((task) => task.id !== taskId))
        })
      }
      lastOrdenesFingerprintRef.current = null
      if (!boardSyncActiveRef.current) {
        pendingEntregaReloadRef.current = true
        return
      }
      void loadRemoteData({ silent: true })
    }
    window.addEventListener('plotrello-orden-entregada', onOrdenEntregada)
    return () => window.removeEventListener('plotrello-orden-entregada', onOrdenEntregada)
  }, [loadRemoteData])

  /** Otra pestaña creó/borró OP: Supabase Realtime puede no llegar; BroadcastChannel + refetch silencioso. */
  useEffect(() => {
    const unsub = subscribeOrdenesBroadcast(() => {
      if (!boardSyncActiveRef.current) return
      if (ordenBroadcastRefreshTimerRef.current != null) {
        window.clearTimeout(ordenBroadcastRefreshTimerRef.current)
      }
      ordenBroadcastRefreshTimerRef.current = window.setTimeout(() => {
        ordenBroadcastRefreshTimerRef.current = null
        void loadRemoteData({ silent: true })
      }, 220)
    })
    return () => {
      unsub()
      if (ordenBroadcastRefreshTimerRef.current != null) {
        window.clearTimeout(ordenBroadcastRefreshTimerRef.current)
        ordenBroadcastRefreshTimerRef.current = null
      }
    }
  }, [loadRemoteData])

  useEffect(() => {
    const onSettle = (event: Event) => {
      const d = (event as CustomEvent<{ numeroOp: string }>).detail
      const n = normNumeroOp(d?.numeroOp)
      if (n) multiSectorSettleRef.current = { numeroOpNorm: n }
    }
    const onSettleEnd = () => {
      multiSectorSettleRef.current = null
    }
    window.addEventListener('plotrello-op-multi-sector-settle', onSettle)
    window.addEventListener('plotrello-op-multi-sector-settle-end', onSettleEnd)
    return () => {
      window.removeEventListener('plotrello-op-multi-sector-settle', onSettle)
      window.removeEventListener('plotrello-op-multi-sector-settle-end', onSettleEnd)
    }
  }, [])

  useEffect(() => {
    if (!boardSyncActive || !supabase) return

    // Track movimientos recientes del usuario para evitar efecto espejo del realtime
    const recentUserMoves = new Map<string, { estado: string; timestamp: number }>()
    // Track ediciones recientes del usuario para preservar el status
    const recentUserEdits = new Map<string, { status: TaskStatus; timestamp: number }>()

    // Escuchar eventos de movimiento del usuario desde BoardPage
    const handleUserMove = (event: Event) => {
      const customEvent = event as CustomEvent<{ taskId: string; estado: string; timestamp: number }>
      const { taskId, estado, timestamp } = customEvent.detail
      recentUserMoves.set(taskId, { estado, timestamp })
      if (import.meta.env.DEV) {
        console.log(`📝 Registrado movimiento del usuario: ${taskId} → ${estado}`)
      }
    }

    // Escuchar eventos de edición del usuario desde BoardPage
    const handleUserEdit = (event: Event) => {
      const customEvent = event as CustomEvent<{ taskId: string; status: TaskStatus; timestamp: number }>
      const { taskId, status, timestamp } = customEvent.detail
      recentUserEdits.set(taskId, { status, timestamp })
      if (import.meta.env.DEV) {
        console.log(`✏️ Registrada edición del usuario: ${taskId} → status: ${status}`)
      }
    }

    const handleBoardDraggingChanged = (event: Event) => {
      const customEvent = event as CustomEvent<{ dragging?: boolean }>
      const dragging = Boolean(customEvent.detail?.dragging)
      isBoardDraggingRef.current = dragging
      if (!dragging && needsSyncAfterDragRef.current) {
        needsSyncAfterDragRef.current = false
        // Defer sync hasta después del paint / animación de soltar (evita tildado al drop).
        // silent: no spinner; evita pisar estado optimista con refetch a medio fusionar.
        window.setTimeout(() => {
          void loadRemoteData({ silent: true })
        }, 450)
      }
    }

    window.addEventListener('user-moved-task', handleUserMove)
    window.addEventListener('user-edited-task', handleUserEdit)
    window.addEventListener('board-dragging-changed', handleBoardDraggingChanged)

    const pendingRealtimeOrdenesRef = { current: new Map<number, OrdenTrabajo>() }
    const realtimeFlushTimerRef = { current: null as number | null }

    const flushRealtimeOrdenes = () => {
      realtimeFlushTimerRef.current = null
      if (!pageVisibleRef.current) {
        scheduleRealtimeFlush()
        return
      }
      const batch = Array.from(pendingRealtimeOrdenesRef.current.values())
      pendingRealtimeOrdenesRef.current.clear()
      if (batch.length === 0) return

      const guard = {
        recentUserMoves,
        recentUserEdits,
        settlingNumeroOpNorm: multiSectorSettleRef.current?.numeroOpNorm ?? null,
        normNumeroOp: normNumeroOp
      }

      startTransition(() => {
        setTasks((prev) => applyOrdenRealtimeBatch(prev, batch, guard))
      })
    }

    const scheduleRealtimeFlush = () => {
      if (realtimeFlushTimerRef.current != null) return
      realtimeFlushTimerRef.current = window.setTimeout(flushRealtimeOrdenes, 480)
    }

    const upsertTaskFromOrden = (orden: OrdenTrabajo) => {
      if (!orden?.id) return
      if (isBoardDraggingRef.current) {
        needsSyncAfterDragRef.current = true
        return
      }
      pendingRealtimeOrdenesRef.current.set(orden.id, orden)
      scheduleRealtimeFlush()
    }

    const handleOrdenUpsertEvent = (event: Event) => {
      const orden = (event as CustomEvent<{ orden?: OrdenTrabajo }>).detail?.orden
      if (orden?.id) upsertTaskFromOrden(orden)
    }
    window.addEventListener('plotrello-orden-upsert', handleOrdenUpsertEvent)

    const removeTask = (orden: OrdenTrabajo | null) => {
      if (!orden?.id) return
      if (isBoardDraggingRef.current) {
        needsSyncAfterDragRef.current = true
        return
      }
      startTransition(() => {
        setTasks((prev) => prev.filter((task) => task.id !== orden.id!.toString()))
      })
    }

    const addActivityFromRegistro = (registro: HistorialMovimiento) => {
      if (!registro?.id) return
      if (isBoardDraggingRef.current) {
        needsSyncAfterDragRef.current = true
        return
      }
      const mapped = historialToActivity(registro)
      startTransition(() => {
        setActivity((prev) => {
          const withoutDuplicate = prev.filter((event) => event.id !== mapped.id)
          return [mapped, ...withoutDuplicate].slice(0, 300)
        })
      })
    }

    const ordenesChannel = supabase
      .channel('realtime-ordenes')
      .on<OrdenTrabajo>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ordenes_trabajo' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            removeTask(payload.old as OrdenTrabajo)
          } else {
            upsertTaskFromOrden(payload.new as OrdenTrabajo)
          }
        }
      )

    const historialChannel = supabase
      .channel('realtime-historial')
      .on<HistorialMovimiento>(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'historial_movimientos' },
        (payload) => {
          addActivityFromRegistro(payload.new as HistorialMovimiento)
        }
      )

    ordenesChannel.subscribe((status) => {
      if (import.meta.env.DEV && status === 'SUBSCRIBED') {
        console.log('✅ Realtime conectado: ordenes_trabajo')
      }
    })

    historialChannel.subscribe((status) => {
      if (import.meta.env.DEV && status === 'SUBSCRIBED') {
        console.log('✅ Realtime conectado: historial_movimientos')
      }
    })

    return () => {
      if (realtimeFlushTimerRef.current != null) {
        window.clearTimeout(realtimeFlushTimerRef.current)
        realtimeFlushTimerRef.current = null
      }
      pendingRealtimeOrdenesRef.current.clear()
      void ordenesChannel.unsubscribe()
      void historialChannel.unsubscribe()
      window.removeEventListener('plotrello-orden-upsert', handleOrdenUpsertEvent)
      window.removeEventListener('user-moved-task', handleUserMove)
      window.removeEventListener('user-edited-task', handleUserEdit)
      window.removeEventListener('board-dragging-changed', handleBoardDraggingChanged)
    }
  }, [boardSyncActive, loadRemoteData])

  return (
    <AppRoutes
      tasks={tasks}
      setTasks={setTasks}
      activity={activity}
      setActivity={setActivity}
      onLogout={handleLogout}
      onReloadData={loadRemoteData}
      isSyncing={dataLoading}
      syncError={dataError}
      teamMembers={teamMembers}
      sectores={sectores}
      materiales={materiales}
    />
  )
}

const ASESOR_PRESUPUESTOS_STATUSES = [
  'asesor-tecnico',
  'presupuestos',
  'armados-enviados-asesor-presupuestos',
  'finalizado-asesor-presupuestos'
]

function RedirectMostradorCcCliente() {
  const { idCliente } = useParams()
  return <Navigate to={`/clientes/cuenta-corriente/cliente/${idCliente ?? ''}`} replace />
}

function AppRoutes({
  tasks,
  setTasks,
  activity,
  setActivity,
  onLogout,
  onReloadData,
  isSyncing,
  syncError,
  teamMembers,
  sectores,
  materiales
}: {
  tasks: Task[]
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>
  activity: ActivityEvent[]
  setActivity: React.Dispatch<React.SetStateAction<ActivityEvent[]>>
  onLogout: () => void
  onReloadData: (options?: { silent?: boolean }) => Promise<void>
  isSyncing: boolean
  syncError: string | null
  teamMembers: TeamMember[]
  sectores: SectorRecord[]
  materiales: MaterialRecord[]
}) {
  const navigate = useNavigate()
  const { isAdmin, isPresupuestos } = useAuth()

  // Los movimientos de asesor técnico/presupuestos solo los ven admin y presupuestos
  const filteredActivity = useMemo(() => {
    if (isAdmin || isPresupuestos) return activity
    return activity.filter((ev) => {
      const fromAsesor = ASESOR_PRESUPUESTOS_STATUSES.includes(ev.from || '')
      const toAsesor = ASESOR_PRESUPUESTOS_STATUSES.includes(ev.to || '')
      return !fromAsesor && !toAsesor
    })
  }, [activity, isAdmin, isPresupuestos])

  return (
    <OperarioExternoGate>
      <PendingTableroSyncProvider>
      <>
      <NavegacionStaff onLogout={onLogout} />
      {isPlotLabOfflinePartialEnabled() ? <PlotLabConnectivityBanner /> : null}
      <Suspense fallback={null}>
        <TallerGraficoPedidoEntregaOverlay />
      </Suspense>
      <Suspense fallback={null}>
        <TallerImprentaPedidoEntregaOverlay />
      </Suspense>
      <Suspense
        fallback={
          <div
            style={{
              padding: 32,
              textAlign: 'center',
              color: '#94a3b8',
              fontSize: 14,
              contain: 'strict'
            }}
          >
            Cargando tablero…
          </div>
        }
      >
      <ControlAreas>
      <Routes>
      <Route
        path="/tablero"
        element={
          <>
            <OperarioExternoHomeRedirect />
            <BoardPage
            tasks={tasks}
            setTasks={setTasks}
            activity={filteredActivity}
            setActivity={setActivity}
            teamMembers={teamMembers}
            onNavigateToStats={() => navigate('/statistics')}
            onNavigateToCalendar={() => navigate('/calendario')}
            onNavigateToUsuarios={() => navigate('/usuarios')}
            onNavigateToChat={() => navigate('/chat')}
            onNavigateToMensajeria={() => navigate('/mensajeria')}
            onNavigateToMostrador={() => navigate('/mostrador/dashboard')}
            onNavigateToCompras={() => navigate('/compras/dashboard')}
            onNavigateToCaja={() =>
              navigate(isAdmin ? '/caja/dashboard/admin' : '/caja/dashboard/caja')
            }
            onNavigateToDiseno={() => navigate('/diseno/dashboard')}
            onNavigateToRecursosHumanos={() => navigate('/rrhh/dashboard')}
            onNavigateToClientesWeb={() => navigate('/clientes-web/dashboard')}
            onNavigateToAsesorPresupuestos={() => navigate('/asesor-presupuestos')}
            onNavigateToAtencionPublico={() => navigate('/atencion-publico')}
            onNavigateToFlota={() => navigate('/flota')}
            onNavigateToERP={() => navigate('/erp')}
            onLogout={onLogout}
            onReloadData={onReloadData}
            isSyncing={isSyncing}
            syncError={syncError}
            sectores={sectores}
            materialesCatalog={materiales}
          />
          </>
        }
      />
      <Route
        path="/"
        element={
          <>
            <OperarioExternoHomeRedirect />
            <BoardPage
            tasks={tasks}
            setTasks={setTasks}
            activity={filteredActivity}
            setActivity={setActivity}
            teamMembers={teamMembers}
            onNavigateToStats={() => navigate('/statistics')}
            onNavigateToCalendar={() => navigate('/calendario')}
            onNavigateToUsuarios={() => navigate('/usuarios')}
            onNavigateToChat={() => navigate('/chat')}
            onNavigateToMensajeria={() => navigate('/mensajeria')}
            onNavigateToMostrador={() => navigate('/mostrador/dashboard')}
            onNavigateToCompras={() => navigate('/compras/dashboard')}
            onNavigateToCaja={() =>
              navigate(isAdmin ? '/caja/dashboard/admin' : '/caja/dashboard/caja')
            }
            onNavigateToDiseno={() => navigate('/diseno/dashboard')}
            onNavigateToRecursosHumanos={() => navigate('/rrhh/dashboard')}
            onNavigateToClientesWeb={() => navigate('/clientes-web/dashboard')}
            onNavigateToAsesorPresupuestos={() => navigate('/asesor-presupuestos')}
            onNavigateToAtencionPublico={() => navigate('/atencion-publico')}
            onNavigateToFlota={() => navigate('/flota')}
            onNavigateToERP={() => navigate('/erp')}
            onLogout={onLogout}
            onReloadData={onReloadData}
            isSyncing={isSyncing}
            syncError={syncError}
            sectores={sectores}
            materialesCatalog={materiales}
          />
          </>
        }
      />
      <Route path="/menu" element={<MenuOnlyPage onLogout={onLogout} />} />
      <Route
        path="/inicio"
        element={
          <AdminHomePage
            tasks={tasks}
            activity={activity}
            teamMembers={teamMembers}
            onReloadData={() => void onReloadData()}
          />
        }
      />
      <Route path="/admin" element={<Navigate to="/inicio" replace />} />
      <Route path="/admin/actividad-usuarios" element={<AdminActividadUsuariosPage />} />
      <Route path="/actividades-operarios" element={<ActividadesOperariosPage />} />
      <Route
        path="/kanban-etapas/:slug"
        element={
          <SectorEtapaKanbanPage
            tasks={tasks}
            setTasks={setTasks}
            teamMembers={teamMembers}
            activity={filteredActivity}
            sectores={sectores}
          />
        }
      />
      <Route
        path="/app-campo"
        element={
          <InstalacionesMetalurgicaCampoPage tasks={tasks} onReloadData={onReloadData} />
        }
      />
      <Route path="/plot-design" element={<PlotDesignPage />} />
      <Route path="/bolsa-plot" element={<BolsaPlotPage />} />
      <Route path="/bolsa" element={<WorkPoolLegacyRedirect />} />
      <Route
        path="/statistics"
        element={
          <StatisticsPage
            tasks={tasks}
            activity={filteredActivity}
            teamMembers={teamMembers}
            onBack={() => navigate('/')}
          />
        }
      />
      <Route
        path="/calendario"
        element={<CalendarPage tasks={tasks} onBack={() => navigate('/')} />}
      />
      <Route
        path="/op/:opNumber"
        element={<OpViewPage tasks={tasks} sectores={sectores} />}
      />
      <Route
        path="/chat"
        element={
          <ChatPage
            onBack={() => navigate('/')}
            teamMembers={teamMembers}
            tasks={tasks}
            activity={filteredActivity}
          />
        }
      />
      <Route
        path="/mensajeria"
        element={<MensajeriaPage onLogout={onLogout} />}
      />
      <Route path="/mensajeria/verificar/:token" element={<MensajeriaProofVerifyPage />} />
      <Route
        path="/consulta-cliente"
        element={<ClienteConsultaPage />}
      />
      <Route
        path="/usuarios"
        element={<UsuariosPage />}
      />
      <Route
        path="/impresoras"
        element={<ImpresorasPage />}
      />
      <Route
        path="/impresoras/totem"
        element={
          <Suspense fallback={<div style={{ padding: '20px', textAlign: 'center' }}>Cargando...</div>}>
            <TotemImpresionBackofficePage />
          </Suspense>
        }
      />
      <Route
        path="/taller-grafico/inventario"
        element={<TallerGraficoInventarioPage />}
      />
      <Route
        path="/metalurgica/inventario"
        element={<MetalurgicaInventarioPage />}
      />
      <Route
        path="/taller-imprenta/inventario"
        element={<SectorInventarioPage sector="Chapa y Pintura" />}
      />
      <Route
        path="/mostrador/inventario"
        element={<SectorInventarioPage sector="Mostrador" />}
      />
      <Route
        path="/taller-grafico/dashboard"
        element={
          <TallerGraficoDashboardPage
            tasks={tasks}
            setTasks={setTasks}
            teamMembers={teamMembers}
            activity={filteredActivity}
            sectores={sectores}
          />
        }
      />
      <Route
        path="/taller-imprenta/panol"
        element={
          <TallerImprentaPanolDashboardPage tasks={tasks} setTasks={setTasks} />
        }
      />
      <Route
        path="/taller-imprenta/dashboard"
        element={<Navigate to="/taller-imprenta/panol" replace />}
      />
      <Route
        path="/herramienta"
        element={<HerramientaPage onBack={() => navigate('/')} />}
      />
      <Route
        path="/mostrador/dashboard"
        element={<MostradorDashboardPage />}
      />
      <Route
        path="/mostrador"
        element={<MostradorDashboardPage />}
      />
      <Route
        path="/mostrador/ordenes-listas"
        element={<OrdenesListasPage />}
      />
      <Route
        path="/mostrador/buscar-cliente"
        element={<Navigate to="/clientes/buscar" replace />}
      />
      <Route
        path="/mostrador/entrega/:id"
        element={<EntregaPage />}
      />
      <Route
        path="/mostrador/archivos-qr"
        element={<RecibirArchivosQrPage />}
      />
      <Route
        path="/mostrador/calendario"
        element={<MostradorCalendarioPage />}
      />
      <Route
        path="/mostrador/reportes"
        element={<ReportesMostradorPage />}
      />
      <Route
        path="/mostrador/ventas"
        element={<Navigate to="/ventas" replace />}
      />
      <Route
        path="/mostrador/ventas/reportes"
        element={<Navigate to="/ventas/reportes" replace />}
      />
      <Route
        path="/mostrador/clientes-frecuentes"
        element={<Navigate to="/clientes/frecuentes" replace />}
      />
      <Route
        path="/mostrador/cuenta-corriente"
        element={<Navigate to="/clientes/cuenta-corriente" replace />}
      />
      <Route
        path="/mostrador/cuenta-corriente/cliente/:idCliente"
        element={<RedirectMostradorCcCliente />}
      />
      <Route path="/clientes" element={<Navigate to="/clientes/dashboard" replace />} />
      <Route path="/clientes/dashboard" element={<ClientesDashboardPage />} />
      <Route path="/clientes/buscar" element={<BuscarClientePage />} />
      <Route path="/clientes/cliente/:idCliente" element={<ClientePerfilPage />} />
      <Route path="/clientes/frecuentes" element={<ClientesFrecuentesPage />} />
      <Route path="/clientes/cuenta-corriente" element={<CuentaCorrientePage />} />
      <Route
        path="/clientes/cuenta-corriente/cliente/:idCliente"
        element={<CuentaCorrientePerfilPage />}
      />
      <Route path="/clientes/agregar" element={<AgregarClientePage />} />
      <Route path="/clientes/solicitudes" element={<SolicitudesAltaClientePage />} />
      <Route
        path="/atencion-publico"
        element={<AtencionPublicoDashboardPage />}
      />
      <Route path="/ventas" element={<CRMVentasPage />} />
      <Route path="/ventas/reportes" element={<ReportesVentasPage />} />
      <Route path="/remitos" element={<RemitosPage />} />
      <Route path="/crm-ventas" element={<Navigate to="/ventas" replace />} />
      <Route path="/crm-ventas/reportes" element={<Navigate to="/ventas/reportes" replace />} />
      <Route
        path="/caja/dashboard"
        element={<CajaDashboardPage />}
      />
      <Route
        path="/caja/dashboard/admin"
        element={<CajaDashboardPage />}
      />
      <Route
        path="/caja/dashboard/caja"
        element={<CajaDashboardPage />}
      />
      <Route
        path="/compras/dashboard"
        element={<ComprasDashboardPage />}
      />
      <Route
        path="/compras/estadisticas"
        element={<ComprasEstadisticasPage />}
      />
      <Route
        path="/compras/deudas-proveedores"
        element={<DeudasProveedoresPage />}
      />
      <Route
        path="/compras/pagos-proveedores"
        element={<PagosProveedoresPage />}
      />
      <Route
        path="/compras/movimientos-proveedores"
        element={<MovimientosProveedoresPage />}
      />
      <Route
        path="/compras/deuda-cc-proveedores"
        element={<DeudaCcProveedoresPage />}
      />
      <Route
        path="/compras"
        element={<ComprasDashboardPage />}
      />
      <Route
        path="/compras/pedidos"
        element={<ComprasDashboardPage />}
      />
      <Route
        path="/compras/pedidos/:id"
        element={<PedidoCompraDetallePage />}
      />
      <Route
        path="/compras/reportes"
        element={<ReportesStockPage />}
      />
      <Route
        path="/compras/gestion-stock"
        element={<GestionStockPage />}
      />
      <Route
        path="/compras/proveedores"
        element={<ProveedoresPage />}
      />
      <Route
        path="/compras/presupuestos/:id"
        element={<PresupuestosPage />}
      />
      <Route
        path="/compras/reportes"
        element={<ReportesComprasPage />}
      />
      <Route
        path="/compras/crear-pedido"
        element={<CrearPedidoCompraPage />}
      />
      <Route
        path="/mis-pedidos"
        element={<MisPedidosPage />}
      />
      <Route
        path="/compras/conciliacion-bancaria"
        element={<ConciliacionBancariaPage />}
      />
      <Route
        path="/compras/conciliacion-mercadopago"
        element={<ConciliacionMercadoPagoPage />}
      />
      <Route
        path="/diseno/dashboard"
        element={<DisenoDashboardPage />}
      />
      <Route
        path="/diseno/plot-ai"
        element={<PlotcenterAiStudioPage />}
      />
      <Route path="/manual" element={<ManualUsuarioPage />} />
      <Route
        path="/diseno"
        element={<DisenoDashboardPage />}
      />
      <Route
        path="/as"
        element={<Navigate to="/asesor-presupuestos" replace />}
      />
      <Route
        path="/asesor-presupuestos"
        element={
          <AsesorPresupuestosPage
            tasks={tasks}
            setTasks={setTasks}
            activity={filteredActivity}
            teamMembers={teamMembers}
            sectores={sectores}
            materialesCatalog={materiales}
            onNavigateToStats={() => navigate('/statistics')}
            onNavigateToUsuarios={() => navigate('/usuarios')}
            onNavigateToChat={() => navigate('/chat')}
            onLogout={onLogout}
            onReloadData={onReloadData}
          />
        }
      />
      <Route
        path="/galeria"
        element={<GaleriaTrabajosPage />}
      />
      <Route
        path="/galeria-trabajos"
        element={<GaleriaTrabajosPage />}
      />
      <Route
        path="/briefs-pendientes"
        element={<BriefsPendientesPage />}
      />
      <Route
        path="/rrhh/dashboard"
        element={<RecursosHumanosDashboardPage />}
      />
      <Route
        path="/rrhh"
        element={<RecursosHumanosDashboardPage />}
      />
      <Route
        path="/rrhh/usuarios"
        element={<RecursosHumanosUsuariosPage />}
      />
      <Route
        path="/rrhh/reportes"
        element={<RecursosHumanosReportesPage />}
      />
      <Route
        path="/rrhh/horarios"
        element={<RecursosHumanosHorariosPage />}
      />
      <Route
        path="/rrhh/evaluaciones"
        element={<RecursosHumanosEvaluacionesPage />}
      />
      <Route
        path="/rrhh/formacion"
        element={<RecursosHumanosFormacionPage />}
      />
      <Route
        path="/rrhh/capacitaciones"
        element={<Navigate to="/rrhh/formacion" replace />}
      />
      <Route
        path="/rrhh/estadisticas"
        element={<RecursosHumanosEstadisticasPage />}
      />
      <Route
        path="/rrhh/menu-diario"
        element={<RecursosHumanosMenuDiarioPage />}
      />
      <Route
        path="/rrhh/permisos"
        element={<RecursosHumanosPermisosPage />}
      />
      <Route
        path="/rrhh/horas-extra"
        element={<RecursosHumanosHorasExtraPage />}
      />
      <Route
        path="/rrhh/notificaciones"
        element={<RecursosHumanosNotificacionesPage />}
      />
      <Route
        path="/rrhh/pruebas"
        element={<Navigate to="/rrhh/formacion?tab=pruebas" replace />}
      />
      <Route
        path="/rrhh/incidencias"
        element={<RecursosHumanosIncidenciasPage />}
      />
      <Route
        path="/rrhh/novedades"
        element={<RecursosHumanosNovedadesPage />}
      />
      <Route
        path="/rrhh/postulaciones"
        element={<RecursosHumanosPostulacionesPage />}
      />
      <Route
        path="/rrhh/desvinculaciones"
        element={<RecursosHumanosDesvinculacionesPage />}
      />
      <Route
        path="/rrhh/liquidacion"
        element={<RecursosHumanosLiquidacionPage />}
      />
      <Route path="/rrhh/simulador" element={<RecursosHumanosSimuladorPage />} />
      <Route
        path="/rrhh/libro-sueldos"
        element={<RecursosHumanosLibroSueldosPage />}
      />
      <Route
        path="/rrhh/vacaciones"
        element={<RecursosHumanosVacacionesPage />}
      />
      <Route
        path="/rrhh/onboarding"
        element={<RecursosHumanosOnboardingPage />}
      />
      <Route
        path="/rrhh/organigrama"
        element={<RecursosHumanosOrganigramaPage />}
      />
      <Route
        path="/rrhh/medicina"
        element={<RecursosHumanosMedicinaPage />}
      />
      <Route
        path="/rrhh/recibos"
        element={<RecursosHumanosRecibosPage />}
      />
      <Route
        path="/rrhh/clima"
        element={<RecursosHumanosClimaPage />}
      />
      <Route path="/mis-recibos" element={<MisRecibosPage />} />
      <Route path="/avisar-ausencia" element={<AvisarAusenciaPage />} />
      <Route path="/permisos" element={<AvisarAusenciaPage />} />
      <Route path="/horas-extra" element={<MisHorasExtraPage />} />
      <Route path="/encuesta-clima/:id" element={<EncuestaClimaPage />} />
      <Route
        path="/mis-pruebas"
        element={<MisPruebasPage />}
      />
      <Route
        path="/capacitaciones"
        element={<CapacitacionesPage />}
      />
      <Route
        path="/menu-diario"
        element={<MenuDiarioPage />}
      />
      {/* Portal de Clientes: todas sus pantallas comparten título, pestañas y contador */}
      <Route path="/clientes-web" element={<PortalClientesLayout />}>
        <Route index element={<Navigate to="/clientes-web/bandeja" replace />} />
        <Route path="bandeja" element={<PortalClientesBandejaPage />} />
        <Route path="dashboard" element={<ClientesWebDashboardPage />} />
        <Route path="gestion" element={<ClientesWebGestionPage />} />
        <Route path="pedidos" element={<PedidosClientesPage />} />
        <Route path="pedidos/:id/detalle" element={<PedidoClienteDetalleAdminPage />} />
        <Route path="pedidos/:id/convertir" element={<ConvertirPedidoAOpPage />} />
        <Route path="articulos" element={<ArticulosEmpresaPage />} />
        <Route path="categorias" element={<CategoriasArticulosPage />} />
        <Route path="presupuestos" element={<PresupuestosClientesAdminPage />} />
        <Route path="presupuestos/:id" element={<PresupuestoClienteDetalleAdminPage />} />
      </Route>
      <Route
        path="/libro-actas"
        element={<LibroActasPage />}
      />
      <Route
        path="/libro-actas/sector/:sectorId"
        element={<LibroActasSectorPage />}
      />
      <Route
        path="/protocolos-bases"
        element={<ProtocolosBasesPage />}
      />
      {/* Concesionaria */}
      <Route path="/vehiculos" element={<VehiculosPage />} />
      <Route path="/operaciones" element={<OperacionesPage />} />
      <Route path="/consultas" element={<ConsultasPage />} />
      <Route path="/tasaciones" element={<TasacionesPage />} />
      <Route path="/gestoria" element={<GestoriaPage />} />
      <Route path="/agenda" element={<AgendaPage />} />
      <Route path="/financiacion" element={<FinanciacionPage />} />
      <Route path="/taller" element={<TallerPage key="taller" />} />
      <Route path="/equipamiento/*" element={<LocalPage />} />
      {/* Rutas de Gestión de Flota */}
      <Route
        path="/flota"
        element={<FlotaPage />}
      />
      <Route
        path="/flota/admin"
        element={<FlotaAdminDashboard />}
      />
      {/* Rutas ERP */}
      <Route
        path="/erp"
        element={<ERPDashboardPage />}
      />
      <Route
        path="/erp/facturas"
        element={<FacturasPage />}
      />
      <Route
        path="/erp/facturas/nueva"
        element={<CrearFacturaPage />}
      />
      <Route
        path="/erp/facturas/:id"
        element={<FacturaDetallePage />}
      />
      <Route
        path="/erp/facturas/:id/nota"
        element={<CrearNotaPage />}
      />
      <Route
        path="/erp/asientos"
        element={<AsientosContablesPage />}
      />
      <Route
        path="/erp/comisiones"
        element={<ErpComisionesPage />}
      />
      <Route
        path="/erp/tesoreria"
        element={<ErpTesoreriaPage />}
      />
      <Route
        path="/erp/tesoreria/cuentas"
        element={<ErpCuentasBancariasPage />}
      />
      <Route
        path="/erp/contabilidad"
        element={<ErpContabilidadPage />}
      />
      <Route
        path="/erp/contabilidad/reportes"
        element={<ErpContabilidadReportesPage />}
      />
      <Route
        path="/erp/impuestos"
        element={<ErpImpuestosPage />}
      />
      <Route
        path="/erp/impuestos/retenciones"
        element={<ErpRetencionesPage />}
      />
      <Route
        path="/erp/impuestos/liquidacion"
        element={<ErpLiquidacionIvaPage />}
      />
      <Route
        path="/erp/contabilidad/periodos"
        element={<ErpPeriodosContablesPage />}
      />
      <Route
        path="/erp/tesoreria/cheques"
        element={<ErpChequesPage />}
      />
      <Route
        path="/erp/tesoreria/cobradores"
        element={<ErpCobradoresPage />}
      />
      <Route
        path="/erp/tesoreria/consolidadas"
        element={<ErpCuentasConsolidadasPage />}
      />
      <Route
        path="/erp/asientos/herramientas"
        element={<ErpAsientosHerramientasPage />}
      />
      <Route
        path="/erp/cuentas-por-cobrar"
        element={<ErpCuentasPorCobrarPage />}
      />
      <Route
        path="/erp/cuentas-por-pagar"
        element={<ErpCuentasPorPagarPage />}
      />
      <Route
        path="/erp/compras"
        element={<ErpComprasPage />}
      />
      <Route
        path="/erp/stock"
        element={<ErpStockPage />}
      />
      <Route
        path="/erp/crm"
        element={<ErpCrmPage />}
      />
      <Route
        path="/erp/gastos"
        element={<ErpGastosPage />}
      />
      <Route
        path="/erp/gastos-fijos"
        element={<ErpGastosFijosPage />}
      />
      <Route
        path="/erp/compromisos"
        element={<ErpCompromisosPage />}
      />
      <Route path="/agentes" element={<AgentesRedirect />} />
      <Route path="/erp/uso-ia" element={<ErpUsoIaPage />} />
      <Route path="/erp/flujo-caja" element={<ErpFlujoCajaPage />} />
      <Route path="/erp/cobranza" element={<ErpCobranzaPage />} />
      <Route path="/erp/rentabilidad" element={<ErpRentabilidadPage />} />
      <Route path="/erp/tablero" element={<ErpTableroDuenoPage />} />
      <Route path="/erp/presupuesto" element={<ErpPresupuestoPage />} />
      <Route path="/erp/cierre-mensual" element={<ErpCierreMensualPage />} />
      <Route path="/erp/anomalias" element={<ErpAnomaliasPage />} />
      <Route
        path="/erp/admin"
        element={<ErpAdminPage />}
      />
      <Route
        path="/erp/admin/configuracion"
        element={<ErpConfiguracionesPage />}
      />
      <Route
        path="/erp/admin/condiciones-venta"
        element={<ErpConfigCondicionesVentaPage />}
      />
      <Route
        path="/erp/plan-cuentas"
        element={<ErpPlanCuentasPage />}
      />
      <Route
        path="/erp/costos"
        element={<ErpCostosPage />}
      />
      <Route
        path="/erp/reportes"
        element={<ErpReportesPage />}
      />
      <Route
        path="/erp/balance-economico"
        element={<ErpBalanceEconomicoPage />}
      />
      <Route
        path="/erp/configuracion-afip"
        element={<ConfiguracionAFIPPage />}
      />
      <Route
        path="/erp/*"
        element={<Navigate to="/erp" replace />}
      />
      <Route
        path="/offline-diagnostico"
        element={
          <Suspense fallback={<div style={{ padding: 24 }}>Cargando diagnóstico…</div>}>
            <OfflineDiagnosticoPage />
          </Suspense>
        }
      />
    </Routes>
    </ControlAreas>
    </Suspense>
    <Suspense fallback={null}>
      <AgenteContextualButton />
      <AgentesModalHost />
    </Suspense>
    </>
      </PendingTableroSyncProvider>
    </OperarioExternoGate>
  )
}
