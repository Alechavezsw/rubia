import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFormularioAgente } from '../features/agentes/formularioAgente'
import type { PlantillaVenta } from '../features/copiar/plantillasCopia'
import type { ColumnConfig, Priority, TaskStatus } from '../types/board'
import { useAuth } from '../hooks/useAuth'
import { VENTAS } from '../utils/ventasRoutes'
import { CLIENTES_CUENTA_CORRIENTE, CLIENTES_DASHBOARD } from '../utils/clientesRoutes'
import { TableroInstrumentos, type Instrumento } from './TableroInstrumentos'
import VentaRapidaModal from './VentaRapidaModal'
import BuscadorPrecios from './BuscadorPrecios'
import './FiltersBar.css'

type FiltersBarProps = {
  searchQuery: string
  onSearchChange: (value: string) => void
  searchInputRef?: RefObject<HTMLInputElement | null>
  statusFocus: TaskStatus[]
  onStatusToggle: (status: TaskStatus) => void
  onStatusReset: () => void
  columns: ReadonlyArray<ColumnConfig>
  priorityFilter: Priority | 'todas'
  priorityFilters: ReadonlyArray<{ id: Priority | 'todas'; label: string }>
  onPriorityChange: (value: Priority | 'todas') => void
  /** Solo en home: filtrar OPs donde el usuario es operario asignado o está trabajando la ficha */
  misTrabajosFilter?: boolean
  onMisTrabajosChange?: (value: boolean) => void
  onOpenLibrary?: () => void
  onAddNewOrder?: () => void
  /** Placeholder del buscador (ej. asesor-presupuestos: fichas FICHA-*, no OP de taller) */
  searchPlaceholder?: string
  /** Teléfono: solo buscador + alta ficha; sin chips ni prioridad. */
  compactPhone?: boolean
}

