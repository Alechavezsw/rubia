import { useState, useEffect, useRef, useMemo, useCallback, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import apiService from '../services/api'
import type {
  ArticuloEmpresaRecord,
  ClienteRecord,
  PresupuestoVentaItemRecord,
  PresupuestoVentaRecord,
  Venta
} from '../types/api'
import { rutaPermitida } from '../utils/accesoAreas'
import { nombreCompletoCliente } from '../utils/buscarClienteMatch'
import type { PlantillaVenta } from '../features/copiar/plantillasCopia'
import {
  CONDICIONES_IVA_CLIENTE,
  inferirCondicionIva,
  MSG_FALTA_CONDICION_IVA,
  letraComprobante,
  normalizarCondicionIvaCliente,
  type CondicionIvaCliente
} from '../utils/afipFacturaUi'
import { CLIENTES_CUENTA_CORRIENTE, clientesCcAlta, clientesCcPerfil } from '../utils/clientesRoutes'
import { getArgentinaDateString } from '../utils/dateUtils'
import { ORIGEN_LOCAL } from '../constants/ventasOrigen'
import {
  labelListaPrecio,
  labelAjustesPreciosActivos,
  resolvePrecioLista,
  aplicarRecargoPrioridad,
  labelRecargoPrioridad,
  type TipoListaPrecioVentas,
  type PrioridadVentaRapida
} from '../constants/ventasListasPrecio'
import { useConfigAjustesPreciosVentas } from '../hooks/useConfigAjustesPreciosVentas'
import { useConfigCondicionesVenta } from '../hooks/useConfigCondicionesVenta'
import MercadoPagoCheckoutPanel from './payments/MercadoPagoCheckoutPanel'
import VentaCondicionPagoFields, { validarDetallePago } from './ventas/VentaCondicionPagoFields'
import type { CuentaBancariaRecord } from '../types/api'
import {
  esMercadoPago,
  esPagoMixto,
  incluyeMercadoPago,
  lineasPagoConMonto,
  listaFromMedioPago,
  mediosPagoActivos,
  montoLineaMetodo,
  MIXTO_COMBOS,
  PAGO_MIXTO,
  resumenDetallePago,
  sumaLineasPago,
  type MedioPagoCodigo,
  type VentaDetallePago,
  type VentaPagoLinea
} from '../constants/ventasCondicionesPago'
import './ventas/VentaCondicionPagoFields.css'
import OpCobroFooterChecks from './OpCobroFooterChecks'
import { cobroDesdeVenta } from '../utils/opCobroEstado'
import { descargarPdfFacturaAfip } from '../services/afipApi'
import { leerDisenoPdfFactura } from '../utils/disenoPdfFactura'
import { emitirFacturaDesdeVenta, type EtapaEmision, type ResultadoFacturaVenta } from '../utils/emitirFacturaDesdeVenta'
import EmisionFacturaOverlay from './facturas/EmisionFacturaOverlay'
import {
  cantidadMinimaUnidad,
  etiquetaCantidadUnidad,
  etiquetaUnidadCorta,
  formatCantidadInput,
  importeLineaVentaPct,
  descuentoPesosDesdePct,
  porcentajeDesdeDescuentoPesos,
  clampDescuentoPct,
  normalizarUnidadPrecio,
  parseCantidadInput,
  pasoCantidadUnidad,
  unidadDesdeDescripcionItem
} from '../utils/unidadPrecio'
import VentaOpSimplificada from './ventas/VentaOpSimplificada'
import {
  ESTADO_CC_LABELS,
  normalizeEstadoCc,
  type EstadoCuentaCorriente
} from '../constants/cuentaCorriente'
import {
  formatLimiteCredito,
  requiereAlertaScoring,
  type CcScoreNivel
} from '../constants/cuentaCorrienteScoring'
import CuentaCorrienteScoreBadge from './CuentaCorrienteScoreBadge'
import { MSG_CC_NO_HABILITADA } from '../utils/cuentaCorrienteCobranzas'
import type { ComprobanteMedioParsed } from '../features/control-cajas/comprobanteMediosTypes'
import { isComprobanteAiAvailable } from '../features/control-cajas/parseComprobanteImagenGemini'
import {
  evaluarCorrespondenciaComprobante,
  extraerComprobantePagoDesdeArchivo,
  montoComprobanteEfectivo,
  notaDiscrepanciaComprobante,
  resumenTextoComprobanteParsed
} from '../utils/ventaComprobantePago'
import './VentaRapidaModal.css'

/** Venta de un local con artículos, stock y caja propios: la ventana es la misma, cambia de dónde salen los artículos y quién guarda. */
export type LocalDeVenta = {
  /** Con `id` numérico solo para esta ventana; el del local es `id_articulo_local`. El precio es final. */
  articulos: Array<ArticuloEmpresaRecord & { id_articulo_local: string }>
  vender: (x: {
    venta: Parameters<typeof apiService.crearVentaConItems>[0]['venta']
    items: Array<{ id_articulo_local: string | null; codigo_articulo: string | null; descripcion: string; cantidad: number; precio_unitario: number; descuento: number; observaciones: string | null }>
    /** Solo si se cobra una parte. */
    cobrado?: number
  }) => Promise<{ id: number; numero_venta: string }>
  /** Sin base: no hay clientes ni facturas de verdad. */
  demo: boolean
}
const SIN_AJUSTES = { iva_porcentaje: 0, iva_activo: false, recargos: [] }

export type PrefillVentaDesdePresupuesto = {
  presupuesto: PresupuestoVentaRecord
  items: PresupuestoVentaItemRecord[]
  /** Condición IVA elegida en el presupuesto; pisa la del cliente al armar la venta. */
  condicion_iva?: CondicionIvaCliente | null
}

interface VentaRapidaModalProps {
  onClose: () => void
  onSuccess: () => void
  usuarioId: number
  usuarioNombre: string
  /** Tema de formularios (p. ej. desplegables claros en dashboard mostrador) */
  uiVariant?: 'default' | 'mostrador'
  /** Cliente e ítems de un presupuesto aceptado */
  prefillDesdePresupuesto?: PrefillVentaDesdePresupuesto | null
  /** Cliente, líneas y observaciones de otra venta: "Copiar como nueva" (sin número, cobros ni facturas). */
  prefillDesdeVenta?: PlantillaVenta | null
  local?: LocalDeVenta
}

interface ItemVenta {
  id_articulo_local?: string
  id_articulo_empresa?: number
  id_articulo_stock?: number
  codigo_articulo?: string
  descripcion: string
  cantidad: number
  /** Texto del input para no perder la coma al tipear 6,25 */
  cantidadTexto?: string
  precio_unitario: number
  /** Si el operador tocó el precio, no lo pisa el recargo de lista/prioridad. */
  precioEditado?: boolean
  descuento: number
  precio_lista?: TipoListaPrecioVentas
  unidad_medida?: string
  observaciones?: string
}

function descripcionEditableArticulo(articulo: ArticuloEmpresaRecord): string {
  const nombre = (articulo.nombre || '').trim()
  if (/\(\s*no usar\s*\)/i.test(nombre)) {
    const desc = (articulo.descripcion || '').trim()
    if (desc && !/\(\s*no usar\s*\)/i.test(desc)) return desc
    return ''
  }
  return nombre
}

function formatArs(n: number): string {
  return n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const VentaRapidaModal = ({
  onClose,
  onSuccess,
  usuarioId,
  usuarioNombre,
  uiVariant = 'default',
  prefillDesdePresupuesto = null,
  prefillDesdeVenta = null,
  local
}: VentaRapidaModalProps) => {
  const navigate = useNavigate()
  const { usuario: usuarioSesion } = useAuth()
  const { ajustes: ajustesEmpresa } = useConfigAjustesPreciosVentas()
  const ajustesPrecios = local ? SIN_AJUSTES : ajustesEmpresa
  const { config: configCondiciones } = useConfigCondicionesVenta()
  const mediosActivos = useMemo(() => mediosPagoActivos(configCondiciones), [configCondiciones])
  const [busquedaCliente, setBusquedaCliente] = useState('')
  const [clientesEncontrados, setClientesEncontrados] = useState<ClienteRecord[]>([])
  const [clienteActivo, setClienteActivo] = useState(0)
  const clienteItemRefs = useRef<Array<HTMLDivElement | null>>([])
  const [buscandoClientes, setBuscandoClientes] = useState(false)
  const [clienteSeleccionado, setClienteSeleccionado] = useState<ClienteRecord | null>(null)
  const [crearNuevoCliente, setCrearNuevoCliente] = useState(false)
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: '',
    dni_cuit: '',
    telefono: '',
    email: '',
    direccion: '',
    condicion_iva: 'Consumidor Final' as CondicionIvaCliente | ''
  })

  const [condicionVenta, setCondicionVenta] = useState<MedioPagoCodigo>('Efectivo')
  const [detallePago, setDetallePago] = useState<VentaDetallePago>({})
  const [mixtoTextoA, setMixtoTextoA] = useState('')
  const [mixtoTextoB, setMixtoTextoB] = useState('')
  const [pagoParcialActivo, setPagoParcialActivo] = useState(false)
  const [montoCobradoParcial, setMontoCobradoParcial] = useState('')
  const [cuentasBancarias, setCuentasBancarias] = useState<CuentaBancariaRecord[]>([])
  const [showMpCheckout, setShowMpCheckout] = useState(false)
  const [faseCobro, setFaseCobro] = useState<'editar' | 'revisar'>('editar')
  const [mpVentaId, setMpVentaId] = useState<number | null>(null)
  const [esCuentaCorriente, setEsCuentaCorriente] = useState(false)
  const [clienteCcHabilitado, setClienteCcHabilitado] = useState<boolean | null>(null)
  const [clienteCcEstado, setClienteCcEstado] = useState<EstadoCuentaCorriente | 'sin_solicitud' | null>(
    null
  )
  const [validandoCc, setValidandoCc] = useState(false)
  const [clienteCcScoring, setClienteCcScoring] = useState<{
    score: number | null
    score_nivel: string | null
    limite_credito: number | null
    limite_credito_sugerido: number | null
  } | null>(null)
  /** Fecha de la venta = hoy AR; no se edita en el formulario. */
  const [fechaVenta] = useState(() => getArgentinaDateString())
  const [prioridad, setPrioridad] = useState<PrioridadVentaRapida>('Normal')
  const [observaciones, setObservaciones] = useState('')

  const [busquedaArticulo, setBusquedaArticulo] = useState('')
  const [categoriaArticulo, setCategoriaArticulo] = useState('todas')
  const [catalogoArticulos, setCatalogoArticulos] = useState<ArticuloEmpresaRecord[]>([])
  const [loadingCatalogo, setLoadingCatalogo] = useState(false)
  const [itemsVenta, setItemsVenta] = useState<ItemVenta[]>([])

  const tipoListaPrecio = useMemo(
    () => listaFromMedioPago(condicionVenta, configCondiciones),
    [condicionVenta, configCondiciones]
  )


  useEffect(() => {
    if (!mediosActivos.length) return
    if (esPagoMixto(condicionVenta)) return
    if (!mediosActivos.some((m) => m.codigo === condicionVenta)) {
      setCondicionVenta(mediosActivos[0].codigo)
    }
  }, [mediosActivos, condicionVenta])

  useEffect(() => {
    void (async () => {
      const res = await apiService.getCuentasBancarias({ activa: true })
      if (res.success && res.data) setCuentasBancarias(res.data)
    })()
  }, [])

  const [guardando, setGuardando] = useState(false)
  const [ventaCreada, setVentaCreada] = useState<Venta | null>(null)
  /** Overlay notorio solo cuando la venta quedó confirmada (no MP a medias). */
  const [mostrarCartelRealizada, setMostrarCartelRealizada] = useState(false)
  /** Transferencia: no se puede Continuar hasta emitir factura. */
  const [facturaEmitidaEnSesion, setFacturaEmitidaEnSesion] = useState(false)
  const [anulandoMpPendiente, setAnulandoMpPendiente] = useState(false)
  const [facturandoAfip, setFacturandoAfip] = useState(false)
  const [emisionAfip, setEmisionAfip] = useState<{
    etapa: EtapaEmision
    resultado: ResultadoFacturaVenta | null
    letra?: 'A' | 'B' | 'C' | null
  } | null>(null)
  const [comprobanteArchivo, setComprobanteArchivo] = useState<File | null>(null)
  const [comprobanteIa, setComprobanteIa] = useState<ComprobanteMedioParsed | null>(null)
  const [comprobanteIaTexto, setComprobanteIaTexto] = useState('')
  const [comprobanteIaLoading, setComprobanteIaLoading] = useState(false)
  const [comprobanteIaError, setComprobanteIaError] = useState<string | null>(null)
  const comprobanteInputRef = useRef<HTMLInputElement>(null)
  const comprobanteIaReqRef = useRef(0)
  const modalContentRef = useRef<HTMLDivElement>(null)

  // Buscar clientes (desde 1 letra)
  useEffect(() => {
    if (busquedaCliente.trim().length < 1) {
      setClientesEncontrados([])
      return
    }

    const timer = setTimeout(async () => {
      setBuscandoClientes(true)
      try {
        const response = await apiService.buscarClientes(busquedaCliente.trim())
        if (response.success && response.data) {
          setClientesEncontrados(response.data)
        } else {
          setClientesEncontrados([])
        }
      } catch (error) {
        console.error('Error buscando clientes:', error)
        setClientesEncontrados([])
      } finally {
        setBuscandoClientes(false)
      }
    }, 200)

    return () => clearTimeout(timer)
  }, [busquedaCliente])

  const seleccionarCliente = useCallback((cliente: ClienteRecord) => {
    const iva =
      normalizarCondicionIvaCliente(cliente.condicion_iva) || inferirCondicionIva(cliente.dni_cuit)
    setClienteSeleccionado({
      ...cliente,
      direccion: cliente.direccion || '',
      condicion_iva: iva
    })
    setBusquedaCliente(nombreCompletoCliente(cliente))
    setClientesEncontrados([])
    setClienteActivo(0)
    setCrearNuevoCliente(false)
    setClienteCcHabilitado(null)
    setClienteCcScoring(null)
    setClienteCcEstado(null)
  }, [])

  useEffect(() => {
    if (!prefillDesdePresupuesto) return
    const { presupuesto, items } = prefillDesdePresupuesto
    const nro = presupuesto.numero_presupuesto || `#${presupuesto.id}`
    setObservaciones(`Desde presupuesto ${nro}`)
    setItemsVenta(
      items.map((item) => {
        const cantidad = Number(item.cantidad) || 1
        return {
          id_articulo_stock: item.id_articulo_stock ?? undefined,
          codigo_articulo: item.codigo_articulo ?? undefined,
          descripcion: item.descripcion,
          cantidad,
          cantidadTexto: formatCantidadInput(cantidad),
          precio_unitario: Number(item.precio_unitario) || 0,
          descuento: porcentajeDesdeDescuentoPesos(
            Number(item.precio_unitario) || 0,
            cantidad,
            Number(item.descuento) || 0
          ),
          unidad_medida: unidadDesdeDescripcionItem(item.descripcion) || 'u',
          observaciones: item.observaciones ?? undefined
        }
      })
    )
    let cancelled = false
    const ivaDesdePresupuesto =
      normalizarCondicionIvaCliente(prefillDesdePresupuesto.condicion_iva) ||
      inferirCondicionIva(presupuesto.cliente_dni_cuit)
    const cargarCliente = async () => {
      if (presupuesto.id_cliente) {
        const res = await apiService.getClientePorId(presupuesto.id_cliente)
        if (cancelled) return
        if (res.success && res.data) {
          seleccionarCliente({
            ...res.data,
            condicion_iva:
              ivaDesdePresupuesto ||
              normalizarCondicionIvaCliente(res.data.condicion_iva) ||
              inferirCondicionIva(res.data.dni_cuit)
          })
          return
        }
      }
      if (cancelled) return
      const nombre = (presupuesto.cliente_nombre || '').trim()
      setBusquedaCliente(nombre)
      setClienteSeleccionado(null)
      setCrearNuevoCliente(true)
      setNuevoCliente({
        nombre: nombre || 'Consumidor Final',
        dni_cuit: presupuesto.cliente_dni_cuit || '',
        telefono: presupuesto.cliente_telefono || '',
        email: presupuesto.cliente_email || '',
        direccion: presupuesto.cliente_direccion || '',
        condicion_iva: ivaDesdePresupuesto
      })
    }
    void cargarCliente()
    return () => {
      cancelled = true
    }
  }, [prefillDesdePresupuesto, seleccionarCliente])

  // Copia de otra venta: mismas líneas y mismo cliente; el cobro, la fecha y el método de pago se eligen de nuevo.
  useEffect(() => {
    if (!prefillDesdeVenta) return
    setObservaciones(prefillDesdeVenta.observaciones)
    setItemsVenta(
      prefillDesdeVenta.items.map((item) => ({
        id_articulo_stock: item.id_articulo_stock,
        id_articulo_empresa: item.id_articulo_empresa,
        id_articulo_local: item.id_articulo_local,
        codigo_articulo: item.codigo_articulo,
        descripcion: item.descripcion,
        cantidad: item.cantidad,
        cantidadTexto: formatCantidadInput(item.cantidad),
        precio_unitario: item.precio_unitario,
        // el precio de la venta original se respeta: no lo pisa el recargo de lista/prioridad
        precioEditado: true,
        descuento: porcentajeDesdeDescuentoPesos(item.precio_unitario, item.cantidad, item.descuento),
        unidad_medida: unidadDesdeDescripcionItem(item.descripcion) || item.unidad_medida || 'u',
        observaciones: item.observaciones
      }))
    )
    const c = prefillDesdeVenta.cliente
    let cancelled = false
    const cargarCliente = async () => {
      if (c.id_cliente) {
        const res = await apiService.getClientePorId(c.id_cliente)
        if (cancelled) return
        if (res.success && res.data) {
          seleccionarCliente(res.data)
          return
        }
      }
      if (cancelled) return
      setBusquedaCliente(c.nombre)
      setClienteSeleccionado(null)
      setCrearNuevoCliente(true)
      setNuevoCliente({
        nombre: c.nombre || 'Consumidor Final',
        dni_cuit: c.dni_cuit,
        telefono: c.telefono,
        email: c.email,
        direccion: c.direccion,
        condicion_iva: normalizarCondicionIvaCliente(c.condicion_iva) || inferirCondicionIva(c.dni_cuit)
      })
    }
    void cargarCliente()
    return () => {
      cancelled = true
    }
  }, [prefillDesdeVenta, seleccionarCliente])

  const articulosLocal = local?.articulos
  useEffect(() => {
    if (articulosLocal) {
      setCatalogoArticulos(articulosLocal)
      return
    }
    let cancelled = false
    const run = async () => {
      setLoadingCatalogo(true)
      try {
        const response = await apiService.getArticulosEmpresa(undefined, false)
        if (!cancelled && response.success && response.data) {
          setCatalogoArticulos(
            response.data.filter((a) => a.activo && !a.codigo?.startsWith('ART-'))
          )
        }
      } catch (error) {
        console.error('Error cargando lista de precios:', error)
      } finally {
        if (!cancelled) setLoadingCatalogo(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [articulosLocal])

  const categoriasArticulos = useMemo(() => {
    const set = new Set<string>()
    for (const a of catalogoArticulos) {
      if (a.categoria?.trim()) set.add(a.categoria.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [catalogoArticulos])

  const articulosFiltrados = useMemo(() => {
    const q = busquedaArticulo.trim().toLowerCase()
    return catalogoArticulos.filter((a) => {
      if (categoriaArticulo !== 'todas' && (a.categoria || '') !== categoriaArticulo) return false
      if (!q) return true
      const tokens = q.split(/\s+/).filter(Boolean)
      const haystack = [a.nombre, a.codigo, a.descripcion, a.categoria]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return tokens.every((t) => haystack.includes(t))
    })
  }, [catalogoArticulos, busquedaArticulo, categoriaArticulo])

  const recargoPrioridadLabel = useMemo(() => labelRecargoPrioridad(prioridad), [prioridad])

  const precioListaConPrioridad = useCallback(
    (articulo: ArticuloEmpresaRecord) => {
      const base = resolvePrecioLista(articulo, tipoListaPrecio, ajustesPrecios)
      if (base == null) return null
      return aplicarRecargoPrioridad(base, prioridad)
    },
    [tipoListaPrecio, ajustesPrecios, prioridad]
  )

  useEffect(() => {
    if (itemsVenta.length === 0 || catalogoArticulos.length === 0) return
    const lista = tipoListaPrecio
    setItemsVenta((prev) =>
      prev.map((item) => {
        if (!item.id_articulo_empresa) return item
        const art = item.id_articulo_local
          ? articulosLocal?.find((a) => a.id_articulo_local === item.id_articulo_local)
          : catalogoArticulos.find((a) => a.id === item.id_articulo_empresa)
        if (!art) return item
        const precioBase = resolvePrecioLista(art, lista, ajustesPrecios)
        if (precioBase == null) return item
        if (item.precioEditado) return { ...item, precio_lista: lista }
        const precio = aplicarRecargoPrioridad(precioBase, prioridad)
        return { ...item, precio_unitario: precio, precio_lista: lista }
      })
    )
  }, [tipoListaPrecio, prioridad, catalogoArticulos, articulosLocal, ajustesPrecios])

  const moverClienteTeclado = (e: KeyboardEvent<HTMLInputElement>) => {
    if (clienteSeleccionado || clientesEncontrados.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setClienteActivo((i) => Math.min(clientesEncontrados.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setClienteActivo((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const elegido = clientesEncontrados[clienteActivo] ?? clientesEncontrados[0]
      if (elegido) seleccionarCliente(elegido)
    } else if (e.key === 'Escape') {
      setClientesEncontrados([])
    }
  }

  useEffect(() => {
    setClienteActivo(0)
  }, [clientesEncontrados])

  useEffect(() => {
    clienteItemRefs.current[clienteActivo]?.scrollIntoView({ block: 'nearest' })
  }, [clienteActivo, clientesEncontrados])

  const consultarCuentaCorrienteCliente = useCallback(async (idCliente: number) => {
    setValidandoCc(true)
    setClienteCcHabilitado(null)
    setClienteCcScoring(null)
    setClienteCcEstado(null)
    try {
      const [habRes, scoreRes, ccRes] = await Promise.all([
        apiService.clienteHabilitadoCuentaCorriente(idCliente),
        apiService.getScoringResumenCuentaCorriente(idCliente),
        apiService.getCuentaCorrientePorCliente(idCliente)
      ])
      setClienteCcHabilitado(habRes.success ? !!habRes.data : false)
      setClienteCcScoring(scoreRes.success ? scoreRes.data ?? null : null)
      if (ccRes.success && ccRes.data) {
        setClienteCcEstado(normalizeEstadoCc(ccRes.data))
      } else {
        setClienteCcEstado('sin_solicitud')
      }
    } catch (error) {
      console.error('Error consultando cuenta corriente:', error)
      setClienteCcHabilitado(false)
      setClienteCcEstado('sin_solicitud')
    } finally {
      setValidandoCc(false)
    }
  }, [])

  useEffect(() => {
    if (!esCuentaCorriente || !clienteSeleccionado?.id) {
      setClienteCcHabilitado(null)
      setClienteCcScoring(null)
      setClienteCcEstado(null)
      return
    }
    void consultarCuentaCorrienteCliente(clienteSeleccionado.id)
  }, [esCuentaCorriente, clienteSeleccionado?.id, consultarCuentaCorrienteCliente])

  const idLocalDe = (articulo: ArticuloEmpresaRecord): string | undefined =>
    articulosLocal?.find((a) => a.id === articulo.id)?.id_articulo_local
  const estaEnLaVenta = (articulo: ArticuloEmpresaRecord): boolean => {
    const idLocal = idLocalDe(articulo)
    return itemsVenta.some((i) => (idLocal ? i.id_articulo_local === idLocal : i.id_articulo_empresa === articulo.id))
  }

  const agregarArticulo = (articulo: ArticuloEmpresaRecord) => {
    if (estaEnLaVenta(articulo)) {
      alert('Este artículo ya está en la lista')
      return
    }

    const precio = precioListaConPrioridad(articulo)
    if (precio == null) {
      alert(`Este artículo no tiene precio en ${labelListaPrecio(tipoListaPrecio)}.`)
      return
    }

    const stock = articulo.stock_disponible
    const nuevoItem: ItemVenta = {
      id_articulo_empresa: articulo.id,
      id_articulo_local: idLocalDe(articulo),
      id_articulo_stock: articulo.id_articulo_stock ?? undefined,
      codigo_articulo: articulo.codigo || undefined,
      descripcion: descripcionEditableArticulo(articulo),
      cantidad: 1,
      cantidadTexto: '1',
      precio_unitario: precio,
      precio_lista: tipoListaPrecio,
      unidad_medida: normalizarUnidadPrecio(articulo.unidad_medida),
      descuento: 0,
      observaciones:
        stock != null && stock <= 0 && articulo.controla_stock !== false
          ? 'Stock agotado'
          : undefined
    }

    setItemsVenta([...itemsVenta, nuevoItem])
    setBusquedaArticulo('')
  }

  const eliminarItem = (index: number) => {
    setItemsVenta(itemsVenta.filter((_, i) => i !== index))
  }

  const actualizarItem = (index: number, campo: keyof ItemVenta, valor: any) => {
    const nuevosItems = [...itemsVenta]
    nuevosItems[index] = {
      ...nuevosItems[index],
      [campo]: valor,
      ...(campo === 'precio_unitario' ? { precioEditado: true } : {})
    }
    setItemsVenta(nuevosItems)
  }

  const setCantidadItem = (index: number, cantidad: number, texto?: string) => {
    const q = Math.round(cantidad * 1000) / 1000
    setItemsVenta((prev) => {
      const next = [...prev]
      const item = next[index]
      if (!item) return prev
      next[index] = {
        ...item,
        cantidad: q,
        cantidadTexto: texto ?? formatCantidadInput(q)
      }
      return next
    })
  }

  const onCantidadChange = (index: number, raw: string) => {
    const parsed = parseCantidadInput(raw)
    setItemsVenta((prev) => {
      const next = [...prev]
      const item = next[index]
      if (!item) return prev
      next[index] = {
        ...item,
        cantidadTexto: raw,
        cantidad: parsed != null && parsed >= 0 ? parsed : item.cantidad
      }
      return next
    })
  }

  const onCantidadBlur = (index: number) => {
    const item = itemsVenta[index]
    if (!item) return
    const parsed = parseCantidadInput(item.cantidadTexto ?? '')
    const min = cantidadMinimaUnidad(item.unidad_medida)
    const q = parsed != null && parsed > 0 ? Math.round(parsed * 1000) / 1000 : min
    setCantidadItem(index, Math.max(min, q))
  }

  const ajustarCantidad = (index: number, direccion: 1 | -1) => {
    const item = itemsVenta[index]
    if (!item) return
    const step = pasoCantidadUnidad(item.unidad_medida)
    const min = cantidadMinimaUnidad(item.unidad_medida)
    const next = Math.round((item.cantidad + direccion * step) * 1000) / 1000
    setCantidadItem(index, Math.max(min, next))
  }

  const calcularSubtotal = () => {
    return itemsVenta.reduce((sum, item) => {
      return sum + importeLineaVentaPct(item.precio_unitario, item.cantidad, item.descuento)
    }, 0)
  }

  const totalVenta = calcularSubtotal()
  const esMixto = esPagoMixto(condicionVenta)
  const lineasMixto = detallePago.lineas ?? [
    { metodo: 'Efectivo', monto: 0 },
    { metodo: 'Mercado Pago', monto: 0 }
  ]
  const mixtoLineaA = lineasMixto[0] ?? { metodo: 'Efectivo' as const, monto: 0 }
  const mixtoLineaB = lineasMixto[1] ?? {
    metodo: 'Mercado Pago' as VentaPagoLinea['metodo'],
    monto: 0
  }
  const mixtoComboActivo =
    MIXTO_COMBOS.find((c) => c.a === mixtoLineaA.metodo && c.b === mixtoLineaB.metodo) ??
    MIXTO_COMBOS[0]
  const incluyeMp = incluyeMercadoPago(condicionVenta, detallePago)
  const montoMpCobrar = esMercadoPago(condicionVenta)
    ? totalVenta
    : montoLineaMetodo(detallePago, 'Mercado Pago')

  /** Monto que debería figurar en el comprobante (parcial / líneas transferencia-tarjeta / total). */
  const montoEsperadoComprobante = useMemo(() => {
    if (pagoParcialActivo) {
      const n = Number(String(montoCobradoParcial).replace(',', '.'))
      if (Number.isFinite(n) && n > 0) return Math.round(n * 100) / 100
    }
    if (esMixto) {
      const suma =
        montoLineaMetodo(detallePago, 'Transferencia') + montoLineaMetodo(detallePago, 'Tarjeta')
      if (suma > 0) return Math.round(suma * 100) / 100
    }
    return Math.round(totalVenta * 100) / 100
  }, [
    pagoParcialActivo,
    montoCobradoParcial,
    esMixto,
    detallePago,
    totalVenta
  ])

  const comprobanteCorrespondencia = useMemo(() => {
    if (!comprobanteIa) return null
    const leido = montoComprobanteEfectivo(comprobanteIa)
    if (leido <= 0 || montoEsperadoComprobante <= 0) return null
    return evaluarCorrespondenciaComprobante(leido, montoEsperadoComprobante)
  }, [comprobanteIa, montoEsperadoComprobante])

  const leerComprobanteConPlotAi = useCallback(async (file: File) => {
    const reqId = ++comprobanteIaReqRef.current
    setComprobanteIa(null)
    setComprobanteIaTexto('')
    setComprobanteIaError(null)
    if (!isComprobanteAiAvailable()) {
      setComprobanteIaError('RubiaAI no está configurado para leer comprobantes.')
      return
    }
    setComprobanteIaLoading(true)
    try {
      const { parsed, texto } = await extraerComprobantePagoDesdeArchivo(file)
      if (reqId !== comprobanteIaReqRef.current) return
      setComprobanteIa(parsed)
      setComprobanteIaTexto(texto || resumenTextoComprobanteParsed(parsed))
    } catch (e) {
      if (reqId !== comprobanteIaReqRef.current) return
      setComprobanteIaError(e instanceof Error ? e.message : 'No se pudo leer el comprobante')
    } finally {
      if (reqId === comprobanteIaReqRef.current) setComprobanteIaLoading(false)
    }
  }, [])

  const limpiarComprobanteArchivo = useCallback(() => {
    comprobanteIaReqRef.current += 1
    setComprobanteArchivo(null)
    setComprobanteIa(null)
    setComprobanteIaTexto('')
    setComprobanteIaError(null)
    setComprobanteIaLoading(false)
    if (comprobanteInputRef.current) comprobanteInputRef.current.value = ''
  }, [])

  const redondearMonto = (n: number) => Math.max(0, Math.round(n * 100) / 100)

  const textoMontoMixto = (n: number) => (n > 0 ? String(n).replace('.', ',') : '')

  const parseMontoMixto = (raw: string): number | null => {
    const t = raw.trim().replace(/\s/g, '').replace(',', '.')
    if (t === '' || t === '.') return 0
    if (!/^\d*[.,]?\d{0,2}$/.test(raw.trim().replace(/\s/g, ''))) return null
    const n = Number(t)
    return Number.isFinite(n) ? n : null
  }

  const aplicarLineasMixto = (
    lineaA: VentaPagoLinea,
    lineaB: VentaPagoLinea,
    editado: 'a' | 'b' | 'combo'
  ) => {
    let a = { ...lineaA, monto: redondearMonto(Math.max(0, lineaA.monto)) }
    let b = { ...lineaB, monto: redondearMonto(Math.max(0, lineaB.monto)) }
    if (totalVenta > 0 && editado === 'a') {
      b = { ...b, monto: redondearMonto(Math.max(0, totalVenta - a.monto)) }
    } else if (totalVenta > 0 && editado === 'b') {
      a = { ...a, monto: redondearMonto(Math.max(0, totalVenta - b.monto)) }
    } else if (totalVenta > 0 && editado === 'combo') {
      b = { ...b, monto: redondearMonto(Math.max(0, totalVenta - a.monto)) }
    }
    setDetallePago((prev) => ({ ...prev, lineas: [a, b] }))
    if (editado === 'a') setMixtoTextoB(textoMontoMixto(b.monto))
    if (editado === 'b') setMixtoTextoA(textoMontoMixto(a.monto))
    if (editado === 'combo') {
      setMixtoTextoA(textoMontoMixto(a.monto))
      setMixtoTextoB(textoMontoMixto(b.monto))
    }
  }

  const onMontoMixtoChange = (lado: 'a' | 'b', texto: string) => {
    if (lado === 'a') setMixtoTextoA(texto)
    else setMixtoTextoB(texto)
    const n = parseMontoMixto(texto)
    if (n == null) return
    if (lado === 'a') aplicarLineasMixto({ ...mixtoLineaA, monto: n }, mixtoLineaB, 'a')
    else aplicarLineasMixto(mixtoLineaA, { ...mixtoLineaB, monto: n }, 'b')
  }

  useEffect(() => {
    if (!esPagoMixto(condicionVenta) || totalVenta <= 0) return
    const a = detallePago.lineas?.[0]
    const montoA = redondearMonto(Number(a?.monto) || 0)
    const resto = redondearMonto(Math.max(0, totalVenta - montoA))
    setMixtoTextoB(textoMontoMixto(resto))
    setDetallePago((prev) => {
      const lineas = prev.lineas ?? []
      const lineaA = lineas[0] ?? { metodo: 'Efectivo' as const, monto: 0 }
      const lineaB = lineas[1] ?? { metodo: 'Mercado Pago' as VentaPagoLinea['metodo'], monto: 0 }
      if (
        Math.abs((lineaA.monto || 0) - montoA) < 0.009 &&
        Math.abs((lineaB.monto || 0) - resto) < 0.009
      ) {
        return prev
      }
      return {
        ...prev,
        lineas: [
          { ...lineaA, monto: montoA },
          { ...lineaB, monto: resto }
        ]
      }
    })
    // Solo rebalancear si cambia el total de la venta, no al tipear un monto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [condicionVenta, totalVenta])

  const emitirYExportarFacturaMp = useCallback(async (venta: Venta) => {
    setFacturandoAfip(true)
    setEmisionAfip({ etapa: 'comprobante', resultado: null })
    try {
      // Cobro MP confirmado en este mismo flujo: la factura es parte del cobro (sin confirmación extra).
      const resultado = await emitirFacturaDesdeVenta(
        venta,
        (etapa) => {
          setEmisionAfip((prev) => (prev ? { ...prev, etapa } : prev))
        },
        undefined,
        {
          onTipo: (tipo) =>
            setEmisionAfip((prev) => (prev ? { ...prev, letra: letraComprobante(tipo) } : prev))
        }
      )
      setEmisionAfip((prev) => (prev ? { ...prev, etapa: 'cae', resultado } : prev))
      if (resultado.ok && resultado.facturaId) {
        setFacturaEmitidaEnSesion(true)
        try {
          await descargarPdfFacturaAfip(resultado.facturaId, leerDisenoPdfFactura())
        } catch (error) {
          console.error('No se pudo exportar el PDF de la factura MP:', error)
        }
      }
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'No se pudo emitir la factura.'
      setEmisionAfip((prev) => (prev ? { ...prev, resultado: { ok: false, mensaje } } : prev))
    } finally {
      setFacturandoAfip(false)
    }
  }, [])

  const finalizarVentaTrasMp = useCallback(
    async (data: {
      checkoutId: string
      mpPaymentId: string | null
      mpPreferenceId: string | null
      ventaId?: number | null
    }) => {
      const ventaId = data.ventaId ?? mpVentaId
      if (!ventaId) return

      const detalle: VentaDetallePago = {
        ...detallePago,
        mp_checkout_id: data.checkoutId,
        mp_payment_id: data.mpPaymentId ?? undefined,
        mp_preference_id: data.mpPreferenceId ?? undefined
      }

      await apiService.actualizarVenta(ventaId, {
        detalle_pago: detalle,
        estado_pago: 'Pagado',
        mp_payment_id: data.mpPaymentId,
        mp_preference_id: data.mpPreferenceId,
        comprobante_pago_texto: data.mpPaymentId
          ? `Mercado Pago — Pago ${data.mpPaymentId}${
              data.mpPreferenceId ? ` · Checkout ${data.mpPreferenceId}` : ''
            }`
          : undefined
      })

      setShowMpCheckout(false)

      let ventaParaFactura: Venta | null = ventaCreada
        ? { ...ventaCreada, estado_pago: 'Pagado', detalle_pago: detalle }
        : null
      try {
        const ventasResponse = await apiService.obtenerVentas()
        if (ventasResponse.success && ventasResponse.data) {
          const ventaCompleta = ventasResponse.data.find((v) => v.id === ventaId)
          if (ventaCompleta) ventaParaFactura = ventaCompleta
        }
      } catch {
        /* usamos el snapshot local */
      }
      if (ventaParaFactura) {
        setFacturaEmitidaEnSesion(false)
        setVentaCreada(ventaParaFactura)
        setMostrarCartelRealizada(true)
        void emitirYExportarFacturaMp(ventaParaFactura)
      }

      window.dispatchEvent(
        new CustomEvent('venta-creada', {
          detail: { ventaId, numeroVenta: ventaParaFactura?.numero_venta }
        })
      )
    },
    [detallePago, mpVentaId, ventaCreada, emitirYExportarFacturaMp]
  )

  const handleGuardarVenta = async () => {
    if (!clienteSeleccionado && !crearNuevoCliente) {
      alert('Debes seleccionar o crear un cliente')
      return
    }

    if (crearNuevoCliente && !nuevoCliente.nombre.trim()) {
      alert('El nombre del cliente es obligatorio')
      return
    }

    if (itemsVenta.length === 0) {
      alert('Debes agregar al menos un artículo')
      return
    }

    if (itemsVenta.some((item) => !item.descripcion.trim())) {
      alert('Completá la descripción de cada ítem. Eso es lo que figura en la factura.')
      return
    }

    if (itemsVenta.some((item) => !(item.cantidad > 0))) {
      alert('Revisá las cantidades: tienen que ser mayores a 0 (se aceptan decimales, por ejemplo 6,25 m²).')
      return
    }

    const sinStock = articulosLocal?.find(
      (a) => a.controla_stock && itemsVenta.some((i) => i.id_articulo_local === a.id_articulo_local && i.cantidad > (a.stock_disponible ?? 0))
    )
    if (sinStock) {
      alert(`No alcanza el stock de ${sinStock.nombre}: hay ${sinStock.stock_disponible ?? 0}.`)
      return
    }

    const quiereCc = esCuentaCorriente || condicionVenta === 'Cuenta Corriente'
    if (esCuentaCorriente && condicionVenta !== 'Cuenta Corriente') {
      alert('Si marcas Cuenta Corriente, la condición de venta debe ser "Cuenta Corriente"')
      return
    }
    if (quiereCc && crearNuevoCliente) {
      alert(`${MSG_CC_NO_HABILITADA} Primero guardá el cliente y completá el alta.`)
      return
    }
    if (quiereCc && !clienteSeleccionado?.id) {
      alert('Para vender a cuenta corriente hay que elegir un cliente habilitado.')
      return
    }
    if (quiereCc && clienteCcHabilitado === false) {
      alert(MSG_CC_NO_HABILITADA)
      return
    }

    const errDetalle = validarDetallePago(
      condicionVenta,
      configCondiciones,
      detallePago,
      calcularSubtotal()
    )
    if (errDetalle) {
      alert(errDetalle)
      return
    }

    if (
      (condicionVenta === 'Transferencia' ||
        (esMixto && montoLineaMetodo(detallePago, 'Transferencia') > 0)) &&
      configCondiciones.transferencia_requiere_comprobante &&
      !comprobanteArchivo
    ) {
      alert('Adjuntá el comprobante de la transferencia.')
      return
    }

    if (incluyeMp && montoMpCobrar < 1) {
      alert('La parte de Mercado Pago debe ser al menos $1.')
      return
    }

    const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false
    if (offlineNow && local) {
      alert('Sin conexión no se puede vender en el local. Esperá la red.')
      return
    }
    if (offlineNow) {
      const { isPlotLabOfflinePartialEnabled, MSG_SOLO_ONLINE } = await import('../utils/plotLabOffline')
      if (!isPlotLabOfflinePartialEnabled()) {
        alert(MSG_SOLO_ONLINE)
        return
      }
      if (incluyeMp) {
        alert('Sin conexión no se puede cobrar con Mercado Pago. Usá efectivo u otro medio, o esperá la red.')
        return
      }
      if (crearNuevoCliente) {
        alert('Sin conexión no se puede dar de alta un cliente nuevo. Elegí uno existente o esperá la red.')
        return
      }
      if (quiereCc) {
        alert('Sin conexión no se puede vender a cuenta corriente. Usá un cobro simple o esperá la red.')
        return
      }
      if (comprobanteArchivo) {
        alert('Sin conexión no se puede adjuntar comprobante. Quitá el archivo o esperá la red.')
        return
      }
      if (!clienteSeleccionado?.id) {
        alert('Sin conexión necesitás un cliente ya cargado en el sistema.')
        return
      }
    }

    const condicionElegida = crearNuevoCliente
      ? nuevoCliente.condicion_iva
      : normalizarCondicionIvaCliente(clienteSeleccionado?.condicion_iva)
    if ((crearNuevoCliente || clienteSeleccionado) && !condicionElegida) {
      alert(MSG_FALTA_CONDICION_IVA)
      return
    }

    if (faseCobro !== 'revisar') {
      setFaseCobro('revisar')
      return
    }

    setGuardando(true)

    try {
      let clienteFinal: ClienteRecord | null = clienteSeleccionado

      // Crear cliente si es nuevo
      if (crearNuevoCliente && local?.demo) {
        clienteFinal = {
          id: 0,
          nombre: nuevoCliente.nombre.trim(),
          dni_cuit: nuevoCliente.dni_cuit || null,
          telefono: nuevoCliente.telefono || null,
          email: nuevoCliente.email || null,
          direccion: nuevoCliente.direccion || null,
          condicion_iva: nuevoCliente.condicion_iva || null
        } as ClienteRecord
      } else if (crearNuevoCliente) {
        const clienteResponse = await apiService.buscarOCrearCliente({
          nombre: nuevoCliente.nombre,
          dni_cuit: nuevoCliente.dni_cuit || undefined,
          telefono: nuevoCliente.telefono || undefined,
          email: nuevoCliente.email || undefined,
          direccion: nuevoCliente.direccion || undefined,
          condicion_iva: nuevoCliente.condicion_iva
        })

        if (!clienteResponse.success || !clienteResponse.data) {
          throw new Error(clienteResponse.error || 'Error al crear cliente')
        }

        clienteFinal = clienteResponse.data
      }

      if (!clienteFinal) {
        throw new Error('No se pudo obtener el cliente')
      }

      const direccionCliente = (clienteFinal.direccion || '').trim()
      const condicionIvaCliente =
        normalizarCondicionIvaCliente(clienteFinal.condicion_iva) ||
        inferirCondicionIva(clienteFinal.dni_cuit)
      if (clienteFinal.id) {
        const upd = await apiService.actualizarClienteDatos(
          clienteFinal.id,
          {
            direccion: direccionCliente || undefined,
            condicion_iva: condicionIvaCliente || undefined
          },
          usuarioId
        )
        if (upd.success && upd.data) clienteFinal = upd.data
      }

      if (quiereCc) {
        const ccRes = await apiService.clienteHabilitadoCuentaCorriente(clienteFinal.id)
        if (!ccRes.success || !ccRes.data) {
          alert(MSG_CC_NO_HABILITADA)
          setGuardando(false)
          return
        }
      }

      const valorTotal = calcularSubtotal()
      let detallePagoFinal = { ...detallePago }
      if (esMixto) {
        detallePagoFinal = {
          ...detallePagoFinal,
          lineas: lineasPagoConMonto(detallePago)
        }
      }
      if (condicionVenta === 'Efectivo' || (esMixto && montoLineaMetodo(detallePagoFinal, 'Efectivo') > 0)) {
        const parteEfectivo = esMixto ? montoLineaMetodo(detallePagoFinal, 'Efectivo') : valorTotal
        const recibido = Number(detallePagoFinal.monto_recibido) || 0
        detallePagoFinal = {
          ...detallePagoFinal,
          monto_recibido: recibido,
          vuelto: Math.max(0, Math.round((recibido - parteEfectivo) * 100) / 100)
        }
      }
      const detalleResumen = resumenDetallePago(detallePagoFinal)
      const obsBase = observaciones ? `Prioridad: ${prioridad}. ${observaciones}` : `Prioridad: ${prioridad}`
      let observacionesFinal = detalleResumen ? `${obsBase}\nPago: ${detalleResumen}` : obsBase
      if (comprobanteIa && comprobanteCorrespondencia && !comprobanteCorrespondencia.corresponde) {
        const leido = montoComprobanteEfectivo(comprobanteIa)
        const notaPlot = notaDiscrepanciaComprobante(leido, montoEsperadoComprobante)
        if (!observacionesFinal.includes('RubiaAI comprobante: NO CORRESPONDE')) {
          observacionesFinal = `${observacionesFinal}\n${notaPlot}`
        }
      }
      const metodoPagoFinal: MedioPagoCodigo = esMixto ? PAGO_MIXTO : condicionVenta
      const montoParcialNum = Number(String(montoCobradoParcial).replace(',', '.'))
      const esParcialValido =
        pagoParcialActivo &&
        !esCuentaCorriente &&
        !incluyeMp &&
        Number.isFinite(montoParcialNum) &&
        montoParcialNum > 0 &&
        montoParcialNum < valorTotal - 0.009
      if (pagoParcialActivo && !esParcialValido && !esCuentaCorriente && !incluyeMp) {
        alert(
          valorTotal <= 0
            ? 'Agregá ítems antes de marcar pago parcial.'
            : 'Indicá cuánto se cobra ahora (mayor a 0 y menor al total).'
        )
        setGuardando(false)
        return
      }
      const estadoPagoInicial: 'Pendiente' | 'Parcial' | 'Pagado' = esCuentaCorriente
        ? 'Pendiente'
        : incluyeMp
          ? 'Pendiente'
          : esParcialValido
            ? 'Parcial'
            : 'Pagado'

      const ventaInput = {
        cliente_nombre: clienteFinal.nombre,
        cliente_telefono: clienteFinal.telefono || undefined,
        cliente_email: clienteFinal.email || undefined,
        cliente_dni_cuit: clienteFinal.dni_cuit || undefined,
        cliente_empresa: clienteFinal.empresa || undefined,
        cliente_direccion: direccionCliente || undefined,
        valor_total: valorTotal,
        metodo_pago: metodoPagoFinal,
        estado_pago: estadoPagoInicial,
        fecha_venta: fechaVenta,
        id_vendedor: usuarioId,
        nombre_vendedor: usuarioNombre,
        id_cliente: clienteFinal.id || undefined,
        observaciones: observacionesFinal,
        detalle_pago: Object.keys(detallePagoFinal).length ? detallePagoFinal : null
      }
      const itemsInput = itemsVenta.map((item) => ({
        ...(local ? { id_articulo_local: item.id_articulo_local ?? null } : {}),
        id_articulo_stock: item.id_articulo_stock ?? null,
        codigo_articulo: item.codigo_articulo ?? null,
        descripcion: `${item.descripcion.trim() || 'Ítem'} (${etiquetaUnidadCorta(item.unidad_medida)})`,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario,
        descuento: descuentoPesosDesdePct(item.precio_unitario, item.cantidad, item.descuento),
        observaciones: item.observaciones ?? null
      }))
      const stockEmpresa = itemsVenta
        .filter((item) => !item.id_articulo_stock && item.id_articulo_empresa)
        .map((item) => ({
          idArticuloEmpresa: item.id_articulo_empresa as number,
          cantidadVendida: item.cantidad
        }))

      const enqueueVentaOffline = async () => {
        const { syncQueueEnqueue } = await import('../utils/syncQueue')
        await syncQueueEnqueue('venta_rapida', {
          venta: ventaInput,
          items: itemsInput,
          stockEmpresa: stockEmpresa.length ? stockEmpresa : undefined,
          presupuestoId: prefillDesdePresupuesto?.presupuesto.id ?? prefillDesdeVenta?.presupuesto?.id,
          actorId: usuarioId,
          actorNombre: usuarioNombre
        })
        alert('Venta guardada sin conexión · se sincroniza al volver la red')
        onSuccess?.()
        onClose()
      }

      if (!local && typeof navigator !== 'undefined' && navigator.onLine === false) {
        await enqueueVentaOffline()
        return
      }

      // Venta e ítems juntos: si algo falla, no queda una venta a medias con el total cambiado
      let ventaResponse: { success: boolean; error?: string; data?: { id: number; numero_venta: string } }
      try {
        ventaResponse = local
          ? {
              success: true,
              data: await local.vender({
                venta: ventaInput,
                items: itemsInput.map((i) => ({ ...i, id_articulo_local: i.id_articulo_local ?? null })),
                cobrado: esParcialValido ? Math.round(montoParcialNum * 100) / 100 : undefined
              })
            }
          : await apiService.crearVentaConItems({
              venta: ventaInput,
              items: itemsInput
            })
      } catch (netErr) {
        const { isLikelyNetworkError } = await import('../utils/syncQueue')
        if (!local && isLikelyNetworkError(netErr) && !incluyeMp && !quiereCc && !crearNuevoCliente && !comprobanteArchivo) {
          await enqueueVentaOffline()
          return
        }
        throw netErr
      }

      if (!ventaResponse.success || !ventaResponse.data) {
        const { isLikelyNetworkError } = await import('../utils/syncQueue')
        if (
          isLikelyNetworkError(ventaResponse.error) &&
          !incluyeMp &&
          !quiereCc &&
          !crearNuevoCliente &&
          !comprobanteArchivo
        ) {
          await enqueueVentaOffline()
          return
        }
        throw new Error(ventaResponse.error || 'Error al crear venta')
      }

      const ventaData = ventaResponse.data
      // En el local el stock ya lo movió la base junto con la venta.
      for (const item of local ? [] : itemsVenta) {
        if (item.id_articulo_stock) continue
        const idEmpresa = item.id_articulo_empresa
        if (!idEmpresa) continue
        const stockRes = await apiService.descontarStockComercialArticulo({
          idArticuloEmpresa: idEmpresa,
          cantidadVendida: item.cantidad,
          canal: 'mostrador',
          idVenta: ventaData.id,
          numeroReferencia: ventaData.numero_venta,
          permitirStockNegativo: true
        })
        if (!stockRes.success || stockRes.data?.aplicado === false) {
          console.warn(
            'No se descontó stock de',
            item.codigo_articulo || item.descripcion,
            stockRes.error || stockRes.data?.motivo
          )
        }
      }

      if (esCuentaCorriente && clienteFinal.id) {
        void apiService.calcularScoringCuentaCorriente(clienteFinal.id, usuarioId)
      }

      const idPresupuestoVendido = prefillDesdePresupuesto?.presupuesto.id ?? prefillDesdeVenta?.presupuesto?.id
      if (idPresupuestoVendido) {
        const vinculo = await apiService.vincularPresupuestoVentaAVenta(
          idPresupuestoVendido,
          ventaData.id,
          { id: usuarioId, nombre: usuarioNombre }
        )
        if (!vinculo.success) {
          console.warn('No se pudo marcar el presupuesto como convertido:', vinculo.error)
        }
      }

      const ahora = new Date().toISOString()
      const ventaMinima: Venta = {
        id: ventaData.id,
        numero_venta: ventaData.numero_venta,
        id_op: 0,
        numero_op: '',
        cliente_nombre: clienteFinal.nombre,
        cliente_telefono: clienteFinal.telefono || undefined,
        cliente_email: clienteFinal.email || undefined,
        cliente_dni_cuit: clienteFinal.dni_cuit || undefined,
        cliente_empresa: clienteFinal.empresa || undefined,
        cliente_direccion: direccionCliente || undefined,
        id_cliente: clienteFinal.id || undefined,
        valor_total: calcularSubtotal(),
        fecha_venta: fechaVenta,
        estado_pago: estadoPagoInicial,
        metodo_pago: metodoPagoFinal,
        detalle_pago: Object.keys(detallePagoFinal).length ? detallePagoFinal : null,
        id_vendedor: usuarioId,
        nombre_vendedor: usuarioNombre,
        origen: local ? ORIGEN_LOCAL : undefined,
        created_at: ahora,
        updated_at: ahora,
        items: itemsVenta.map((item) => ({
          id: 0,
          id_venta: ventaData.id,
          id_articulo_stock: item.id_articulo_stock ?? undefined,
          codigo_articulo: item.codigo_articulo ?? undefined,
          descripcion: `${item.descripcion.trim() || 'Ítem'} (${etiquetaUnidadCorta(item.unidad_medida)})`,
          cantidad: item.cantidad,
          precio_unitario: item.precio_unitario,
          precio_total: importeLineaVentaPct(item.precio_unitario, item.cantidad, item.descuento),
          descuento: descuentoPesosDesdePct(item.precio_unitario, item.cantidad, item.descuento) || undefined,
          observaciones: item.observaciones ?? undefined,
          created_at: ahora
        }))
      }

      // Los ítems ya se guardaron junto con la venta, y el stock se descontó por ítem

      if (incluyeMp) {
        const cobradoSinMp = Math.max(0, Math.round((valorTotal - montoMpCobrar) * 100) / 100)
        if (cobradoSinMp > 0) {
          await apiService.actualizarVenta(ventaData.id, {
            monto_pagado: cobradoSinMp,
            estado_pago: 'Pendiente'
          })
        }
        setMpVentaId(ventaData.id)
        setVentaCreada({ ...ventaMinima, estado_pago: 'Pendiente' })
        setShowMpCheckout(true)
        setGuardando(false)
        return
      }

      let ventaFinal: Venta = ventaMinima
      if (esParcialValido && local) {
        // El cobro ya quedó anotado con la venta.
        ventaFinal = { ...ventaMinima, estado_pago: 'Parcial', monto_pagado: Math.round(montoParcialNum * 100) / 100 }
      } else if (esParcialValido) {
        const reg = await apiService.registrarCobroVenta({
          id_venta: ventaData.id,
          monto: Math.round(montoParcialNum * 100) / 100,
          fecha_pago: fechaVenta,
          metodo_pago: metodoPagoFinal,
          caja_slug: null,
          usuario_nombre: usuarioNombre,
          observaciones: 'Cobro parcial (venta rápida)'
        })
        if (!reg.success || !reg.data) {
          await apiService.actualizarVenta(ventaData.id, {
            estado_pago: 'Parcial',
            monto_pagado: Math.round(montoParcialNum * 100) / 100
          })
          ventaFinal = {
            ...ventaMinima,
            estado_pago: 'Parcial',
            monto_pagado: Math.round(montoParcialNum * 100) / 100
          }
        } else {
          ventaFinal = {
            ...ventaMinima,
            ...reg.data.venta,
            estado_pago: 'Parcial',
            monto_pagado: Number(reg.data.venta.monto_pagado) || montoParcialNum
          }
        }
        try {
          const { forceResyncVenta } = await import('../features/control-cajas/plotlabVentaCajaSync')
          await forceResyncVenta(ventaFinal, {
            actorId: usuarioId,
            actorNombre: usuarioNombre
          })
        } catch (syncErr) {
          console.warn('Sync caja parcial venta rápida:', syncErr)
        }
      }

      setFacturaEmitidaEnSesion(!!local?.demo)
      setVentaCreada(ventaFinal)
      setMostrarCartelRealizada(true)

      if (comprobanteArchivo) {
        const compResp = await apiService.subirComprobantePagoVenta(ventaData.id, comprobanteArchivo, {
          ia: comprobanteIa,
          texto: comprobanteIaTexto
        })
        if (!compResp.success) {
          alert(
            `La venta se guardó, pero no se pudo adjuntar el comprobante: ${compResp.error || 'Error desconocido'}`
          )
        } else if (compResp.data?.url) {
          setVentaCreada((prev) =>
            prev
              ? {
                  ...prev,
                  comprobante_pago_url: compResp.data!.url,
                  comprobante_pago_ia: comprobanteIa ?? prev.comprobante_pago_ia,
                  comprobante_pago_texto: comprobanteIaTexto || prev.comprobante_pago_texto
                }
              : prev
          )
        }
        limpiarComprobanteArchivo()
      }

      try {
        const ventasResponse = await apiService.obtenerVentas()
        if (ventasResponse.success && ventasResponse.data) {
          const ventaCompleta = ventasResponse.data.find(v => v.id === ventaData.id)
          if (ventaCompleta) setVentaCreada(ventaCompleta)
        }
      } catch (e) {
        console.error('Error obteniendo venta completa:', e)
      }

      window.dispatchEvent(new CustomEvent('venta-creada', { 
        detail: { 
          ventaId: ventaData.id, 
          numeroVenta: ventaData.numero_venta 
        }
      }))
    } catch (error: any) {
      console.error('Error guardando venta:', error)
      alert('Error al guardar venta: ' + error.message)
    } finally {
      setGuardando(false)
    }
  }

  const ventaEsTransferencia = (venta: Venta | null | undefined): boolean => {
    if (!venta) return false
    const metodo = String(venta.metodo_pago || '')
    if (metodo === 'Transferencia') return true
    if (esPagoMixto(metodo) && montoLineaMetodo(venta.detalle_pago, 'Transferencia') > 0) return true
    return false
  }

  const requiereFacturaTransferencia =
    !!ventaCreada &&
    !showMpCheckout &&
    ventaEsTransferencia(ventaCreada) &&
    !facturaEmitidaEnSesion

  const cerrar = async () => {
    // QR / cobro MP abierto sin pago: la venta YA existe (ítems/stock).
    // No anular al cerrar: queda Pendiente para cobrar por transferencia u otro medio / subir comprobante.
    if (showMpCheckout && mpVentaId && ventaCreada?.estado_pago === 'Pendiente') {
      const ok = window.confirm(
        'El pago con Mercado Pago no terminó. La venta queda pendiente (no se anula) para cobrar por otro medio o adjuntar comprobante. ¿Cerrar?'
      )
      if (!ok) return
      setShowMpCheckout(false)
      onSuccess?.()
      onClose()
      return
    }
    if (requiereFacturaTransferencia && mostrarCartelRealizada) {
      alert('Esta venta es por transferencia: emití la Factura AFIP antes de continuar.')
      return
    }
    if (ventaCreada && !showMpCheckout) onSuccess?.()
    onClose()
  }

  const anularVentaMpPendiente = async () => {
    if (!mpVentaId || ventaCreada?.estado_pago !== 'Pendiente') return
    const ok = window.confirm(
      'Esto anula la venta por completo (no solo el cobro MP). ¿Confirmás?'
    )
    if (!ok) return
    setAnulandoMpPendiente(true)
    try {
      await apiService.anularVentaConMotivo(
        mpVentaId,
        'Cobro Mercado Pago no confirmado — anulación manual desde venta rápida',
        { sincronizarCaja: true }
      )
      onClose()
    } catch (e) {
      console.warn('No se pudo anular venta MP pendiente:', e)
      alert('No se pudo anular la venta. Probá de nuevo o anulala desde Ventas.')
    } finally {
      setAnulandoMpPendiente(false)
    }
  }

  useEffect(() => {
    if (!ventaCreada || showMpCheckout) return
    const el = modalContentRef.current
    if (!el) return
    el.scrollTop = 0
    const frame = window.requestAnimationFrame(() => {
      el.scrollTop = 0
    })
    return () => window.cancelAnimationFrame(frame)
  }, [ventaCreada?.id, showMpCheckout])

  return createPortal(
    <div className="venta-rapida-modal-overlay">
      <div
        className={`venta-rapida-modal${uiVariant === 'mostrador' ? ' venta-rapida-modal--mostrador' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="venta-rapida-modal-header">
          <h2>{ventaCreada && !showMpCheckout ? 'Venta realizada' : 'Venta'}</h2>
          <button
            className="btn-close"
            onClick={() => void cerrar()}
            disabled={anulandoMpPendiente}
          >
            ✕
          </button>
        </div>

        {mostrarCartelRealizada && ventaCreada && !showMpCheckout ? (
          (() => {
            const cobroCartel = cobroDesdeVenta(ventaCreada)
            const esParcial = cobroCartel.estado === 'parcial'
            const esCc = cobroCartel.estado === 'cuenta_corriente'
            const esTransfer = ventaEsTransferencia(ventaCreada)
            const exigeFactura = esTransfer && !facturaEmitidaEnSesion
            const cobrado = Number(ventaCreada.monto_pagado) || Number(cobroCartel.monto) || 0
            const falta = Number(cobroCartel.saldo) || 0
            const total = Number(ventaCreada.valor_total) || 0
            return (
              <div
                className="venta-realizada-cartel"
                role="alertdialog"
                aria-label={
                  exigeFactura
                    ? 'Transferencia: emití Factura AFIP'
                    : esParcial
                      ? 'Cobro parcial'
                      : 'Venta realizada'
                }
              >
                <div
                  className={`venta-realizada-cartel-box${
                    esParcial ? ' venta-realizada-cartel-box--parcial' : ''
                  }${exigeFactura ? ' venta-realizada-cartel-box--facturar' : ''}`}
                >
                  <p className="venta-realizada-cartel-texto">
                    {exigeFactura
                      ? 'Emití Factura AFIP'
                      : esParcial
                        ? 'Cobro parcial'
                        : esCc
                          ? 'Venta en cuenta corriente'
                          : 'Venta realizada'}
                  </p>
                  <p className="venta-realizada-cartel-hint">
                    Nº {ventaCreada.numero_venta}
                    {ventaCreada.metodo_pago ? ` · ${ventaCreada.metodo_pago}` : ''}
                  </p>
                  {esParcial ? (
                    <div className="venta-realizada-cartel-montos">
                      <div className="venta-realizada-cartel-monto venta-realizada-cartel-monto--ok">
                        <span>En caja</span>
                        <strong>$ {formatArs(cobrado > 0 ? cobrado : total)}</strong>
                      </div>
                      <div className="venta-realizada-cartel-monto venta-realizada-cartel-monto--falta">
                        <span>Falta</span>
                        <strong>$ {formatArs(falta)}</strong>
                      </div>
                    </div>
                  ) : (
                    <p className="venta-realizada-cartel-hint">
                      {`$ ${formatArs(total)}`}
                      {esCc ? ' · queda a crédito' : ' · ya suma en caja'}
                    </p>
                  )}
                  {exigeFactura ? (
                    <p className="venta-realizada-cartel-hint">
                      Cobro por transferencia: emití la Factura AFIP para poder continuar.
                    </p>
                  ) : !esCc ? (
                    <p className="venta-realizada-cartel-hint">
                      {esParcial
                        ? 'Lo cobrado ya suma en el circuito de caja; el saldo queda pendiente.'
                        : 'Ya suma en el circuito de caja del día.'}
                    </p>
                  ) : null}
                  {exigeFactura ? (
                    <div className="venta-realizada-cartel-acciones">
                      <button
                        type="button"
                        className="venta-realizada-cartel-btn venta-realizada-cartel-btn--afip"
                        disabled={facturandoAfip}
                        onClick={() => {
                          if (facturandoAfip) return
                          void emitirYExportarFacturaMp(ventaCreada)
                        }}
                      >
                        {facturandoAfip ? 'Emitiendo…' : 'Factura AFIP'}
                      </button>
                      <button
                        type="button"
                        className="venta-realizada-cartel-btn venta-realizada-cartel-btn--disabled"
                        disabled
                        title="Emití la Factura AFIP para continuar"
                      >
                        Continuar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="venta-realizada-cartel-btn"
                      onClick={() => setMostrarCartelRealizada(false)}
                    >
                      Continuar
                    </button>
                  )}
                </div>
              </div>
            )
          })()
        ) : null}

        {ventaCreada && !showMpCheckout && (
          (() => {
            const cobroBan = cobroDesdeVenta(ventaCreada)
            const esParcial = cobroBan.estado === 'parcial'
            const falta = Number(cobroBan.saldo) || 0
            const cobrado = Number(ventaCreada.monto_pagado) || Number(cobroBan.monto) || 0
            return (
              <div
                className={`venta-realizada-banner${esParcial ? ' venta-realizada-banner--parcial' : ''}`}
              >
                <span>
                  {esParcial ? 'Cobro parcial' : 'Venta realizada'} — Nº {ventaCreada.numero_venta}
                  {ventaCreada.numero_op ? ` • OP: ${ventaCreada.numero_op}` : ''}
                </span>
                {esParcial ? (
                  <span className="venta-realizada-banner-montos">
                    <span className="venta-realizada-banner-ok">
                      En caja $ {formatArs(cobrado)}
                    </span>
                    <span className="venta-realizada-banner-falta">
                      Falta $ {formatArs(falta)}
                    </span>
                  </span>
                ) : null}
              </div>
            )
          })()
        )}

        <div className="venta-rapida-modal-content" ref={modalContentRef}>
          {ventaCreada && !showMpCheckout && (
            <VentaOpSimplificada
              venta={ventaCreada}
              creadorNombre={usuarioNombre}
              observaciones={observaciones}
              onCreated={(numeroOp, ordenId) => {
                setVentaCreada((prev) =>
                  prev ? { ...prev, numero_op: numeroOp, id_op: ordenId } : prev
                )
              }}
            />
          )}
          <div hidden={!!(ventaCreada && !showMpCheckout)}>
          <div className="form-group">
            <label>Vendedor</label>
            <input
              type="text"
              value={usuarioNombre}
              disabled
              className="form-input"
            />
          </div>

          {/* Buscador de Cliente */}
          <div className="form-group form-group--cliente">
            <div className="form-group-label-row">
              <label>Cliente *</label>
              {!clienteSeleccionado && !crearNuevoCliente && (
                <button
                  type="button"
                  className="btn-link btn-link-inline"
                  onClick={() => {
                    setCrearNuevoCliente(true)
                    setClientesEncontrados([])
                    setBusquedaCliente('')
                  }}
                >
                  ➕ Crear nuevo
                </button>
              )}
            </div>
            {!crearNuevoCliente && (
              <div className={`cliente-search-container${clienteSeleccionado ? ' cliente-search-container--selected' : ''}`}>
                <input
                  type="text"
                  className="form-input form-input--search"
                  placeholder="Nombre, apellido, DNI, teléfono o empresa…"
                  value={busquedaCliente}
                  onChange={(e) => {
                    setBusquedaCliente(e.target.value)
                    setClienteSeleccionado(null)
                    setClienteActivo(0)
                  }}
                  onKeyDown={moverClienteTeclado}
                  readOnly={!!clienteSeleccionado}
                  autoComplete="off"
                  spellCheck={false}
                />
                {buscandoClientes && !clienteSeleccionado && (
                  <span className="loading-spinner" aria-hidden>⏳</span>
                )}

                {clientesEncontrados.length > 0 && !clienteSeleccionado && (
                  <div className="dropdown-results dropdown-results--cliente" role="listbox">
                    {clientesEncontrados.map((cliente, index) => (
                      <div
                        key={cliente.id}
                        ref={(node) => {
                          clienteItemRefs.current[index] = node
                        }}
                        role="option"
                        aria-selected={index === clienteActivo}
                        className={`dropdown-item${index === clienteActivo ? ' is-active' : ''}`}
                        onMouseEnter={() => setClienteActivo(index)}
                        onClick={() => seleccionarCliente(cliente)}
                      >
                        <strong>{nombreCompletoCliente(cliente)}</strong>
                        {cliente.empresa && (
                          <span className="dropdown-subtext">🏢 {cliente.empresa}</span>
                        )}
                        {cliente.dni_cuit && (
                          <span className="dropdown-subtext">🪪 {cliente.dni_cuit}</span>
                        )}
                        {cliente.telefono && (
                          <span className="dropdown-subtext">📞 {cliente.telefono}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Formulario para nuevo cliente */}
            {crearNuevoCliente && (
              <div className="nuevo-cliente-form">
                <input
                  type="text"
                  className="form-input"
                  placeholder="Nombre *"
                  value={nuevoCliente.nombre}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })}
                />
                <input
                  type="text"
                  className="form-input"
                  placeholder="DNI/CUIT"
                  value={nuevoCliente.dni_cuit}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, dni_cuit: e.target.value })}
                />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Teléfono"
                  value={nuevoCliente.telefono}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })}
                />
                <input
                  type="email"
                  className="form-input"
                  placeholder="Email"
                  value={nuevoCliente.email}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, email: e.target.value })}
                />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Dirección"
                  value={nuevoCliente.direccion}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })}
                />
                <label className="nuevo-cliente-iva">
                  Condición de IVA *
                  <select
                    className="form-select"
                    value={nuevoCliente.condicion_iva}
                    onChange={(e) =>
                      setNuevoCliente({
                        ...nuevoCliente,
                        condicion_iva: e.target.value as CondicionIvaCliente | ''
                      })
                    }
                  >
                    <option value="">Elegir…</option>
                    {CONDICIONES_IVA_CLIENTE.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setCrearNuevoCliente(false)
                    setNuevoCliente({
                      nombre: '',
                      dni_cuit: '',
                      telefono: '',
                      email: '',
                      direccion: '',
                      condicion_iva: 'Consumidor Final'
                    })
                  }}
                >
                  Cancelar
                </button>
              </div>
            )}

            {clienteSeleccionado && (
              <>
              <div className="cliente-seleccionado">
                <div className="cliente-seleccionado__texto">
                  <strong>✓ {nombreCompletoCliente(clienteSeleccionado)}</strong>
                  {clienteSeleccionado.dni_cuit && (
                    <span className="cliente-seleccionado__meta">{clienteSeleccionado.dni_cuit}</span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => {
                    setClienteSeleccionado(null)
                    setBusquedaCliente('')
                    setClientesEncontrados([])
                  }}
                >
                  Cambiar
                </button>
              </div>
              <div className="cliente-afip-fields">
                <label>
                  Domicilio
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Domicilio para la factura"
                    value={clienteSeleccionado.direccion || ''}
                    onChange={(e) =>
                      setClienteSeleccionado((prev) =>
                        prev ? { ...prev, direccion: e.target.value } : prev
                      )
                    }
                  />
                </label>
                <label>
                  Condición AFIP
                  <select
                    className="form-select"
                    value={
                      normalizarCondicionIvaCliente(clienteSeleccionado.condicion_iva) || ''
                    }
                    onChange={(e) =>
                      setClienteSeleccionado((prev) =>
                        prev
                          ? { ...prev, condicion_iva: (e.target.value || null) as CondicionIvaCliente | null }
                          : prev
                      )
                    }
                  >
                    <option value="">Elegir…</option>
                    {CONDICIONES_IVA_CLIENTE.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              </>
            )}
          </div>

          {/* Prioridad */}
          <div className="form-group">
            <label>Prioridad *</label>
            <select
              className="form-select"
              value={prioridad}
              onChange={(e) => setPrioridad(e.target.value as PrioridadVentaRapida)}
            >
              <option value="Baja">Baja</option>
              <option value="Normal">Normal</option>
              <option value="Alta">Alta (+10%)</option>
              <option value="Urgente">Urgente (+45%)</option>
            </select>
            {recargoPrioridadLabel ? (
              <p className="form-hint-comprobante venta-prioridad-hint">
                Los precios de la lista y los ítems ya cargados incluyen <strong>{recargoPrioridadLabel}</strong>.
              </p>
            ) : (
              <p className="form-hint-comprobante venta-prioridad-hint">
                Prioridad Baja o Normal: sin recargo sobre el precio de lista.
              </p>
            )}
          </div>

          {/* Lista de precios / artículos */}
          <div className="form-group form-group--lista-precios">
            <div className="form-group-label-row">
              <label>Lista de precios</label>
              <span className="venta-rapida-lista-badge venta-rapida-lista-badge--inline">
                {local ? 'Equipamiento' : labelListaPrecio(tipoListaPrecio)}
              </span>
            </div>
            <p className="form-hint-comprobante venta-lista-hint">
              {local ? (
                'Precios finales del local.'
              ) : (
                <>
                  {tipoListaPrecio === 'lista_1'
                    ? 'Efectivo, transferencia, tarjeta y otros medios usan Lista 1.'
                    : 'Cuenta corriente usa Lista 2.'}{' '}
                  Precios con <strong>{labelAjustesPreciosActivos(ajustesPrecios)}</strong>.
                </>
              )}
              {recargoPrioridadLabel ? (
                <>
                  {' '}
                  <strong>{recargoPrioridadLabel}</strong> incluido en los precios mostrados.
                </>
              ) : null}
            </p>
            <div className="lista-precios-filtros">
              <input
                type="text"
                className="form-input form-input--search"
                placeholder="Buscar por código, nombre o rubro…"
                value={busquedaArticulo}
                onChange={(e) => setBusquedaArticulo(e.target.value)}
                autoComplete="off"
              />
              {categoriasArticulos.length > 0 && (
                <select
                  className="form-select lista-precios-categoria"
                  value={categoriaArticulo}
                  onChange={(e) => setCategoriaArticulo(e.target.value)}
                >
                  <option value="todas">Todos los rubros</option>
                  {categoriasArticulos.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="lista-precios-panel">
              {loadingCatalogo ? (
                <p className="lista-precios-empty">Cargando catálogo…</p>
              ) : articulosFiltrados.length === 0 ? (
                <p className="lista-precios-empty">
                  {busquedaArticulo.trim() || categoriaArticulo !== 'todas'
                    ? 'Sin resultados. Probá con otras palabras o rubro.'
                    : 'No hay artículos en la lista de precios.'}
                </p>
              ) : (
                <div className="lista-precios-scroll">
                  {articulosFiltrados.slice(0, 80).map((articulo) => {
                    const precio = precioListaConPrioridad(articulo)
                    const yaAgregado = estaEnLaVenta(articulo)
                    const nombreVisible = descripcionEditableArticulo(articulo) || articulo.nombre
                    const descCatalogo = articulo.descripcion?.trim() || ''
                    return (
                      <button
                        key={articulo.id}
                        type="button"
                        className={`lista-precios-row${yaAgregado ? ' lista-precios-row--added' : ''}`}
                        disabled={precio == null || yaAgregado}
                        onClick={() => agregarArticulo(articulo)}
                      >
                        <span className="lista-precios-row__codigo" title={articulo.codigo}>
                          {articulo.codigo}
                        </span>
                        <span
                          className="lista-precios-row__nombre"
                          title={descCatalogo || nombreVisible}
                        >
                          <span className="lista-precios-row__icon" aria-hidden>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M8 3h6l5 5v13a1.2 1.2 0 0 1-1.2 1.2H8.2A1.2 1.2 0 0 1 7 21V4.2A1.2 1.2 0 0 1 8.2 3z" />
                              <path d="M14 3v5.2H20" />
                              <path d="M9.5 13h5.5M9.5 16.5h5.5" />
                            </svg>
                          </span>
                          <span className="lista-precios-row__nombre-wrap">
                            <span className="lista-precios-row__nombre-text">{nombreVisible}</span>
                            {descCatalogo &&
                            descCatalogo !== nombreVisible &&
                            !/\(\s*no usar\s*\)/i.test(descCatalogo) ? (
                              <span className="lista-precios-row__desc">{descCatalogo}</span>
                            ) : null}
                          </span>
                        </span>
                        <span className="lista-precios-row__precio">
                          {precio != null
                            ? `$${formatArs(precio)} / ${etiquetaUnidadCorta(articulo.unidad_medida)}`
                            : '—'}
                        </span>
                      </button>
                    )
                  })}
                  {articulosFiltrados.length > 80 && (
                    <p className="lista-precios-more">
                      Mostrando 80 de {articulosFiltrados.length}. Acotá la búsqueda para ver más.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Items de venta (se muestran al agregar desde la lista) */}
          {itemsVenta.length > 0 && (
            <div className="items-venta-section">
              <h3>Items de Venta</h3>
              <div className="items-list">
                {itemsVenta.map((item, index) => (
                  <div key={index} className="item-card">
                    <div className="item-header">
                      <label className="item-desc-label">
                        Descripción
                        <input
                          type="text"
                          className="form-input item-desc-input"
                          value={item.descripcion}
                          placeholder="Escribí la descripción que va a la factura"
                          onChange={(e) => actualizarItem(index, 'descripcion', e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn-remove"
                        onClick={() => eliminarItem(index)}
                      >
                        ✕
                      </button>
                    </div>
                    {item.codigo_articulo && (
                      <div className="item-info">Código: {item.codigo_articulo}</div>
                    )}
                    <div className="item-controls">
                      <div className="item-control item-control--cantidad">
                        <label>{etiquetaCantidadUnidad(item.unidad_medida)}</label>
                        <div className="item-cantidad-row">
                          <button
                            type="button"
                            className="item-cantidad-btn"
                            onClick={() => ajustarCantidad(index, -1)}
                            aria-label="Quitar"
                          >
                            −
                          </button>
                          <input
                            type="text"
                            inputMode="decimal"
                            className="form-input-small item-cantidad-input"
                            value={item.cantidadTexto ?? formatCantidadInput(item.cantidad)}
                            onChange={(e) => onCantidadChange(index, e.target.value)}
                            onBlur={() => onCantidadBlur(index)}
                          />
                          <button
                            type="button"
                            className="item-cantidad-btn"
                            onClick={() => ajustarCantidad(index, 1)}
                            aria-label="Agregar"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div className="item-control item-control--precio">
                        <label>
                          Precio / {etiquetaUnidadCorta(item.unidad_medida)}{' '}
                          {item.precio_lista && !local && (
                            <span className="item-precio-lista-tag">
                              {item.precio_lista === 'lista_1' ? 'L1' : 'L2'}
                            </span>
                          )}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="form-input-small item-precio-input"
                          value={item.precio_unitario || ''}
                          title="Precio por unidad. Este valor es el que va a la factura."
                          onChange={(e) =>
                            actualizarItem(
                              index,
                              'precio_unitario',
                              e.target.value.trim() === '' ? 0 : parseFloat(e.target.value) || 0
                            )
                          }
                        />
                      </div>
                      <div className="item-control item-control--descuento">
                        <label>Desc. %</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          className="form-input-small"
                          value={item.descuento > 0 ? item.descuento : ''}
                          onChange={(e) =>
                            actualizarItem(
                              index,
                              'descuento',
                              e.target.value.trim() === '' ? 0 : clampDescuentoPct(parseFloat(e.target.value) || 0)
                            )
                          }
                        />
                      </div>
                      <div className="item-control item-control--subtotal">
                        <label>Subtotal</label>
                        <div className="item-subtotal-box">
                          ${formatArs(importeLineaVentaPct(item.precio_unitario, item.cantidad, item.descuento))}
                        </div>
                      </div>
                    </div>
                    <p className="item-precio-calc">
                      {formatCantidadInput(item.cantidad)} {etiquetaUnidadCorta(item.unidad_medida)} × $
                      {formatArs(item.precio_unitario)} / {etiquetaUnidadCorta(item.unidad_medida)}
                      {item.descuento > 0
                        ? ` − ${item.descuento}% (−$${formatArs(descuentoPesosDesdePct(item.precio_unitario, item.cantidad, item.descuento))})`
                        : ''}
                    </p>
                    {item.observaciones && (
                      <div className="item-warning">⚠️ {item.observaciones}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Totales */}
          {itemsVenta.length > 0 && (
            <div className="totales-section">
              <div className="total-line">
                <span>Subtotal:</span>
                <span>${formatArs(calcularSubtotal())}</span>
              </div>
              <div className="total-line total-line--lista">
                <span>Lista aplicada:</span>
                <span>{local ? 'Equipamiento' : labelListaPrecio(tipoListaPrecio)}</span>
              </div>
              {recargoPrioridadLabel ? (
                <div className="total-line total-line--lista">
                  <span>Recargo prioridad:</span>
                  <span>{recargoPrioridadLabel}</span>
                </div>
              ) : null}
              <div className="total-line total-final">
                <span><strong>Total:</strong></span>
                <span><strong>${formatArs(calcularSubtotal())}</strong></span>
              </div>
            </div>
          )}

          {/* Observaciones */}
          <div className="form-group">
            <label>Observaciones</label>
            <textarea
              className="form-textarea"
              rows={3}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Observaciones adicionales..."
            />
          </div>

          {/* Condición de Venta */}
          <div className="form-group">
            <label>Condición de Venta *</label>
            <select
              className="form-select"
              value={condicionVenta}
              disabled={showMpCheckout}
              onChange={(e) => {
                const valor = e.target.value as MedioPagoCodigo
                setCondicionVenta(valor)
                setFaseCobro('editar')
                if (valor === PAGO_MIXTO) {
                  const total = calcularSubtotal()
                  setMixtoTextoA('')
                  setMixtoTextoB(total > 0 ? String(total).replace('.', ',') : '')
                  setDetallePago({
                    lineas: [
                      { metodo: 'Efectivo', monto: 0 },
                      { metodo: 'Mercado Pago', monto: Math.max(0, Math.round(total * 100) / 100) }
                    ]
                  })
                } else if (valor === 'Cheque') {
                  const total = calcularSubtotal()
                  setDetallePago(total > 0 ? { monto_cheque: total } : {})
                } else if (valor === 'Efectivo') {
                  setDetallePago({})
                } else {
                  setDetallePago({})
                }
                if (valor === 'Cuenta Corriente') {
                  setEsCuentaCorriente(true)
                  setPagoParcialActivo(false)
                  setMontoCobradoParcial('')
                } else if (esCuentaCorriente) {
                  setEsCuentaCorriente(false)
                  setClienteCcHabilitado(null)
                  setClienteCcScoring(null)
                  setClienteCcEstado(null)
                }
              }}
            >
              {mediosActivos.map((m) => (
                <option key={m.codigo} value={m.codigo}>
                  {m.label}
                </option>
              ))}
              {!mediosActivos.some((m) => m.codigo === PAGO_MIXTO) ? (
                <option value={PAGO_MIXTO}>Pago mixto</option>
              ) : null}
            </select>
            <p className="form-hint-comprobante">
              {incluyeMp
                ? 'Revisá el cobro y confirmá. Recién ahí se genera el QR. La factura AFIP la emitís después, si hace falta.'
                : 'Revisá el cobro y confirmá. La factura la armás después, si hace falta.'}
            </p>

            {!esCuentaCorriente && !incluyeMp ? (
              <div className="venta-rapida-parcial">
                <label className="venta-rapida-parcial__label" htmlFor="venta-rapida-parcial-modo">
                  Cobro
                </label>
                <select
                  id="venta-rapida-parcial-modo"
                  className="form-select"
                  value={pagoParcialActivo ? 'parcial' : 'total'}
                  disabled={showMpCheckout}
                  onChange={(e) => {
                    const parcial = e.target.value === 'parcial'
                    setPagoParcialActivo(parcial)
                    setFaseCobro('editar')
                    if (!parcial) setMontoCobradoParcial('')
                  }}
                >
                  <option value="total">Total</option>
                  <option value="parcial">Pago parcial (seña / anticipo)</option>
                </select>
                {pagoParcialActivo ? (
                  <>
                    <p className="form-hint-comprobante">
                      Indicá cuánto cobra ahora; el saldo queda marcado en la OP.
                    </p>
                    <div className="venta-rapida-parcial__body">
                      <label className="venta-rapida-parcial__monto">
                        <span>Cobra ahora</span>
                        <div className="venta-rapida-parcial__monto-wrap">
                          <span className="venta-rapida-parcial__currency">$</span>
                          <input
                            type="number"
                            className="form-input venta-rapida-parcial__input"
                            inputMode="decimal"
                            min={0}
                            step="0.01"
                            value={montoCobradoParcial}
                            disabled={showMpCheckout}
                            placeholder="0,00"
                            onChange={(e) => setMontoCobradoParcial(e.target.value)}
                          />
                        </div>
                      </label>
                      {(() => {
                        const total = calcularSubtotal()
                        const cobrado = Number(String(montoCobradoParcial).replace(',', '.')) || 0
                        const falta = Math.max(0, Math.round((total - cobrado) * 100) / 100)
                        return (
                          <div className="venta-rapida-parcial__resumen" aria-live="polite">
                            <div className="venta-rapida-parcial__chip">
                              <span>Total</span>
                              <strong>$ {formatArs(total)}</strong>
                            </div>
                            <div className="venta-rapida-parcial__chip venta-rapida-parcial__chip--ok">
                              <span>Cobra</span>
                              <strong>$ {formatArs(cobrado)}</strong>
                            </div>
                            <div className="venta-rapida-parcial__chip venta-rapida-parcial__chip--falta">
                              <span>Falta</span>
                              <strong>$ {formatArs(falta)}</strong>
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>


          {esMixto ? (
            <div className="venta-pago-mixto">
              <p className="venta-pago-mixto__title">Pago mixto</p>
              <p className="venta-pago-mixto__hint">
                Elegí la combinación y cargá un monto: el otro se completa solo. Ejemplos: $10.000
                efectivo + resto Mercado Pago · $5.000 efectivo + tarjeta · tarjeta + transferencia.
              </p>
              <p className="venta-pago-mixto__combo-label">Combinaciones</p>
              <div className="venta-pago-mixto__combos">
                {MIXTO_COMBOS.map((combo) => (
                  <button
                    key={combo.label}
                    type="button"
                    className={`venta-pago-mixto__combo${
                      mixtoComboActivo.a === combo.a && mixtoComboActivo.b === combo.b ? ' is-on' : ''
                    }`}
                    disabled={showMpCheckout}
                    onClick={() => {
                      aplicarLineasMixto(
                        { metodo: combo.a, monto: mixtoLineaA.monto || 0 },
                        { metodo: combo.b, monto: mixtoLineaB.monto || 0 },
                        'combo'
                      )
                    }}
                  >
                    {combo.label}
                  </button>
                ))}
              </div>
              <div className="venta-pago-mixto__parts">
                <div className="venta-pago-mixto__part">
                  <label htmlFor="mixto-efectivo">{mixtoLineaA.metodo}</label>
                  <input
                    id="mixto-efectivo"
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0,00"
                    disabled={showMpCheckout}
                    value={mixtoTextoA}
                    onChange={(e) => onMontoMixtoChange('a', e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                  />
                </div>
                <div className="venta-pago-mixto__part venta-pago-mixto__part--otro">
                  <label htmlFor="mixto-otro">{mixtoLineaB.metodo}</label>
                  <input
                    id="mixto-otro"
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Resto"
                    disabled={showMpCheckout}
                    value={mixtoTextoB}
                    onChange={(e) => onMontoMixtoChange('b', e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                  />
                  <span className="venta-pago-mixto__part-note">Se completa solo con el resto del total</span>
                </div>
              </div>
              <div className="venta-pago-mixto__foot">
                <span
                  className={`venta-pago-mixto__suma${
                    Math.abs(sumaLineasPago(detallePago) - totalVenta) > 0.02 ? ' is-off' : ' is-ok'
                  }`}
                >
                  Suma ${formatArs(sumaLineasPago(detallePago))} / Total ${formatArs(totalVenta)}
                </span>
              </div>
            </div>
          ) : null}

          {esMixto ? (
            <>
              {montoLineaMetodo(detallePago, 'Efectivo') > 0 ? (
                <VentaCondicionPagoFields
                  condicion="Efectivo"
                  config={configCondiciones}
                  detalle={detallePago}
                  cuentasBancarias={cuentasBancarias}
                  onChange={setDetallePago}
                  montoVenta={montoLineaMetodo(detallePago, 'Efectivo')}
                />
              ) : null}
              {montoLineaMetodo(detallePago, 'Transferencia') > 0 ? (
                <VentaCondicionPagoFields
                  condicion="Transferencia"
                  config={configCondiciones}
                  detalle={detallePago}
                  cuentasBancarias={cuentasBancarias}
                  onChange={setDetallePago}
                  montoVenta={montoLineaMetodo(detallePago, 'Transferencia')}
                />
              ) : null}
              {montoLineaMetodo(detallePago, 'Cheque') > 0 ? (
                <VentaCondicionPagoFields
                  condicion="Cheque"
                  config={configCondiciones}
                  detalle={detallePago}
                  cuentasBancarias={cuentasBancarias}
                  onChange={setDetallePago}
                  montoVenta={montoLineaMetodo(detallePago, 'Cheque')}
                />
              ) : null}
              {montoMpCobrar > 0 ? (
                <VentaCondicionPagoFields
                  condicion="Mercado Pago"
                  config={configCondiciones}
                  detalle={detallePago}
                  cuentasBancarias={cuentasBancarias}
                  onChange={setDetallePago}
                  montoVenta={montoMpCobrar}
                  mensajeMercadoPago={`Mercado Pago cobra $${formatArs(montoMpCobrar)} después de revisar y confirmar.`}
                />
              ) : null}
            </>
          ) : (
            <VentaCondicionPagoFields
              condicion={condicionVenta}
              config={configCondiciones}
              detalle={detallePago}
              cuentasBancarias={cuentasBancarias}
              onChange={setDetallePago}
              montoVenta={totalVenta}
            />
          )}

          {faseCobro === 'revisar' && !showMpCheckout ? (
            <div className="venta-rapida-revision">
              <p className="venta-rapida-revision__kicker">Revisá antes de confirmar</p>
              <strong className="venta-rapida-revision__total">${formatArs(totalVenta)}</strong>
              <ul className="venta-rapida-revision__list">
                {(esMixto ? lineasPagoConMonto(detallePago) : [{ metodo: condicionVenta, monto: totalVenta }]).map(
                  (l, i) => (
                    <li key={`${l.metodo}-${i}`}>
                      <span>{l.metodo}</span>
                      <b>${formatArs(l.monto)}</b>
                    </li>
                  )
                )}
              </ul>
              <p className="venta-rapida-revision__note">
                {incluyeMp
                  ? `El QR de Mercado Pago se genera ahora por $${formatArs(montoMpCobrar)}. Podés volver y editar si algo no cierra.`
                  : 'Si está bien, confirmá. Si no, volvé y editá el cobro.'}
              </p>
              <div className="venta-rapida-revision__actions">
                <button
                  type="button"
                  className="venta-rapida-revision__back"
                  onClick={() => setFaseCobro('editar')}
                >
                  ← Volver a editar
                </button>
                <button
                  type="button"
                  className="venta-rapida-revision__confirm"
                  onClick={() => void handleGuardarVenta()}
                  disabled={
                    guardando ||
                    itemsVenta.length === 0 ||
                    ((esCuentaCorriente || condicionVenta === 'Cuenta Corriente') &&
                      clienteCcHabilitado !== true)
                  }
                >
                  {guardando
                    ? 'Guardando…'
                    : incluyeMp
                      ? 'Confirmar y generar QR'
                      : 'Confirmar venta'}
                </button>
              </div>
            </div>
          ) : null}

          {showMpCheckout && mpVentaId ? (
            <div className="venta-rapida-mp-panel">
              <MercadoPagoCheckoutPanel
                tipo="venta"
                payload={{ venta_id: mpVentaId }}
                amountHint={montoMpCobrar || totalVenta}
                title="Cobrar con Mercado Pago"
                note={
                  esMixto
                    ? `Solo la parte de Mercado Pago: ${new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(montoMpCobrar)}. El resto ya quedó cargado en el desglose.`
                    : 'Escaneá el QR con la app de Mercado Pago. Al confirmarse el pago la venta queda registrada y guardamos el comprobante.'
                }
                onPaid={(data) => void finalizarVentaTrasMp(data)}
              />
              <p className="venta-rapida-mp-panel__hint">
                Si cobrás por transferencia u otro medio, cerrá el modal: la venta queda pendiente y podés
                subir el comprobante desde Ventas. Anular solo si la venta no corresponde.
              </p>
              <button
                type="button"
                className="btn-secondary venta-rapida-mp-panel__anular"
                disabled={anulandoMpPendiente}
                onClick={() => void anularVentaMpPendiente()}
              >
                {anulandoMpPendiente ? 'Anulando…' : 'Anular esta venta'}
              </button>
            </div>
          ) : null}

          {/* Checkbox Cuenta Corriente */}
          <div className="form-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={esCuentaCorriente}
                onChange={(e) => {
                  const checked = e.target.checked
                  setEsCuentaCorriente(checked)
                  if (checked) {
                    setCondicionVenta('Cuenta Corriente')
                    if (clienteSeleccionado?.id) {
                      void consultarCuentaCorrienteCliente(clienteSeleccionado.id)
                    }
                  } else {
                    setClienteCcHabilitado(null)
                    setClienteCcScoring(null)
                    setClienteCcEstado(null)
                  }
                }}
              />
              <span>Es Cuenta Corriente</span>
            </label>
            {esCuentaCorriente && clienteSeleccionado && (
              <div
                className={`venta-cc-hint${clienteCcHabilitado === false ? ' venta-cc-hint--error' : ''}${clienteCcHabilitado === true ? ' venta-cc-hint--ok' : ''}`}
              >
                {validandoCc ? (
                  <span>Verificando habilitación en cuenta corriente…</span>
                ) : clienteCcHabilitado === true ? (
                  <div className="venta-cc-scoring">
                    <span>✓ Cliente habilitado para cuenta corriente</span>
                    {clienteCcScoring?.score != null && (
                      <div className="venta-cc-scoring__row">
                        <CuentaCorrienteScoreBadge
                          score={clienteCcScoring.score}
                          nivel={clienteCcScoring.score_nivel as CcScoreNivel | undefined}
                          compact
                        />
                        <span className="venta-cc-scoring__limite">
                          Límite:{' '}
                          {formatLimiteCredito(
                            clienteCcScoring.limite_credito ??
                              clienteCcScoring.limite_credito_sugerido
                          )}
                        </span>
                        <button
                          type="button"
                          className="btn-link venta-cc-hint__link"
                          onClick={() => {
                            onClose()
                            navigate(clientesCcPerfil(clienteSeleccionado!.id))
                          }}
                        >
                          Ver perfil y cuenta
                        </button>
                      </div>
                    )}
                    {requiereAlertaScoring(clienteCcScoring?.score_nivel as CcScoreNivel) && (
                      <p className="venta-cc-scoring__alert" role="alert">
                        Scoring bajo ({clienteCcScoring?.score ?? '—'}). Revisá con administración antes
                        de ampliar deuda.
                      </p>
                    )}
                  </div>
                ) : clienteCcHabilitado === false ? (
                  <>
                    <span>
                      {clienteCcEstado === 'sin_solicitud'
                        ? 'Este cliente no tiene solicitud de cuenta corriente.'
                        : clienteCcEstado === 'pendiente'
                          ? `Solicitud ${ESTADO_CC_LABELS.pendiente.toLowerCase()}.`
                          : clienteCcEstado === 'rechazada'
                            ? 'La solicitud de cuenta corriente fue rechazada.'
                            : 'El cliente no está habilitado para cuenta corriente.'}
                    </span>
                    <div className="venta-cc-hint__acciones">
                      {clienteCcEstado === 'sin_solicitud' || clienteCcEstado === 'rechazada' ? (
                        <button
                          type="button"
                          className="btn-link venta-cc-hint__link"
                          onClick={() => {
                            onClose()
                            navigate(clientesCcAlta(clienteSeleccionado!.id))
                          }}
                        >
                          Completar solicitud de cuenta corriente
                        </button>
                      ) : clienteCcEstado === 'pendiente' ? (
                        <button
                          type="button"
                          className="btn-link venta-cc-hint__link"
                          onClick={() => {
                            onClose()
                            navigate(clientesCcPerfil(clienteSeleccionado!.id))
                          }}
                        >
                          Ver solicitud pendiente
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-link venta-cc-hint__link"
                          onClick={() => {
                            onClose()
                            navigate(CLIENTES_CUENTA_CORRIENTE)
                          }}
                        >
                          Ir a Cuenta corriente
                        </button>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
            )}
            {esCuentaCorriente && !clienteSeleccionado && !crearNuevoCliente && (
              <p className="form-hint-comprobante">Seleccioná un cliente para validar cuenta corriente.</p>
            )}
          </div>


          {condicionVenta === 'Transferencia' ||
          condicionVenta === 'Tarjeta' ||
          esMixto ? (
          <div className="form-group">
            <label>
              Comprobante de pago
              {(condicionVenta === 'Transferencia' ||
                (esMixto &&
                  (mixtoLineaA.metodo === 'Transferencia' || mixtoLineaB.metodo === 'Transferencia'))) &&
              configCondiciones.transferencia_requiere_comprobante
                ? ' *'
                : ' (opcional)'}
            </label>
            <p className="form-hint-comprobante">
              {condicionVenta === 'Tarjeta' ||
              (esMixto && (mixtoLineaA.metodo === 'Tarjeta' || mixtoLineaB.metodo === 'Tarjeta'))
                ? 'Adjuntá el ticket o comprobante de la tarjeta. RubiaAI lo lee y valida el monto. PDF o imagen, máximo 8 MB.'
                : 'PDF o imagen del comprobante. RubiaAI lo lee y valida el monto. Máximo 8 MB.'}
            </p>
            <input
              ref={comprobanteInputRef}
              type="file"
              className="form-input-file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,application/pdf,image/*"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null
                if (!f) {
                  limpiarComprobanteArchivo()
                  return
                }
                setComprobanteArchivo(f)
                void leerComprobanteConPlotAi(f)
              }}
            />
            {comprobanteArchivo && (
              <div className="comprobante-seleccionado">
                <span className="comprobante-nombre">{comprobanteArchivo.name}</span>
                <button type="button" className="btn-link" onClick={limpiarComprobanteArchivo}>
                  Quitar archivo
                </button>
              </div>
            )}
            {comprobanteArchivo ? (
              <div className="comprobante-plotai" aria-live="polite">
                {comprobanteIaLoading ? (
                  <p className="comprobante-plotai__loading">Leyendo comprobante con RubiaAI…</p>
                ) : null}
                {comprobanteIaError ? (
                  <p className="comprobante-plotai__error">{comprobanteIaError}</p>
                ) : null}
                {comprobanteIa && !comprobanteIaLoading ? (
                  <>
                    {comprobanteCorrespondencia ? (
                      comprobanteCorrespondencia.corresponde ? (
                        <div className="comprobante-plotai__badge comprobante-plotai__badge--ok">
                          ✓ Corresponde
                          <span className="comprobante-plotai__badge-sub">
                            ${montoComprobanteEfectivo(comprobanteIa).toLocaleString('es-AR', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2
                            })}{' '}
                            = esperado $
                            {montoEsperadoComprobante.toLocaleString('es-AR', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2
                            })}
                          </span>
                        </div>
                      ) : (
                        <div className="comprobante-plotai__badge comprobante-plotai__badge--warn">
                          ✗ No corresponde — se anotará en la venta
                          <span className="comprobante-plotai__badge-sub">
                            Leído $
                            {montoComprobanteEfectivo(comprobanteIa).toLocaleString('es-AR', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2
                            })}{' '}
                            · esperado $
                            {montoEsperadoComprobante.toLocaleString('es-AR', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2
                            })}{' '}
                            · diff $
                            {comprobanteCorrespondencia.diferencia.toLocaleString('es-AR', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2
                            })}
                          </span>
                        </div>
                      )
                    ) : (
                      <div className="comprobante-plotai__badge comprobante-plotai__badge--muted">
                        RubiaAI no encontró un monto claro en el documento
                      </div>
                    )}
                    {comprobanteIaTexto ? (
                      <pre className="comprobante-plotai__texto">{comprobanteIaTexto}</pre>
                    ) : null}
                    <button
                      type="button"
                      className="btn-link comprobante-plotai__retry"
                      onClick={() => void leerComprobanteConPlotAi(comprobanteArchivo)}
                    >
                      Releer con RubiaAI
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
          ) : null}

          {/* Número de Venta (si ya se creó) */}
          {ventaCreada && !showMpCheckout && (
            <div className="venta-creada-info">
              <div className="success-message">
                {(() => {
                  const c = cobroDesdeVenta(ventaCreada)
                  const esParcial = c.estado === 'parcial'
                  const falta = Number(c.saldo) || 0
                  const cobrado = Number(ventaCreada.monto_pagado) || Number(c.monto) || 0
                  return (
                    <>
                      <strong>{esParcial ? 'Cobro parcial' : 'Venta realizada'}</strong>
                      {` — Nº ${ventaCreada.numero_venta}`}
                      {esParcial ? (
                        <div className="venta-creada-parcial-montos">
                          <span className="venta-creada-parcial-ok">
                            En caja $ {formatArs(cobrado)}
                          </span>
                          <span className="venta-creada-parcial-falta">
                            Falta $ {formatArs(falta)}
                          </span>
                        </div>
                      ) : null}
                    </>
                  )
                })()}
                {ventaCreada.numero_op && (
                  <div style={{ marginTop: '8px', fontSize: '0.95rem' }}>
                    ✓ Convertida a OP: <strong>{ventaCreada.numero_op}</strong>
                  </div>
                )}
                {ventaCreada.comprobante_pago_url && (
                  <div style={{ marginTop: '10px', fontSize: '0.95rem' }}>
                    <a
                      href={ventaCreada.comprobante_pago_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="comprobante-pago-link"
                    >
                      Ver comprobante de pago
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
          </div>
        </div>

        {itemsVenta.length > 0 && !ventaCreada ? (
          <div className="venta-rapida-total-flotante" aria-live="polite">
            <span className="venta-rapida-total-flotante__meta">
              {itemsVenta.length} {itemsVenta.length === 1 ? 'ítem' : 'ítems'}
              {recargoPrioridadLabel ? ` · ${recargoPrioridadLabel}` : ''}
            </span>
            <strong className="venta-rapida-total-flotante__monto">${formatArs(totalVenta)}</strong>
          </div>
        ) : null}

        <div className="venta-rapida-modal-footer">
          <div className="venta-rapida-footer-buttons">
          {ventaCreada && !showMpCheckout ? (
            (() => {
              const cobro = cobroDesdeVenta(ventaCreada)
              return (
                <div className="venta-rapida-footer-cobro">
                  <OpCobroFooterChecks
                    estado={cobro.estado}
                    montoParcial={cobro.monto}
                    disabled
                    onEstadoChange={() => {}}
                    onMontoChange={() => {}}
                  />
                  {cobro.estado === 'parcial' && cobro.saldo ? (
                    <span className="venta-rapida-footer-falta">
                      Falta $ {formatArs(Number(cobro.saldo) || 0)}
                    </span>
                  ) : null}
                </div>
              )
            })()
          ) : (
            <span />
          )}
          <div className="venta-rapida-footer-actions">
          {!ventaCreada && !showMpCheckout ? (
            <>
            <button className="btn-secondary" onClick={() => void cerrar()}>
              Cancelar
            </button>
            <button
              className="btn-primary"
              onClick={handleGuardarVenta}
              disabled={
                guardando ||
                itemsVenta.length === 0 ||
                ((esCuentaCorriente || condicionVenta === 'Cuenta Corriente') &&
                  clienteCcHabilitado !== true)
              }
            >
              {guardando
                ? 'Guardando...'
                : faseCobro !== 'revisar'
                  ? 'Revisar cobro'
                  : incluyeMp
                    ? 'Confirmar y generar QR'
                    : 'Confirmar venta'}
            </button>
            </>
          ) : showMpCheckout ? (
            <>
              <span className="venta-rapida-footer-hint">
                Esperando Mercado Pago… (si cerrás sin pagar, no cuenta como venta)
              </span>
              <button
                type="button"
                className="btn-secondary"
                disabled={anulandoMpPendiente}
                onClick={() => void cerrar()}
              >
                {anulandoMpPendiente ? 'Anulando…' : 'Cancelar cobro'}
              </button>
            </>
          ) : ventaCreada ? (
            <>
              {ventaCreada.numero_op && (
                <button
                  className="btn-secondary"
                  disabled
                  style={{ minWidth: '160px', padding: '12px 20px', opacity: 0.7 }}
                >
                  ✓ OP: {ventaCreada.numero_op}
                </button>
              )}
              <button
                className="btn-secondary venta-rapida-btn-afip"
                disabled={facturandoAfip}
                onClick={() => {
                  if (facturandoAfip) return
                  void emitirYExportarFacturaMp(ventaCreada)
                }}
              >
                {facturandoAfip ? 'Emitiendo…' : 'Factura AFIP'}
              </button>
              {!usuarioSesion || rutaPermitida(usuarioSesion, '/erp/facturas/nueva') ? (
                <button
                  type="button"
                  className="btn-primary venta-rapida-btn-facturar"
                  onClick={() => {
                    onClose()
                    navigate(`/erp/facturas/nueva?id_venta=${ventaCreada.id}`)
                  }}
                >
                  Facturar
                </button>
              ) : null}
            </>
          ) : null}
          </div>
          </div>
        </div>
      </div>
      {emisionAfip && ventaCreada ? (
        <EmisionFacturaOverlay
          cliente={ventaCreada.cliente_nombre || 'Consumidor final'}
          total={Number(ventaCreada.valor_total) || 0}
          letra={emisionAfip.letra ?? null}
          etapa={emisionAfip.etapa}
          resultado={emisionAfip.resultado}
          onClose={() => setEmisionAfip(null)}
        />
      ) : null}
    </div>,
    document.body
  )
}

export default VentaRapidaModal

