import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { plantillaPedidoCompra } from '../features/copiar/plantillasCopia'
import { useAuth } from '../hooks/useAuth'
import apiService from '../services/api'
import type { PrioridadPedido, Proveedor, ArticuloStock } from '../types/pedidos'
import SeleccionarProductoStockModal from '../components/SeleccionarProductoStockModal'
import { descargarOrdenCompraPdf } from '../utils/documentos/ordenCompraPdf'
import './CrearPedidoCompraPage.css'

const CrearPedidoCompraPage = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  /** Pedido del que se copian sector, proveedor, motivo y productos ("Copiar como nuevo"). */
  const idCopiar = searchParams.get('copiar')
  const { canManageCompras, usuario, nombreVisible, loading: authLoading } = useAuth()
  const [saving, setSaving] = useState(false)
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [loadingProveedores, setLoadingProveedores] = useState(false)
  const [formData, setFormData] = useState({
    sector_solicitante: '',
    id_proveedor: '',
    motivo: '',
    observaciones: '',
    prioridad: 'Normal' as PrioridadPedido,
    fecha_entrega_estimada: ''
  })
  const [items, setItems] = useState<Array<{
    id_articulo_stock?: number
    codigo_articulo: string
    descripcion: string
    cantidad: string
    unidad: string
    observaciones: string
  }>>([{
    id_articulo_stock: undefined,
    codigo_articulo: '',
    descripcion: '',
    cantidad: '1',
    unidad: 'unidad',
    observaciones: ''
  }])
  const [mostrarModalProductos, setMostrarModalProductos] = useState(false)
  const [itemIndexParaAgregar, setItemIndexParaAgregar] = useState<number | null>(null)

  useEffect(() => {
    if (authLoading) return
    if (!canManageCompras || !usuario) {
      navigate('/compras/dashboard')
      return
    }
    loadProveedores()
  }, [canManageCompras, usuario, navigate, authLoading])

  useEffect(() => {
    if (!idCopiar) return
    let cancelled = false
    void (async () => {
      const response = await apiService.getPedidoCompra(Number(idCopiar))
      if (cancelled) return
      if (!response.success || !response.data) {
        alert(response.error || 'No se pudo leer el pedido a copiar')
        return
      }
      const p = plantillaPedidoCompra(response.data)
      setFormData((prev) => ({
        ...prev,
        sector_solicitante: p.sector_solicitante,
        id_proveedor: p.id_proveedor ? String(p.id_proveedor) : '',
        motivo: p.motivo,
        observaciones: p.observaciones,
        prioridad: p.prioridad
      }))
      if (p.items.length > 0) {
        setItems(p.items.map((i) => ({ ...i, cantidad: String(i.cantidad) })))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [idCopiar])

  const loadProveedores = async () => {
    setLoadingProveedores(true)
    try {
      const response = await apiService.getProveedores()
      if (response.success && response.data) {
        setProveedores(response.data)
      }
    } catch (error) {
      console.error('Error cargando proveedores:', error)
    } finally {
      setLoadingProveedores(false)
    }
  }

  const handleAgregarItem = () => {
    setItemIndexParaAgregar(items.length)
    setMostrarModalProductos(true)
  }

  const handleSeleccionarProducto = (articulo: ArticuloStock) => {
    if (itemIndexParaAgregar !== null) {
      const nuevosItems = [...items]
      if (itemIndexParaAgregar >= items.length) {
        // Agregar nuevo item
        nuevosItems.push({
          id_articulo_stock: articulo.id,
          codigo_articulo: articulo.codigo || '',
          descripcion: articulo.descripcion,
          cantidad: '1',
          unidad: articulo.unidad || 'unidad',
          observaciones: ''
        })
      } else {
        // Actualizar item existente
        nuevosItems[itemIndexParaAgregar] = {
          ...nuevosItems[itemIndexParaAgregar],
          id_articulo_stock: articulo.id,
          codigo_articulo: articulo.codigo || '',
          descripcion: articulo.descripcion,
          unidad: articulo.unidad || nuevosItems[itemIndexParaAgregar].unidad
        }
      }
      setItems(nuevosItems)
      setItemIndexParaAgregar(null)
    }
  }

  const handleBuscarProducto = (index: number) => {
    setItemIndexParaAgregar(index)
    setMostrarModalProductos(true)
  }

  const handleEliminarItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const handleItemChange = (index: number, field: string, value: string) => {
    const nuevosItems = [...items]
    nuevosItems[index] = { ...nuevosItems[index], [field]: value }
    setItems(nuevosItems)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!usuario) {
      alert('No hay usuario autenticado')
      return
    }

    // Validar proveedor
    if (!formData.id_proveedor) {
      alert('Debes seleccionar un proveedor externo')
      return
    }

    // Validar sector
    if (!formData.sector_solicitante.trim()) {
      alert('Debes seleccionar un sector')
      return
    }

    // Validar que al menos un item tenga descripción y cantidad válida
    const itemsValidos = items.filter(item => {
      const descripcion = item.descripcion.trim()
      const cantidad = parseFloat(item.cantidad)
      return descripcion && cantidad > 0 && !isNaN(cantidad)
    })

    if (itemsValidos.length === 0) {
      alert('Debes agregar al menos un producto con descripción y cantidad válida')
      return
    }

    // Validar que todas las cantidades sean válidas
    const itemsConCantidadInvalida = items.filter(item => {
      const cantidad = parseFloat(item.cantidad)
      return item.descripcion.trim() && (isNaN(cantidad) || cantidad <= 0)
    })

    if (itemsConCantidadInvalida.length > 0) {
      alert('Todas las cantidades deben ser números mayores a 0')
      return
    }

    setSaving(true)
    try {
      const itemsParaEnviar = itemsValidos.map(item => {
        const cantidad = parseFloat(item.cantidad)
        return {
          id_articulo_stock: item.id_articulo_stock,
          codigo_articulo: item.codigo_articulo.trim() || undefined,
          descripcion: item.descripcion.trim(),
          cantidad_solicitada: cantidad,
          unidad: item.unidad || 'unidad',
          observaciones: item.observaciones.trim() || undefined
        }
      })

      const response = await apiService.crearPedidoCompra({
        id_solicitante: usuario.id,
        nombre_solicitante: nombreVisible,
        sector_solicitante: formData.sector_solicitante.trim(),
        id_proveedor: parseInt(formData.id_proveedor),
        motivo: formData.motivo.trim() || undefined,
        observaciones: formData.observaciones.trim() || undefined,
        prioridad: formData.prioridad,
        fecha_entrega_estimada: formData.fecha_entrega_estimada || undefined,
        items: itemsParaEnviar
      })

      if (response.success && response.data) {
        // PDF formal Rubia Motors (logo + formato orden de compra a proveedor)
        try {
          const pedido = response.data
          const proveedorSeleccionado = proveedores.find(
            (p) => p.id === parseInt(formData.id_proveedor)
          )
          await descargarOrdenCompraPdf({
            pedido: {
              numero_pedido: String(pedido.numero_pedido || pedido.id || 'pedido'),
              fecha_solicitud: pedido.fecha_solicitud || new Date().toISOString(),
              nombre_solicitante: nombreVisible,
              sector_solicitante: formData.sector_solicitante,
              prioridad: formData.prioridad,
              fecha_entrega_estimada: formData.fecha_entrega_estimada || null,
              motivo: formData.motivo.trim() || null,
              observaciones: formData.observaciones.trim() || null
            },
            proveedor: proveedorSeleccionado
              ? {
                  nombre: proveedorSeleccionado.nombre,
                  razon_social: proveedorSeleccionado.razon_social,
                  cuit: proveedorSeleccionado.cuit,
                  condicion_iva: proveedorSeleccionado.condicion_iva,
                  telefono: proveedorSeleccionado.telefono,
                  email: proveedorSeleccionado.email,
                  direccion: proveedorSeleccionado.direccion,
                  ciudad: proveedorSeleccionado.ciudad,
                  provincia: proveedorSeleccionado.provincia
                }
              : null,
            items: itemsParaEnviar
          })
        } catch (err) {
          console.error('No se pudo generar el PDF del pedido:', err)
        }

        alert(`Pedido a proveedor externo creado: ${response.data.numero_pedido}`)
        navigate(`/compras/pedidos/${response.data.id}`)
      } else {
        alert(`Error al crear el pedido: ${response.error || 'Error desconocido'}`)
      }
    } catch (error) {
      console.error('Error creando pedido:', error)
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido'
      alert(`Error al crear el pedido: ${errorMessage}`)
    } finally {
      setSaving(false)
    }
  }

  if (authLoading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Cargando...</p>
      </div>
    )
  }

  if (!canManageCompras || !usuario) {
    return (
      <div className="crear-pedido-page">
        <div className="error-container">
          <p>No tienes permiso para acceder a esta página.</p>
          <button className="btn-primary" onClick={() => navigate('/compras/dashboard')}>
            Volver al Dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="crear-pedido-page">
      <header className="page-header">
        <div className="header-content">
          <div>
            <h1>➕ Crear Pedido a Proveedor Externo</h1>
            <p className="subtitle">Genera un pedido para enviar a un proveedor externo</p>
          </div>
          <div className="header-actions">
            <button className="btn-secondary" onClick={() => navigate('/compras/dashboard')}>
              ← Cancelar
            </button>
          </div>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="pedido-form">
        {/* Información General */}
        <section className="form-section">
          <h2>📦 Pedido a Proveedor Externo</h2>
          <div className="form-grid">
            <div className="form-group">
              <label>Solicitante</label>
              <input
                type="text"
                value={nombreVisible}
                disabled
                className="disabled-input"
              />
            </div>
            <div className="form-group">
              <label>Proveedor (Externo) *</label>
              <select
                value={formData.id_proveedor}
                onChange={(e) => setFormData({ ...formData, id_proveedor: e.target.value })}
                required
                disabled={loadingProveedores}
              >
                <option value="">Selecciona un proveedor</option>
                {proveedores.map(proveedor => (
                  <option key={proveedor.id} value={proveedor.id.toString()}>
                    {proveedor.nombre} {proveedor.razon_social ? `(${proveedor.razon_social})` : ''}
                  </option>
                ))}
              </select>
              {loadingProveedores && <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>Cargando proveedores...</small>}
              {proveedores.length === 0 && !loadingProveedores && (
                <small style={{ color: 'var(--warning)', display: 'block', marginTop: '4px' }}>
                  ⚠️ No hay proveedores registrados. <a href="/compras/proveedores" style={{ color: 'var(--brand)' }}>Crear proveedor</a>
                </small>
              )}
            </div>
            <div className="form-group">
              <label>Sector Solicitante *</label>
              <select
                value={formData.sector_solicitante}
                onChange={(e) => setFormData({ ...formData, sector_solicitante: e.target.value })}
                required
              >
                <option value="">Selecciona un sector</option>
                <option value="Ingreso y Peritaje">Ingreso y Peritaje</option>
                <option value="Chapa y Pintura">Chapa y Pintura</option>
                <option value="Estética y Lavado">Estética y Lavado</option>
                <option value="Gestoría">Gestoría</option>
                <option value="Fotos y Publicación">Fotos y Publicación</option>
                <option value="Mostrador">Mostrador</option>
                <option value="Caja">Caja</option>
                <option value="Administración">Administración</option>
                <option value="Compras">Compras</option>
              </select>
            </div>
            <div className="form-group">
              <label>Prioridad</label>
              <select
                value={formData.prioridad}
                onChange={(e) => setFormData({ ...formData, prioridad: e.target.value as PrioridadPedido })}
              >
                <option value="Baja">Baja</option>
                <option value="Normal">Normal</option>
                <option value="Alta">Alta</option>
                <option value="Urgente">Urgente</option>
              </select>
            </div>
            <div className="form-group">
              <label>Fecha de Entrega Estimada</label>
              <input
                type="date"
                value={formData.fecha_entrega_estimada}
                onChange={(e) => setFormData({ ...formData, fecha_entrega_estimada: e.target.value })}
              />
            </div>
          </div>
          <div className="form-group full-width">
            <label>Motivo del Pedido</label>
            <textarea
              value={formData.motivo}
              onChange={(e) => setFormData({ ...formData, motivo: e.target.value })}
              placeholder="Describe el motivo o necesidad del pedido..."
              rows={3}
            />
          </div>
          <div className="form-group full-width">
            <label>Observaciones</label>
            <textarea
              value={formData.observaciones}
              onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
              placeholder="Observaciones adicionales..."
              rows={2}
            />
          </div>
        </section>

        {/* Items del Pedido */}
        <section className="form-section">
          <div className="section-header">
            <h2>Productos Solicitados</h2>
            <button type="button" className="btn-action btn-agregar-producto" onClick={handleAgregarItem}>
              <span className="btn-icon">📦</span>
              <span>Agregar del Stock</span>
            </button>
          </div>
          <div className="items-list">
            {items.map((item, index) => (
              <div key={index} className="item-card">
                <div className="item-header">
                  <h3>Producto {index + 1}</h3>
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="btn-remove"
                      onClick={() => handleEliminarItem(index)}
                    >
                      × Eliminar
                    </button>
                  )}
                </div>
                <div className="item-form-grid">
                  <div className="form-group">
                    <label>Código de Artículo</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        value={item.codigo_articulo}
                        onChange={(e) => handleItemChange(index, 'codigo_articulo', e.target.value)}
                        placeholder="Código interno"
                        readOnly={!!item.id_articulo_stock}
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        className="btn-buscar-producto"
                        onClick={() => handleBuscarProducto(index)}
                        title="Buscar producto del stock"
                      >
                        🔍
                      </button>
                    </div>
                  </div>
                  <div className="form-group full-width">
                    <label>Descripción *</label>
                    <input
                      type="text"
                      value={item.descripcion}
                      onChange={(e) => handleItemChange(index, 'descripcion', e.target.value)}
                      placeholder="Descripción del producto"
                      required
                      minLength={3}
                      readOnly={!!item.id_articulo_stock}
                    />
                    {item.id_articulo_stock && (
                      <small style={{ color: 'var(--success)', display: 'block', marginTop: '4px' }}>
                        ✓ Producto del stock
                      </small>
                    )}
                  </div>
                  <div className="form-group">
                    <label>Cantidad *</label>
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={item.cantidad}
                      onChange={(e) => handleItemChange(index, 'cantidad', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Unidad *</label>
                    <select
                      value={item.unidad}
                      onChange={(e) => handleItemChange(index, 'unidad', e.target.value)}
                      required
                    >
                      <option value="unidad">Unidad</option>
                      <option value="kg">Kilogramo</option>
                      <option value="m">Metro</option>
                      <option value="m2">Metro cuadrado</option>
                      <option value="m3">Metro cúbico</option>
                      <option value="l">Litro</option>
                      <option value="caja">Caja</option>
                      <option value="pack">Pack</option>
                      <option value="rollo">Rollo</option>
                      <option value="hoja">Hoja</option>
                    </select>
                  </div>
                  <div className="form-group full-width">
                    <label>Observaciones</label>
                    <textarea
                      value={item.observaciones}
                      onChange={(e) => handleItemChange(index, 'observaciones', e.target.value)}
                      placeholder="Observaciones sobre este producto..."
                      rows={2}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Acciones */}
        <section className="form-actions">
          <button type="button" className="btn-secondary" onClick={() => navigate('/compras/dashboard')}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Creando...' : 'Crear Pedido a Proveedor Externo'}
          </button>
        </section>
      </form>

      {mostrarModalProductos && (
        <SeleccionarProductoStockModal
          onClose={() => {
            setMostrarModalProductos(false)
            setItemIndexParaAgregar(null)
          }}
          onSelect={handleSeleccionarProducto}
        />
      )}
    </div>
  )
}

export default CrearPedidoCompraPage

