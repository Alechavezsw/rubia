import { useState, useEffect, useMemo } from 'react'
import apiService from '../services/api'
import type {
  ArticuloEmpresaRecord,
  ClienteRecord,
  PresupuestoVentaItemRecord,
  PresupuestoVentaRecord,
  OportunidadVenta
} from '../types/api'
import {
  esClienteIvaExento,
  labelListaPrecio,
  LISTAS_PRECIO_VENTAS,
  marcarObservacionesPreciosSinIva,
  resolvePrecioParaPresupuesto,
  type TipoListaPrecioVentas
} from '../constants/ventasListasPrecio'
import { useConfigAjustesPreciosVentas } from '../hooks/useConfigAjustesPreciosVentas'
import { nombreCompletoCliente, nombreSinRepeticion } from '../utils/buscarClienteMatch'
import { CONDICIONES_IVA_CLIENTE, type CondicionIvaCliente } from '../utils/afipFacturaUi'
import {
  clampDescuentoPct,
  descuentoPesosDesdePct,
  etiquetaCantidadUnidad,
  etiquetaUnidadCorta,
  importeLineaVentaPct,
  normalizarUnidadPrecio,
  porcentajeDesdeDescuentoPesos,
  unidadDesdeDescripcionItem
} from '../utils/unidadPrecio'
import type { PlantillaPresupuesto } from '../features/copiar/plantillasCopia'
import {
  leerVentasPresupuestoDraft,
  limpiarVentasPresupuestoDraft
} from '../utils/ventasPresupuestoDraft'
import {
  descargarPresupuestoVentaA4,
  descargarPresupuestoVentaPDF,
  enviarPresupuestoPorEmail,
  enviarPresupuestoPorWhatsapp
} from '../utils/presupuestoVentaPdf'
import { esPagoMixto, mediosPagoActivos } from '../constants/ventasCondicionesPago'
import { useConfigCondicionesVenta } from '../hooks/useConfigCondicionesVenta'
import './CrearPresupuestoModal.css'