const FiltersBar = ({
  searchQuery,
  onSearchChange,
  searchInputRef,
  statusFocus,
  onStatusToggle,
  onStatusReset,
  columns,
  priorityFilter,
  priorityFilters,
  onPriorityChange,
  misTrabajosFilter = false,
  onMisTrabajosChange,
  onOpenLibrary,
  onAddNewOrder,
  searchPlaceholder = 'Buscar: OP, cliente, descripción, etiquetas, contacto, materiales…',
  compactPhone = false
}: FiltersBarProps) => {
  const navigate = useNavigate()
  const {
    isAdmin,
    isTallerImprenta,
    isTallerGrafico,
    canAccessMostradorViews,
    canManageCaja,
    canManageCompras,
    usuario,
    nombreVisible
  } = useAuth()
  const showAccionesMostrador =
    Boolean(usuario) && (canAccessMostradorViews || isTallerImprenta || isTallerGrafico)
  const [showVentaRapida, setShowVentaRapida] = useState(false)
  const [prefillVentaAgente, setPrefillVentaAgente] = useState<PlantillaVenta | null>(null)
  // Venta preparada por el agente Ventas: abre "Venta rápida" con cliente y líneas cargados.
  useFormularioAgente<PlantillaVenta>(
    'venta',
    (datos) => {
      setPrefillVentaAgente(datos)
      setShowVentaRapida(true)
    },
    // Mismo permiso que el botón "Venta rápida" de la barra.
    showAccionesMostrador
  )
  const accionesRef = useRef({
    navigate,
    onAddNewOrder,
    onOpenLibrary,
    usuario,
    showAccionesMostrador,
    canManageCaja
  })
  accionesRef.current = {
    navigate,
    onAddNewOrder,
    onOpenLibrary,
    usuario,
    showAccionesMostrador,
    canManageCaja
  }

  useEffect(() => {
    if (compactPhone) return

    const ir = (key: string) => {
      const a = accionesRef.current
      if (!a.usuario) return
      if (key === 'e') a.navigate(CLIENTES_DASHBOARD)
      else if (key === 'u' && a.showAccionesMostrador) a.navigate(CLIENTES_CUENTA_CORRIENTE)
      else if (key === 'f' && a.showAccionesMostrador) a.navigate('/erp/facturas/nueva')
      else if (key === 'p') a.navigate('/ventas?tab=presupuestos')
      else if (key === 'j' && (a.canManageCaja || a.showAccionesMostrador)) {
        a.navigate(isAdmin ? '/caja/dashboard/admin' : '/caja/dashboard/caja')
      } else if (key === 'b') a.onOpenLibrary?.()
      else if (key === 'r') window.dispatchEvent(new Event('plotlab-abrir-precios'))
    }

    const onKey = (event: KeyboardEvent) => {
      if (!accionesRef.current.usuario || event.defaultPrevented || event.repeat) return
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.target as HTMLElement | null
      if (target) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return
      }
      const key = event.key.toLowerCase()
      if (key.length !== 1 || !'eufpjbr'.includes(key)) return
      event.preventDefault()
      event.stopPropagation()
      ir(key)
    }

    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
    }
  }, [compactPhone, isAdmin])

  // Accesos rápidos del tablero de instrumentos: los dos principales van como relojes grandes.
  const principales: Instrumento[] = [
    ...(onAddNewOrder
      ? [{ id: 'ficha', label: 'Ficha', detalle: 'Nueva', glyph: 'sportsCar' as const, color: '#ff4d4d', atajo: 'c', title: 'Agregar ficha', nivel: 0.62, onClick: onAddNewOrder }]
      : []),
    ...(onOpenLibrary
      ? [{ id: 'bibliotecas', label: 'Bibliotecas', detalle: 'Buscar OP', glyph: 'search' as const, color: '#4cc9f0', atajo: 'b', title: 'Bibliotecas de OPs', nivel: 0.4, onClick: onOpenLibrary }]
      : [])
  ]
  const secundarios: Instrumento[] = [
    showAccionesMostrador && { id: 'venta', label: 'Venta', glyph: 'key', color: '#34d399', atajo: 'v', title: 'Registrar una venta sin salir del tablero', nivel: 0.55, onClick: () => setShowVentaRapida(true) },
    showAccionesMostrador && { id: 'cc', label: 'CC', glyph: 'receipt', color: '#8b9cff', atajo: 'u', title: 'Cuenta corriente de clientes', nivel: 0.3, onClick: () => navigate(CLIENTES_CUENTA_CORRIENTE) },
    usuario && { id: 'clientes', label: 'Clientes', glyph: 'users', color: '#38bdf8', atajo: 'e', title: 'Buscar y editar clientes', nivel: 0.45, onClick: () => navigate(CLIENTES_DASHBOARD) },
    showAccionesMostrador && { id: 'facturar', label: 'Facturar', glyph: 'file', color: '#f4b56a', atajo: 'f', title: 'Emitir factura electrónica AFIP', nivel: 0.25, onClick: () => navigate('/erp/facturas/nueva') },
    usuario && { id: 'presupuesto', label: 'Presupuesto', glyph: 'note', color: '#fbbf24', atajo: 'p', title: 'Ver y crear presupuestos de venta', nivel: 0.5, onClick: () => navigate('/ventas?tab=presupuestos') },
    usuario && { id: 'ventas', label: 'Ventas', glyph: 'flag', color: '#60a5fa', title: 'Pipeline y listado de ventas', nivel: 0.7, onClick: () => navigate(VENTAS) },
    canManageCompras && { id: 'compras', label: 'Compras', glyph: 'cart', color: '#4ade80', title: 'Pedidos y gestión de compras', nivel: 0.35, onClick: () => navigate('/compras/dashboard') },
    (canManageCaja || showAccionesMostrador) && { id: 'caja', label: 'Caja', glyph: 'vault', color: '#22d3ee', atajo: 'j', title: 'Dashboard de caja', nivel: 0.6, onClick: () => navigate(isAdmin ? '/caja/dashboard/admin' : '/caja/dashboard/caja') },
    (isAdmin || showAccionesMostrador) && { id: 'erp', label: 'ERP', glyph: 'steering', color: '#c084fc', title: 'Panel ERP', nivel: 0.4, onClick: () => navigate('/erp') }
  ].filter((item): item is Instrumento => Boolean(item))


  if (compactPhone) {
    return (
      <section className="filters-bar filters-bar--phone" aria-label="Buscar en el tablero">
        <div className="filters-bar-phone-toolbar">
          <div className="filters-bar-phone-row search-filter">
            <input
              type="search"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              ref={searchInputRef}
              enterKeyHint="search"
            />
          </div>
          {onAddNewOrder ? (
            <button type="button" className="brand-button filters-bar-phone-add" onClick={onAddNewOrder}>
              + Ficha
            </button>
          ) : null}
        </div>
      </section>
    )
  }

  return (
    <>
    <section className="filters-bar">
      <div className="search-filter">
        <label className="search-filter__label" htmlFor="tablero-buscar">
          Buscar
        </label>
        <input
          id="tablero-buscar"
          type="text"
          placeholder={searchPlaceholder}
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          ref={searchInputRef}
        />
      </div>

      <div className="filter-grid">
        <BuscadorPrecios />
        <div className="filter-control">
          <label>Prioridad</label>
          <div className="priority-group">
            {priorityFilters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                className={filter.id === priorityFilter ? 'active' : ''}
                onClick={() => onPriorityChange(filter.id)}
              >
                {filter.label}
              </button>
            ))}
            {onMisTrabajosChange && (
              <button
                type="button"
                className={`priority-mis-trabajos${misTrabajosFilter ? ' active' : ''}`}
                onClick={() => onMisTrabajosChange(!misTrabajosFilter)}
                title="Solo fichas donde estás asignado como operario o figuras como quien trabaja la OP"
              >
                Mis trabajos
              </button>
            )}
          </div>
        </div>
        <div className="filter-right-section">
          <TableroInstrumentos principales={principales} secundarios={secundarios} />
        </div>
      </div>

      <div className="status-chips">
        {columns.map((column) => (
          <button
            key={column.id}
            type="button"
            className={statusFocus.includes(column.id) ? 'chip active' : 'chip'}
            style={{ borderColor: column.accent }}
            onClick={() => onStatusToggle(column.id)}
          >
            {column.logo ? (
              <img src={column.logo} alt="" width={12} height={12} />
            ) : (
              <span className="chip-dot" style={{ background: column.accent }} />
            )}
            {column.label}
          </button>
        ))}
        <button type="button" className="chip reset" onClick={onStatusReset}>
          Limpiar foco
        </button>
      </div>
    </section>

    {showVentaRapida && usuario && (
      <VentaRapidaModal
        uiVariant="mostrador"
        usuarioId={usuario.id}
        usuarioNombre={nombreVisible}
        prefillDesdeVenta={prefillVentaAgente}
        onClose={() => {
          setShowVentaRapida(false)
          setPrefillVentaAgente(null)
        }}
        onSuccess={() => {
          setShowVentaRapida(false)
          setPrefillVentaAgente(null)
        }}
      />
    )}
    </>
  )
}

export default FiltersBar