interface CrearPresupuestoModalProps {
  /** "Copiar como nuevo": cliente, líneas y condiciones de otro presupuesto (sin número, fechas ni estado). */
  prefillDesdeCopia?: PlantillaPresupuesto | null
  onClose: () => void
  onSuccess: () => void
  usuarioId: number
  usuarioNombre: string
  prefillDesdeOportunidad?: OportunidadVenta | null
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

interface ItemPresupuesto {
  id_articulo_empresa?: number
  id_articulo_stock?: number
  codigo_articulo?: string
  descripcion: string
  cantidad: number
  precio_unitario: number
  /** Porcentaje 0–100, igual que venta rápida. Al persistir se convierte a pesos. */
  descuento: number
  precio_total: number
  unidad_medida?: string
  observaciones?: string
}

const CrearPresupuestoModal = ({
  onClose,
  onSuccess,
  usuarioId,
  usuarioNombre,
  prefillDesdeOportunidad,
  prefillDesdeCopia = null
}: CrearPresupuestoModalProps) => {
  const { config: configCondiciones } = useConfigCondicionesVenta()
  const mediosChecklist = useMemo(
    () => mediosPagoActivos(configCondiciones).filter((m) => !esPagoMixto(m.codigo)),
    [configCondiciones]
  )

  const [busquedaCliente, setBusquedaCliente] = useState('')
  const [clientesEncontrados, setClientesEncontrados] = useState<ClienteRecord[]>([])
  const [buscandoClientes, setBuscandoClientes] = useState(false)
  const [clienteSeleccionado, setClienteSeleccionado] = useState<ClienteRecord | null>(null)
  const [crearNuevoCliente, setCrearNuevoCliente] = useState(false)
  const [guardandoCliente, setGuardandoCliente] = useState(false)
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: '',
    dni_cuit: '',
    telefono: '',
    email: '',
    empresa: '',
    direccion: '',
    condicion_iva: 'Consumidor Final' as CondicionIvaCliente
  })

  const [fechaVencimiento, setFechaVencimiento] = useState('')
  const [observacionesCliente, setObservacionesCliente] = useState('')
  const [observacionesInternas, setObservacionesInternas] = useState('')
  const [formasPago, setFormasPago] = useState<string[]>([])
  const [estado, setEstado] = useState<'borrador' | 'enviado'>('borrador')

  const toggleFormaPago = (codigo: string) => {
    setFormasPago((prev) =>
      prev.includes(codigo) ? prev.filter((c) => c !== codigo) : [...prev, codigo]
    )
  }

  const [busquedaArticulo, setBusquedaArticulo] = useState('')
  const [categoriaArticulo, setCategoriaArticulo] = useState('todas')
  const [catalogoArticulos, setCatalogoArticulos] = useState<ArticuloEmpresaRecord[]>([])
  const [loadingCatalogo, setLoadingCatalogo] = useState(false)
  const [itemsPresupuesto, setItemsPresupuesto] = useState<ItemPresupuesto[]>([])
  const [tipoListaPrecio, setTipoListaPrecio] = useState<TipoListaPrecioVentas>('lista_1')
  const [sacarIva, setSacarIva] = useState(false)
  const { ajustes } = useConfigAjustesPreciosVentas()

  const [guardando, setGuardando] = useState(false)
  const [presupuestoCreado, setPresupuestoCreado] = useState<PresupuestoVentaRecord | null>(null)
  const [itemsCreados, setItemsCreados] = useState<PresupuestoVentaItemRecord[]>([])
  const [enviandoPdf, setEnviandoPdf] = useState(false)

  useEffect(() => {
    if (!prefillDesdeOportunidad) return
    const o = prefillDesdeOportunidad
    setBusquedaCliente(o.cliente_nombre)
    setCrearNuevoCliente(true)
    setClienteSeleccionado(null)
    setNuevoCliente({
      nombre: o.cliente_nombre,
      dni_cuit: o.cliente_dni_cuit || '',
      telefono: o.cliente_telefono || '',
      email: o.cliente_email || '',
      empresa: o.cliente_empresa || '',
      direccion: o.cliente_direccion || '',
      condicion_iva: 'Consumidor Final'
    })
    const int = [o.descripcion, o.observaciones && `Obs. CRM: ${o.observaciones}`]
      .filter(Boolean)
      .join('\n\n')
    setObservacionesInternas(
      `Oportunidad CRM ${o.numero_oportunidad}${int ? `\n\n${int}` : ''}`.trim()
    )
    if (o.descripcion?.trim()) {
      setObservacionesCliente(
        `Alcance / referencia: ${o.descripcion.slice(0, 800)}${o.descripcion.length > 800 ? '…' : ''}`
      )
    }
  }, [prefillDesdeOportunidad])

  useEffect(() => {
    const draft = leerVentasPresupuestoDraft()
    if (!draft) return
    setTipoListaPrecio(draft.tipoLista)
    setItemsPresupuesto(
      draft.items.map((item) => ({
        id_articulo_stock: item.id_articulo_stock,
        codigo_articulo: item.codigo_articulo,
        descripcion: item.descripcion,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario,
        descuento: porcentajeDesdeDescuentoPesos(
          item.precio_unitario,
          item.cantidad,
          item.descuento
        ),
        precio_total: importeLineaVentaPct(
          item.precio_unitario,
          item.cantidad,
          porcentajeDesdeDescuentoPesos(item.precio_unitario, item.cantidad, item.descuento)
        ),
        unidad_medida: item.unidad_medida
      }))
    )
    setObservacionesInternas((prev) => {
      const nota = `Lista: ${labelListaPrecio(draft.tipoLista)}`
      return prev?.includes(nota) ? prev : prev ? `${prev}\n${nota}` : nota
    })
  }, [])

  // Copia de otro presupuesto: mismas líneas, cliente y condiciones; el número, la validez y el estado se generan de nuevo.
  useEffect(() => {
    if (!prefillDesdeCopia) return
    const c = prefillDesdeCopia
    setObservacionesCliente(c.observaciones_cliente)
    setObservacionesInternas(c.observaciones_internas)
    setFormasPago(c.formas_pago)
    setTipoListaPrecio(c.tipo_lista)
    setSacarIva(c.sin_iva)
    setItemsPresupuesto(
      c.items.map((item) => {
        const descuento = porcentajeDesdeDescuentoPesos(item.precio_unitario, item.cantidad, item.descuento)
        return {
          id_articulo_stock: item.id_articulo_stock,
          codigo_articulo: item.codigo_articulo,
          descripcion: item.descripcion,
          cantidad: item.cantidad,
          // el precio original se respeta: sin id_articulo_empresa no lo recalcula la lista
          precio_unitario: item.precio_unitario,
          descuento,
          precio_total: importeLineaVentaPct(item.precio_unitario, item.cantidad, descuento),
          unidad_medida: unidadDesdeDescripcionItem(item.descripcion) || item.unidad_medida || undefined,
          observaciones: item.observaciones
        }
      })
    )
    let cancelled = false
    const cargarCliente = async () => {
      if (c.cliente.id_cliente) {
        const res = await apiService.getClientePorId(c.cliente.id_cliente)
        if (cancelled) return
        if (res.success && res.data) {
          seleccionarCliente(res.data)
          return
        }
      }
      if (cancelled) return
      setBusquedaCliente(c.cliente.nombre)
      setClienteSeleccionado(null)
      setCrearNuevoCliente(true)
      setNuevoCliente({
        nombre: c.cliente.nombre,
        dni_cuit: c.cliente.dni_cuit,
        telefono: c.cliente.telefono,
        email: c.cliente.email,
        empresa: c.cliente.empresa,
        direccion: c.cliente.direccion,
        condicion_iva: 'Consumidor Final'
      })
    }
    void cargarCliente()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se aplica una vez al abrir
  }, [prefillDesdeCopia])

  useEffect(() => {
    if (busquedaCliente.trim().length < 1 || crearNuevoCliente || clienteSeleccionado) {
      setClientesEncontrados([])
      return
    }

    const timer = setTimeout(async () => {
      setBuscandoClientes(true)
      try {
        const response = await apiService.buscarClientes(busquedaCliente.trim())
        setClientesEncontrados(response.success && response.data ? response.data : [])
      } catch (error) {
        console.error('Error buscando clientes:', error)
        setClientesEncontrados([])
      } finally {
        setBuscandoClientes(false)
      }
    }, 200)

    return () => clearTimeout(timer)
  }, [busquedaCliente, crearNuevoCliente, clienteSeleccionado])

  useEffect(() => {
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
  }, [])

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

  const condicionIvaActiva: string =
    (clienteSeleccionado?.condicion_iva as string) ||
    (crearNuevoCliente ? nuevoCliente.condicion_iva : '') ||
    ''
  const clienteExento = esClienteIvaExento(condicionIvaActiva)

  useEffect(() => {
    if (clienteExento) setSacarIva(true)
  }, [clienteExento])

  useEffect(() => {
    if (itemsPresupuesto.length === 0 || catalogoArticulos.length === 0) return
    setItemsPresupuesto((prev) =>
      prev.map((item) => {
        if (!item.id_articulo_empresa) return item
        const art = catalogoArticulos.find((a) => a.id === item.id_articulo_empresa)
        if (!art) return item
        // Misma fórmula que Lista de precios: neto Flexxus + IVA/recargos, o solo neto si «sacar IVA».
        const precio = resolvePrecioParaPresupuesto(art, tipoListaPrecio, sacarIva, ajustes)
        if (precio == null) return item
        return {
          ...item,
          precio_unitario: precio,
          precio_total: importeLineaVentaPct(precio, item.cantidad, item.descuento),
          unidad_medida: item.unidad_medida || normalizarUnidadPrecio(art.unidad_medida)
        }
      })
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar lista / IVA / catálogo / ajustes
  }, [tipoListaPrecio, catalogoArticulos, sacarIva, ajustes])

  const guardarNuevoCliente = async () => {
    const nombre = nuevoCliente.nombre.trim()
    if (!nombre) {
      alert('El nombre del cliente es obligatorio')
      return
    }
    setGuardandoCliente(true)
    try {
      const clienteResponse = await apiService.buscarOCrearCliente({
        nombre,
        dni_cuit: nuevoCliente.dni_cuit || undefined,
        telefono: nuevoCliente.telefono || undefined,
        email: nuevoCliente.email || undefined,
        direccion: nuevoCliente.direccion || undefined,
        condicion_iva: nuevoCliente.condicion_iva
      })
      if (!clienteResponse.success || !clienteResponse.data) {
        throw new Error(clienteResponse.error || 'No se pudo guardar el cliente')
      }
      seleccionarCliente(clienteResponse.data)
    } catch (error) {
      alert(error instanceof Error ? error.message : 'No se pudo guardar el cliente')
    } finally {
      setGuardandoCliente(false)
    }
  }

  const seleccionarCliente = (cliente: ClienteRecord) => {
    setClienteSeleccionado(cliente)
    setBusquedaCliente(nombreCompletoCliente(cliente))
    setClientesEncontrados([])
    setCrearNuevoCliente(false)
    setNuevoCliente({
      nombre: nombreCompletoCliente(cliente),
      dni_cuit: cliente.dni_cuit || '',
      telefono: cliente.telefono || '',
      email: cliente.email || '',
      empresa: cliente.empresa || '',
      direccion: cliente.direccion || '',
      condicion_iva: (cliente.condicion_iva as CondicionIvaCliente) || 'Consumidor Final'
    })
  }

  const agregarArticulo = (articulo: ArticuloEmpresaRecord) => {
    if (itemsPresupuesto.some((item) => item.id_articulo_empresa === articulo.id)) {
      alert('Este artículo ya está en la lista')
      return
    }

    const precio = resolvePrecioParaPresupuesto(articulo, tipoListaPrecio, sacarIva, ajustes)
    if (precio == null) {
      alert(`Este artículo no tiene precio en ${labelListaPrecio(tipoListaPrecio)}.`)
      return
    }

    const stock = articulo.stock_disponible
    const nuevoItem: ItemPresupuesto = {
      id_articulo_empresa: articulo.id,
      id_articulo_stock: articulo.id_articulo_stock ?? undefined,
      codigo_articulo: articulo.codigo || undefined,
      descripcion: descripcionEditableArticulo(articulo),
      cantidad: 1,
      precio_unitario: precio,
      descuento: 0,
      precio_total: precio,
      unidad_medida: normalizarUnidadPrecio(articulo.unidad_medida),
      observaciones:
        stock != null && stock <= 0 && articulo.controla_stock !== false
          ? 'Stock agotado'
          : undefined
    }

    setItemsPresupuesto([...itemsPresupuesto, nuevoItem])
    setBusquedaArticulo('')
  }

  const eliminarItem = (index: number) => {
    setItemsPresupuesto(itemsPresupuesto.filter((_, i) => i !== index))
  }

  const actualizarItem = (index: number, campo: keyof ItemPresupuesto, valor: number | string) => {
    const nuevosItems = [...itemsPresupuesto]
    const item = nuevosItems[index]
    if (campo === 'descripcion' || campo === 'observaciones' || campo === 'codigo_articulo') {
      nuevosItems[index] = { ...item, [campo]: String(valor) }
      setItemsPresupuesto(nuevosItems)
      return
    }
    const n = typeof valor === 'number' ? valor : parseFloat(valor) || 0
    const cantidad = campo === 'cantidad' ? n : item.cantidad
    const precioUnitario = campo === 'precio_unitario' ? n : item.precio_unitario
    const descuento = campo === 'descuento' ? clampDescuentoPct(n) : item.descuento
    nuevosItems[index] = {
      ...item,
      [campo]: campo === 'descuento' ? descuento : n,
      precio_total: importeLineaVentaPct(precioUnitario, cantidad, descuento)
    }
    setItemsPresupuesto(nuevosItems)
  }

  const calcularTotal = () => itemsPresupuesto.reduce((sum, item) => sum + item.precio_total, 0)

  const resolverCliente = async (): Promise<{
    id: number | null
    nombre: string
    telefono: string
    email: string
    dni_cuit: string
    empresa: string
    direccion: string
  }> => {
    if (clienteSeleccionado) {
      return {
        id: clienteSeleccionado.id,
        nombre: nombreCompletoCliente(clienteSeleccionado),
        telefono: clienteSeleccionado.telefono || nuevoCliente.telefono,
        email: clienteSeleccionado.email || nuevoCliente.email,
        dni_cuit: clienteSeleccionado.dni_cuit || nuevoCliente.dni_cuit,
        empresa: clienteSeleccionado.empresa || nuevoCliente.empresa,
        direccion: clienteSeleccionado.direccion || nuevoCliente.direccion
      }
    }

    if (crearNuevoCliente) {
      const nombre = nuevoCliente.nombre.trim()
      if (!nombre) throw new Error('El nombre del cliente es obligatorio')

      const clienteResponse = await apiService.buscarOCrearCliente({
        nombre,
        dni_cuit: nuevoCliente.dni_cuit || undefined,
        telefono: nuevoCliente.telefono || undefined,
        email: nuevoCliente.email || undefined,
        direccion: nuevoCliente.direccion || undefined,
        condicion_iva: nuevoCliente.condicion_iva
      })

      if (!clienteResponse.success || !clienteResponse.data) {
        throw new Error(clienteResponse.error || 'Error al crear cliente')
      }

      return {
        id: clienteResponse.data.id,
        nombre,
        telefono: nuevoCliente.telefono,
        email: nuevoCliente.email,
        dni_cuit: nuevoCliente.dni_cuit,
        empresa: nuevoCliente.empresa,
        direccion: nuevoCliente.direccion
      }
    }

    if (busquedaCliente.trim().length >= 2) {
      if (clientesEncontrados.length === 1) {
        const c = clientesEncontrados[0]
        return {
          id: c.id,
          nombre: nombreCompletoCliente(c),
          telefono: c.telefono || '',
          email: c.email || '',
          dni_cuit: c.dni_cuit || '',
          empresa: c.empresa || '',
          direccion: c.direccion || ''
        }
      }
      throw new Error('Seleccioná un cliente de la lista o usá "Crear nuevo"')
    }

    throw new Error('Indicá el cliente del presupuesto')
  }

  const handleGuardarPresupuesto = async () => {
    if (itemsPresupuesto.length === 0) {
      alert('Agregá al menos un artículo')
      return
    }
    if (itemsPresupuesto.some((item) => !item.descripcion.trim())) {
      alert('Completá la descripción de cada ítem')
      return
    }

    setGuardando(true)

    try {
      const cliente = await resolverCliente()

      const itemsParaAPI = itemsPresupuesto.map((item) => ({
        id_articulo_stock: item.id_articulo_stock,
        codigo_articulo: item.codigo_articulo,
        descripcion: `${item.descripcion} (${etiquetaUnidadCorta(item.unidad_medida)})`,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario,
        descuento: descuentoPesosDesdePct(item.precio_unitario, item.cantidad, item.descuento),
        precio_total: importeLineaVentaPct(item.precio_unitario, item.cantidad, item.descuento),
        observaciones: item.observaciones
      }))

      const presupuestoResponse = await apiService.crearPresupuestoVenta({
        id_cliente: cliente.id,
        cliente_nombre: nombreSinRepeticion(cliente.nombre),
        cliente_telefono: cliente.telefono || undefined,
        cliente_email: cliente.email || undefined,
        cliente_dni_cuit: cliente.dni_cuit || undefined,
        cliente_empresa: cliente.empresa || undefined,
        cliente_direccion: cliente.direccion || undefined,
        id_vendedor: usuarioId,
        nombre_vendedor: usuarioNombre,
        items: itemsParaAPI,
        fecha_vencimiento: fechaVencimiento || undefined,
        observaciones_cliente: observacionesCliente || undefined,
        observaciones_internas: marcarObservacionesPreciosSinIva(observacionesInternas, sacarIva),
        estado,
        tipo_lista_precio: tipoListaPrecio,
        formas_pago: formasPago
      })

      if (!presupuestoResponse.success || !presupuestoResponse.data) {
        throw new Error(presupuestoResponse.error || 'Error al crear presupuesto')
      }

      const detalle = await apiService.obtenerDetallePresupuestoVenta(presupuestoResponse.data.id)
      const itemsGuardados = detalle.success && detalle.data ? detalle.data.items : []

      limpiarVentasPresupuestoDraft()
      setPresupuestoCreado(presupuestoResponse.data)
      setItemsCreados(itemsGuardados)
    } catch (error: unknown) {
      console.error('Error creando presupuesto:', error)
      const msg = error instanceof Error ? error.message : 'Error desconocido'
      alert(`Error al crear presupuesto: ${msg}`)
    } finally {
      setGuardando(false)
    }
  }

  const cerrarConExito = () => {
    onSuccess()
    onClose()
  }

  const conPdf = async (fn: () => Promise<void>) => {
    if (!presupuestoCreado) return
    setEnviandoPdf(true)
    try {
      await fn()
      if (presupuestoCreado.estado === 'borrador') {
        await apiService.actualizarEstadoPresupuestoVenta(presupuestoCreado.id, 'enviado', undefined, {
          id: usuarioId,
          nombre: usuarioNombre
        })
        setPresupuestoCreado({ ...presupuestoCreado, estado: 'enviado' })
      }
    } catch (e) {
      console.error(e)
      alert('No se pudo generar el PDF')
    } finally {
      setEnviandoPdf(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content presupuesto-venta-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📄 Crear Presupuesto de Venta</h2>
          <p className="venta-rapida-lista-badge">{labelListaPrecio(tipoListaPrecio)}</p>
          <button type="button" className="modal-close" onClick={presupuestoCreado ? cerrarConExito : onClose}>
            ×
          </button>
        </div>

        {presupuestoCreado ? (
          <div className="modal-body">
            <div className="presupuesto-exito">
              <div style={{ fontSize: '3rem', marginBottom: '8px' }}>✅</div>
              <h3>Presupuesto creado</h3>
              <p className="presupuesto-exito__numero">
                Número trazable: <strong>{presupuestoCreado.numero_presupuesto}</strong>
              </p>
              <p style={{ color: '#94a3b8' }}>
                Total: ${(presupuestoCreado.precio_total || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
              </p>
              <div className="presupuesto-exito__acciones">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={enviandoPdf}
                  onClick={() =>
                    void conPdf(() => descargarPresupuestoVentaPDF(presupuestoCreado, itemsCreados))
                  }
                >
                  📥 Descargar PDF
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={enviandoPdf}
                  title="Presupuesto en hoja A4 para imprimir"
                  onClick={() =>
                    void conPdf(() => descargarPresupuestoVentaA4(presupuestoCreado, itemsCreados))
                  }
                >
                  📄 PDF A4
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={enviandoPdf}
                  onClick={() =>
                    void conPdf(() =>
                      enviarPresupuestoPorWhatsapp(presupuestoCreado, itemsCreados)
                    )
                  }
                >
                  💬 WhatsApp
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={enviandoPdf}
                  onClick={() =>
                    void conPdf(() => enviarPresupuestoPorEmail(presupuestoCreado, itemsCreados))
                  }
                >
                  ✉️ Email
                </button>
                <button type="button" className="btn-secondary" onClick={cerrarConExito}>
                  Cerrar
                </button>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '16px' }}>
                El PDF incluye logo de la empresa y el número {presupuestoCreado.numero_presupuesto}.
                Para WhatsApp/Email se descarga el PDF y se abre la app correspondiente.
              </p>
            </div>
          </div>
        ) : (
          <div className="modal-body">
            <div className="form-section">
              <h3>👤 Cliente</h3>
              {!clienteSeleccionado && (
              <div className="cliente-toolbar">
                <label>Buscar cliente</label>
                {!crearNuevoCliente && (
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => {
                      setCrearNuevoCliente(true)
                      setClienteSeleccionado(null)
                      setNuevoCliente((prev) => ({
                        ...prev,
                        nombre: busquedaCliente.trim() || prev.nombre
                      }))
                    }}
                  >
                    ➕ Crear nuevo
                  </button>
                )}
              </div>
              )}

              {!crearNuevoCliente && !clienteSeleccionado && (
                <div className="cliente-search-container">
                  <input
                    type="text"
                    className="form-input form-input--search"
                    placeholder="Nombre, apellido, DNI, teléfono o empresa…"
                    value={busquedaCliente}
                    onChange={(e) => setBusquedaCliente(e.target.value)}
                    autoComplete="off"
                  />
                  {buscandoClientes && (
                    <span style={{ position: 'absolute', right: 12, top: 12 }}>⏳</span>
                  )}
                  {clientesEncontrados.length > 0 && (
                    <div className="dropdown-results">
                      {clientesEncontrados.map((cliente) => (
                        <div
                          key={cliente.id}
                          className="dropdown-item"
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

              {crearNuevoCliente && (
                <div className="nuevo-cliente-form">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Nombre completo *"
                    value={nuevoCliente.nombre}
                    autoComplete="off"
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
                    placeholder="Empresa"
                    value={nuevoCliente.empresa}
                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, empresa: e.target.value })}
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
                      className="form-input"
                      value={nuevoCliente.condicion_iva}
                      onChange={(e) =>
                        setNuevoCliente({
                          ...nuevoCliente,
                          condicion_iva: e.target.value as CondicionIvaCliente
                        })
                      }
                    >
                      {CONDICIONES_IVA_CLIENTE.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="nuevo-cliente-form__acciones">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => void guardarNuevoCliente()}
                      disabled={guardandoCliente || !nuevoCliente.nombre.trim()}
                    >
                      {guardandoCliente ? 'Guardando…' : 'Guardar'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={guardandoCliente}
                      onClick={() => {
                        setCrearNuevoCliente(false)
                        setNuevoCliente({
                          nombre: '',
                          dni_cuit: '',
                          telefono: '',
                          email: '',
                          empresa: '',
                          direccion: '',
                          condicion_iva: 'Consumidor Final'
                        })
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {clienteSeleccionado && (
                <div className="cliente-seleccionado">
                  <div>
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
              )}
            </div>

            <div className="form-section">
              <h3>📦 Artículos — Lista Flexxus</h3>
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '0 0 8px' }}>
                {sacarIva ? (
                  <>
                    Precios <strong>netos</strong> de lista Flexxus (sin IVA ni recargos). El PDF no discrimina IVA.
                  </>
                ) : (
                  <>
                    Mismos precios que <strong>Lista de precios</strong> (neto + IVA/recargos). En el PDF se discrimina neto / IVA / total.
                  </>
                )}
              </p>
              <label className="formas-pago-check" style={{ marginBottom: 12 }}>
                <input
                  type="checkbox"
                  checked={sacarIva}
                  disabled={clienteExento}
                  onChange={(e) => setSacarIva(e.target.checked)}
                />
                <span>
                  Sacar el IVA de los precios
                  {clienteExento ? ' (automático: cliente Exento)' : ''}
                </span>
              </label>

              <div className="lista-selector-row">
                {(Object.keys(LISTAS_PRECIO_VENTAS) as TipoListaPrecioVentas[]).map((lista) => (
                  <button
                    key={lista}
                    type="button"
                    className={`lista-chip${tipoListaPrecio === lista ? ' lista-chip--active' : ''}`}
                    onClick={() => setTipoListaPrecio(lista)}
                  >
                    {labelListaPrecio(lista)}
                  </button>
                ))}
              </div>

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
                      const precio = resolvePrecioParaPresupuesto(
                        articulo,
                        tipoListaPrecio,
                        sacarIva,
                        ajustes
                      )
                      const yaAgregado = itemsPresupuesto.some(
                        (item) => item.id_articulo_empresa === articulo.id
                      )
                      return (
                        <button
                          key={articulo.id}
                          type="button"
                          className={`lista-precios-row${yaAgregado ? ' lista-precios-row--added' : ''}`}
                          disabled={precio == null || yaAgregado}
                          onClick={() => agregarArticulo(articulo)}
                        >
                          <span className="lista-precios-row__codigo" title={articulo.codigo || ''}>
                            {articulo.codigo || '—'}
                          </span>
                          <span
                            className="lista-precios-row__nombre"
                            title={articulo.descripcion?.trim() || articulo.nombre}
                          >
                            <span className="lista-precios-row__icon" aria-hidden>
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M8 3h6l5 5v13a1.2 1.2 0 0 1-1.2 1.2H8.2A1.2 1.2 0 0 1 7 21V4.2A1.2 1.2 0 0 1 8.2 3z" />
                                <path d="M14 3v5.2H20" />
                                <path d="M9.5 13h5.5M9.5 16.5h5.5" />
                              </svg>
                            </span>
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
                    {articulosFiltrados.length > 80 && (
                      <p className="lista-precios-more">
                        Mostrando 80 de {articulosFiltrados.length}. Acotá la búsqueda para ver más.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {itemsPresupuesto.length > 0 && (
                <div className="items-list presupuesto-items-list">
                  {itemsPresupuesto.map((item, index) => (
                    <div key={index} className="item-card presupuesto-item-card">
                      <div className="item-header">
                        <div className="presupuesto-item-card__info">
                          <label className="presupuesto-item-desc-label">
                            Descripción
                            <input
                              type="text"
                              className="form-input presupuesto-item-desc-input"
                              value={item.descripcion}
                              placeholder="Escribí la descripción del ítem"
                              onChange={(e) => actualizarItem(index, 'descripcion', e.target.value)}
                            />
                          </label>
                          {item.codigo_articulo && (
                            <div className="item-codigo">Código: {item.codigo_articulo}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn-remove presupuesto-item-card__remove"
                          onClick={() => eliminarItem(index)}
                          aria-label="Quitar artículo"
                        >
                          🗑️
                        </button>
                      </div>
                      <div className="item-controls">
                        <div className="item-control">
                          <label>{etiquetaCantidadUnidad(item.unidad_medida)}</label>
                          <input
                            type="number"
                            className="form-input-small"
                            min="0.001"
                            step="0.001"
                            value={item.cantidad}
                            onChange={(e) =>
                              actualizarItem(index, 'cantidad', parseFloat(e.target.value) || 0)
                            }
                          />
                        </div>
                        <div className="item-control">
                          <label>Precio / {etiquetaUnidadCorta(item.unidad_medida)}</label>
                          <input
                            type="number"
                            className="form-input-small"
                            min="0"
                            step="0.01"
                            value={item.precio_unitario}
                            onChange={(e) =>
                              actualizarItem(index, 'precio_unitario', parseFloat(e.target.value) || 0)
                            }
                          />
                        </div>
                        <div className="item-control">
                          <label>Desc. %</label>
                          <input
                            type="number"
                            className="form-input-small"
                            min="0"
                            max="100"
                            step="0.01"
                            value={item.descuento > 0 ? item.descuento : ''}
                            onChange={(e) =>
                              actualizarItem(
                                index,
                                'descuento',
                                e.target.value.trim() === ''
                                  ? 0
                                  : clampDescuentoPct(parseFloat(e.target.value) || 0)
                              )
                            }
                          />
                        </div>
                      </div>
                      <p className="item-precio-calc">
                        {item.cantidad} {etiquetaUnidadCorta(item.unidad_medida)} × $
                        {item.precio_unitario.toLocaleString('es-AR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}{' '}
                        / {etiquetaUnidadCorta(item.unidad_medida)}
                        {item.descuento > 0
                          ? ` − ${item.descuento}% (−$${descuentoPesosDesdePct(item.precio_unitario, item.cantidad, item.descuento).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`
                          : ''}
                      </p>
                      <div className="item-subtotal">
                        Subtotal: $
                        {item.precio_total.toLocaleString('es-AR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {itemsPresupuesto.length > 0 && (
                <div className="presupuesto-total-box">
                  <strong>Total: ${calcularTotal().toFixed(2)}</strong>
                </div>
              )}
            </div>

            <div className="form-section">
              <h3>📋 Información adicional</h3>
              <div className="form-row">
                <div className="form-group">
                  <label>Fecha de vencimiento</label>
                  <input
                    type="date"
                    value={fechaVencimiento}
                    onChange={(e) => setFechaVencimiento(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Estado inicial</label>
                  <select value={estado} onChange={(e) => setEstado(e.target.value as 'borrador' | 'enviado')}>
                    <option value="borrador">Borrador</option>
                    <option value="enviado">Enviado</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Formas de pago (PDF)</label>
                <p className="formas-pago-hint">
                  Marcá las que querés ofrecer; aparecen en el recuadro del presupuesto.
                </p>
                <div className="formas-pago-checklist" role="group" aria-label="Formas de pago">
                  {mediosChecklist.map((medio) => {
                    const checked = formasPago.includes(medio.codigo)
                    return (
                      <label key={medio.codigo} className="formas-pago-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFormaPago(medio.codigo)}
                        />
                        <span>{medio.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
              <div className="form-group">
                <label>Observaciones para el cliente</label>
                <textarea
                  className="form-textarea"
                  value={observacionesCliente}
                  onChange={(e) => setObservacionesCliente(e.target.value)}
                  placeholder="Visible en el PDF…"
                  rows={3}
                />
              </div>
              <div className="form-group">
                <label>Observaciones internas</label>
                <textarea
                  className="form-textarea"
                  value={observacionesInternas}
                  onChange={(e) => setObservacionesInternas(e.target.value)}
                  placeholder="Solo uso interno…"
                  rows={3}
                />
              </div>
            </div>
          </div>
        )}

        {!presupuestoCreado && (
          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={guardando}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => void handleGuardarPresupuesto()}
              disabled={guardando || itemsPresupuesto.length === 0}
            >
              {guardando ? 'Guardando…' : 'Crear Presupuesto'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default CrearPresupuestoModal
