import { memo, useState, useEffect, useMemo, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Draggable } from '@hello-pangea/dnd'
import type { DraggableProvided, DraggableStateSnapshot } from '@hello-pangea/dnd'
import clsx from 'clsx'
import type { ActivityEvent, Task, TaskStatus, TeamMember, ColumnConfig } from '../types/board'
import type { SectorRecord } from '../types/api'
import { getApiService } from '../services/apiLoader'
import { parseTaskIdToOrdenId } from '../utils/dataMappers'
import { useAuth } from '../hooks/useAuth'
import { etiquetaUsuarioNombre } from '../utils/etiquetaUsuarioNombre'
import { useUsuariosDisplay } from '../hooks/useUsuariosDisplay'
import { useTagColors } from '../hooks/useTagColors'
import QRPrintView from './QRPrintView'
import EtapaTallerGraficoSelector from './EtapaTallerGraficoSelector'
import HistorialEtapasTallerGrafico from './HistorialEtapasTallerGrafico'
import EtapaInstalacionesSelector from './EtapaInstalacionesSelector'
import HistorialEtapasInstalaciones from './HistorialEtapasInstalaciones'
import EtapaTallerImprentaSelector from './EtapaTallerImprentaSelector'
import PanolSlotPicker from './PanolSlotPicker'
import HistorialEtapasTallerImprenta from './HistorialEtapasTallerImprenta'
import EtapaImpresionDigitalSelector from './EtapaImpresionDigitalSelector'
import EtapaMetalurgicaSelector from './EtapaMetalurgicaSelector'
import HistorialEtapasMetalurgica from './HistorialEtapasMetalurgica'
import { useIsOrdenPendingSync } from '../contexts/PendingTableroSyncContext'
import './TaskCard.css'
import Subtasks from './Subtasks'
import ReclamoTriangleIcon from './ReclamoTriangleIcon'
import OpCobroPill from './OpCobroPill'
import OpEntregaInfoButton from './OpEntregaInfoButton'
import {
  DESTINOS_RECLAMO_UI,
  esEstadoTerminalReclamo,
  resolverDestinoProduccionReclamo,
  type SectorProduccionReclamo
} from '../utils/reclamoDestinoProduccion'
import { getBoardDragEndedAt } from '../utils/boardDragSync'
import { activityEventsEqual, draggableInlineStylesEqual } from './boardRbdMemo'
const CONTEXT_MENU_MIN_WIDTH = 200
const CONTEXT_MENU_TITLE_H = 40
const CONTEXT_MENU_ITEM_H = 44
const CONTEXT_MENU_PAD = 8

/** Menú en viewport: al costado de la ficha; `fixed` dentro del tablero quedaba desfasado por transform/contain del DnD */
function getContextMenuViewportPosition(
  cardEl: HTMLElement,
  _clientX: number,
  clientY: number,
  itemCount: number
): { left: number; top: number } {
  const rect = cardEl.getBoundingClientRect()
  const estWidth = Math.max(CONTEXT_MENU_MIN_WIDTH, 220)
  const estHeight = CONTEXT_MENU_TITLE_H + itemCount * CONTEXT_MENU_ITEM_H + CONTEXT_MENU_PAD * 2

  let left = rect.right + CONTEXT_MENU_PAD
  let top = clientY - 12
  top = Math.max(CONTEXT_MENU_PAD, Math.min(top, window.innerHeight - estHeight - CONTEXT_MENU_PAD))

  if (left + estWidth > window.innerWidth - CONTEXT_MENU_PAD) {
    left = rect.left - estWidth - CONTEXT_MENU_PAD
  }
  if (left < CONTEXT_MENU_PAD) left = CONTEXT_MENU_PAD

  return { left, top }
}

/** DnD provisto por Column (Draggable fuera) para poder memoizar la ficha sin romper el arrastre */
export type TaskCardBoardDnD = {
  provided: DraggableProvided
  snapshot: DraggableStateSnapshot
}

type TaskCardProps = {
  task: Task
  index: number
  owner?: TeamMember
  onEdit?: (task: Task) => void
  onDelete?: (taskId: string) => void
  sectores?: SectorRecord[]
  isDraggable?: boolean
  onMarkDelivered?: (taskId: string, delivered: boolean) => Promise<void>
  activity?: ActivityEvent[]
  members?: TeamMember[]
  onMoveTask?: (taskId: string, destination: TaskStatus, sourceColumn?: TaskStatus) => void
  columns?: ColumnConfig[]
  isSelected?: boolean
  onSelect?: (taskId: string | null) => void
  /** Clic en la ficha (vista solo lectura); no usar en menú contextual */
  onViewTask?: (task: Task) => void
  /** Si viene definido, no se envuelve en Draggable (lo pone Column.tsx) */
  boardDnD?: TaskCardBoardDnD | null
  /** Ocultar marca/indicadores y acciones de reclamo (ej. tablero asesor/presupuestos) */
  hideReclamoUI?: boolean
  /** Enviar la ficha a la agenda del asesor (cita de visita). */
  onAgendarVisita?: (task: Task) => void
  /** Fuerza desactivar arrastre (ej. kanban de etapas en teléfono). Solo aplica al `Draggable` interno. */
  dragDisabled?: boolean
  /**
   * Teléfono / sin DnD: botón «Mover» que abre hoja con columnas destino.
   * `onPick` recibe el id de columna (estado de OP o id de etapa según el tablero).
   */
  explicitMoveSheet?: {
    targets: ReadonlyArray<{ id: string; label: string }>
    onPick: (destinationId: string) => void
  } | null
  /** Biblioteca u otras vistas: solo lectura, sin cambiar etapas, checklist, reclamo, etc. */
  readOnly?: boolean
  /** Con `readOnly`: abre vista detallada solo consulta (p. ej. biblioteca de OPs) */
  onInspectReadOnly?: (task: Task) => void
}

const shortDateFormatter = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  timeZone: 'America/Argentina/Buenos_Aires'
})

const formatShortDate = (value: string) => {
  // Si viene date-only (YYYY-MM-DD), evitar el corrimiento por UTC interpretándolo en horario AR
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    // Mediodía UTC = mañana en AR, evita caer en el día anterior
    const safe = new Date(`${value}T12:00:00Z`)
    return shortDateFormatter.format(safe)
  }
  return shortDateFormatter.format(new Date(value))
}

const compactDateTimeFormatter = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Argentina/Buenos_Aires'
})
const formatCompactDateTime = (value: string) => compactDateTimeFormatter.format(new Date(value))

const TaskCardInner = ({
  task,
  index,
  owner,
  onEdit,
  onDelete,
  sectores = [],
  isDraggable = true,
  onMarkDelivered,
  activity = [],
  members = [],
  onMoveTask,
  columns = [],
  isSelected = false,
  onSelect,
  onViewTask,
  boardDnD = null,
  hideReclamoUI = false,
  onAgendarVisita,
  dragDisabled = false,
  explicitMoveSheet = null,
  readOnly = false,
  onInspectReadOnly
}: TaskCardProps) => {
  const isReadOnly = Boolean(readOnly)
  const { getTagColor, loadTagColor } = useTagColors()

  useEffect(() => {
    if (!isReadOnly) return
    setShowChecklist(false)
    setShowAudit(false)
    setShowAsignarImpresora(false)
    setShowQRPrint(false)
    setQrPrintData(null)
    setShowHistorialTallerModal(false)
    setShowHistorialInstalacionesModal(false)
    setShowHistorialTallerImprentaModal(false)
    setShowHistorialMetalurgicaModal(false)
    setShowEtapasTallerModal(false)
    setShowEtapasInstalacionesModal(false)
    setShowEtapasTallerImprentaModal(false)
    setShowEtapasImpresionDigitalModal(false)
    setShowEtapasMetalurgicaModal(false)
    setContextMenu(null)
  }, [isReadOnly])
  const [tagColorsCache, setTagColorsCache] = useState<Map<string, string>>(new Map())
  const [isExpanded, setIsExpanded] = useState(false)
  const [showChecklist, setShowChecklist] = useState(false)
  const [showAudit, setShowAudit] = useState(false)
  const [showAsignarImpresora, setShowAsignarImpresora] = useState(false)
  const [impresorasDisponibles, setImpresorasDisponibles] = useState<any[]>([])
  const [impresoraSeleccionada, setImpresoraSeleccionada] = useState<number | null>(null)
  const [asignandoImpresora, setAsignandoImpresora] = useState(false)
  const [metrosManuales, setMetrosManuales] = useState<string>('')
  const [showQRPrint, setShowQRPrint] = useState(false)
  const [qrPrintData, setQrPrintData] = useState<{ opNumber: string; cliente: string } | null>(null)
  const [showHistorialTallerModal, setShowHistorialTallerModal] = useState(false)
  const [showHistorialInstalacionesModal, setShowHistorialInstalacionesModal] = useState(false)
  const [showHistorialTallerImprentaModal, setShowHistorialTallerImprentaModal] = useState(false)
  const [showHistorialMetalurgicaModal, setShowHistorialMetalurgicaModal] = useState(false)
  const [showEtapasTallerModal, setShowEtapasTallerModal] = useState(false)
  const [showEtapasInstalacionesModal, setShowEtapasInstalacionesModal] = useState(false)
  const [showEtapasTallerImprentaModal, setShowEtapasTallerImprentaModal] = useState(false)
  const [showEtapasImpresionDigitalModal, setShowEtapasImpresionDigitalModal] = useState(false)
  const [showEtapasMetalurgicaModal, setShowEtapasMetalurgicaModal] = useState(false)
  const [marcandoEntregado, setMarcandoEntregado] = useState(false)
  const [marcandoReclamo, setMarcandoReclamo] = useState(false)
  const [showReclamoModal, setShowReclamoModal] = useState(false)
  const [reclamoMotivo, setReclamoMotivo] = useState('')
  const [reclamoDestino, setReclamoDestino] = useState<SectorProduccionReclamo | ''>('')
  const [contextMenu, setContextMenu] = useState<{ left: number; top: number } | null>(null)
  const [moveSheetOpen, setMoveSheetOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(true)
  // Biblioteca (readOnly): siempre vista compacta como el kanban; el detalle abre en modal.
  const showAsMinimized = isReadOnly || isMinimized
  const navigate = useNavigate()
  useUsuariosDisplay()
  const { nombreVisible, canManageImpresoras, isAdmin, canManageInstalaciones, canManageTallerImprenta, canManageMetalurgica } = useAuth()
  const moveBlocked = Boolean(task.opBloqueada) && !isAdmin
  const etiquetaOrden = task.esFichaNoOP ? 'Ficha' : 'OP'
  const displayNumeroOrden = (() => {
    const raw = (task.opNumber || '').trim()
    if (!raw) return raw
    if (etiquetaOrden !== 'Ficha') return raw
    const stripped = raw.replace(/^FICHA[\s-_#:]*/i, '')
    return stripped || raw
  })()

  const toggleMinimized = () => {
    setIsMinimized((prev) => {
      const next = !prev
      try {
        const key = `taskcard:minimized:${task.id}`
        if (next) localStorage.setItem(key, '1')
        else localStorage.removeItem(key)
      } catch {
        // ignore
      }
      // Si minimiza, colapsar detalles también
      if (next) setIsExpanded(false)
      return next
    })
  }

  // Cerrar menú contextual al hacer clic fuera
  useEffect(() => {
    if (!contextMenu) return
    const close = () => setContextMenu(null)
    const t = setTimeout(() => document.addEventListener('click', close), 0)
    return () => {
      clearTimeout(t)
      document.removeEventListener('click', close)
    }
  }, [contextMenu])

  useEffect(() => {
    if (!explicitMoveSheet?.targets.length) setMoveSheetOpen(false)
  }, [explicitMoveSheet])

  useEffect(() => {
    if (!moveSheetOpen) return undefined
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoveSheetOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moveSheetOpen])

  const ordenId = Number(task.id)
  const pendingSync = useIsOrdenPendingSync(Number.isFinite(ordenId) ? ordenId : null)
  const hasOrdenId = !Number.isNaN(ordenId)
  const isTallerGrafico = task.assignedSector === 'Estética y Lavado' || task.status === 'taller-grafico'
  const isInstalaciones = task.assignedSector === 'Gestoría' || task.status === 'instalaciones'
  const isTallerImprenta = task.assignedSector === 'Chapa y Pintura' || task.status === 'taller-imprenta'
  const isImprentaArea = task.assignedSector === 'Taller Mecánico' || task.status === 'imprenta'
  const isMetalurgica = task.assignedSector === 'Fotos y Publicación' || task.status === 'metalurgica'
  const reclamoEnTerminal =
    task.status === 'almacen-entrega' ||
    task.status === 'finalizado-taller' ||
    task.entregado === true ||
    esEstadoTerminalReclamo(task.assignedSector)

  const sugerirDestinoReclamo = (): SectorProduccionReclamo => {
    const raw = resolverDestinoProduccionReclamo({
      sectorInicial: task.sectorInicial,
      sectores: task.sectores,
      descripcion: task.summary || task.title,
      materiales: Array.isArray(task.materials) ? task.materials.join(' ') : String(task.materials || '')
    })
    if (raw === 'Taller Mecánico') return 'Chapa y Pintura'
    return (DESTINOS_RECLAMO_UI.some((d) => d.value === raw) ? raw : 'Chapa y Pintura') as SectorProduccionReclamo
  }

  // Helper para obtener color e icono de etapa por sector
  const getEtapaInfo = (sector: string, etapa: string | null | undefined): { color: string; icon: string } | null => {
    if (!etapa) return null
    
    // Estética y Lavado
    if (sector === 'Estética y Lavado') {
      const colores: Record<string, string> = {
        'Falta insumo': '#ef4444',
        'En Proceso': '#3b82f6',
        'Lavado exterior': '#f59e0b',
        'Interior y tapizados': '#8b5cf6',
        'Pulido y encerado': '#10b981',
        'Retoques': '#ec4899',
        'Polarizado': '#06b6d4',
        'Estética terminada': '#22c55e'
      }
      const iconos: Record<string, string> = {
        'Falta insumo': '⚠️',
        'En Proceso': '⚙️',
        'Lavado exterior': '✂️',
        'Interior y tapizados': '🏷️',
        'Pulido y encerado': '🚚',
        'Retoques': '🔧',
        'Polarizado': '📄',
        'Estética terminada': '✅'
      }
      return { color: colores[etapa] || '#6b7280', icon: iconos[etapa] || '📍' }
    }
    
    // Gestoría
    if (sector === 'Gestoría') {
      const colores: Record<string, string> = {
        'Falta documentación': '#ef4444',
        'Turno en el Registro': '#3b82f6',
        'Firmas completas': '#10b981',
        'Observados por el Registro': '#f59e0b',
        'Rehacer presentación': '#ec4899'
      }
      const iconos: Record<string, string> = {
        'Falta documentación': '⚠️',
        'Turno en el Registro': '📅',
        'Firmas completas': '✅',
        'Observados por el Registro': '⏸️',
        'Rehacer presentación': '🔄'
      }
      return { color: colores[etapa] || '#6b7280', icon: iconos[etapa] || '📍' }
    }
    
    // Chapa y Pintura
    if (sector === 'Chapa y Pintura') {
      const colores: Record<string, string> = {
        'Proceso': '#3b82f6',
        'Chapa terminada': '#10b981',
        'Almacén': '#f59e0b',
        'Derivado': '#8b5cf6',
        'Falta repuesto': '#ef4444',
        'En Revisión': '#ec4899'
      }
      const iconos: Record<string, string> = {
        'Proceso': '⚙️',
        'Chapa terminada': '✅',
        'Almacén': '📦',
        'Derivado': '🚚',
        'Falta repuesto': '⚠️',
        'En Revisión': '🔍'
      }
      return { color: colores[etapa] || '#6b7280', icon: iconos[etapa] || '📍' }
    }
    
    // Taller Mecánico - Impresión Digital
    if (sector === 'Taller Mecánico') {
      const colores: Record<string, string> = {
        'En Proceso': '#3b82f6',
        'Pausa': '#f59e0b',
        'Diagnóstico': '#8b5cf6',
        'Esperando repuesto': '#06b6d4',
        'Chapa y Pintura': '#22c55e',
        'Prueba de ruta': '#eab308',
        'Mecánica terminada': '#10b981'
      }
      const iconos: Record<string, string> = {
        'En Proceso': '⚙️',
        'Pausa': '⏸️',
        'Diagnóstico': '📋',
        'Esperando repuesto': '🚚',
        'Chapa y Pintura': '🖨️',
        'Prueba de ruta': '📦',
        'Mecánica terminada': '✅'
      }
      return { color: colores[etapa] || '#6b7280', icon: iconos[etapa] || '📍' }
    }
    
    // Fotos y Publicación
    if (sector === 'Fotos y Publicación') {
      const colores: Record<string, string> = {
        'En Proceso': '#3b82f6',
        'Sesión de fotos': '#ef4444',
        'Ficha técnica': '#f59e0b',
        'Edición': '#8b5cf6',
        'Publicado en la web': '#06b6d4',
        'Publicado en redes': '#10b981',
        'Finalizado': '#6366f1'
      }
      const iconos: Record<string, string> = {
        'En Proceso': '⚙️',
        'Sesión de fotos': '✂️',
        'Ficha técnica': '🔥',
        'Edición': '🎨',
        'Publicado en la web': '🔧',
        'Publicado en redes': '✅',
        'Finalizado': '🏁'
      }
      return { color: colores[etapa] || '#6b7280', icon: iconos[etapa] || '📍' }
    }
    
    return null
  }

  // Obtener información de la etapa actual según el sector
  const getEtapaActual = () => {
    if (isTallerGrafico && task.etapaTallerGrafico) {
      return {
        etapa: task.etapaTallerGrafico,
        fechaInicio: task.etapaTallerGraficoFechaInicio,
        info: getEtapaInfo('Estética y Lavado', task.etapaTallerGrafico)
      }
    }
    if (isInstalaciones && task.etapaInstalaciones) {
      return {
        etapa: task.etapaInstalaciones,
        fechaInicio: task.etapaInstalacionesFechaInicio,
        info: getEtapaInfo('Gestoría', task.etapaInstalaciones)
      }
    }
    if (isTallerImprenta && task.etapaTallerImprenta) {
      return {
        etapa: task.etapaTallerImprenta,
        fechaInicio: task.etapaTallerImprentaFechaInicio,
        info: getEtapaInfo('Chapa y Pintura', task.etapaTallerImprenta)
      }
    }
    if (isImprentaArea && task.etapaImpresionDigital) {
      return {
        etapa: task.etapaImpresionDigital,
        fechaInicio: task.etapaImpresionDigitalFechaInicio,
        info: getEtapaInfo('Taller Mecánico', task.etapaImpresionDigital)
      }
    }
    if (isMetalurgica && task.etapaMetalurgica) {
      return {
        etapa: task.etapaMetalurgica,
        fechaInicio: task.etapaMetalurgicaFechaInicio,
        info: getEtapaInfo('Fotos y Publicación', task.etapaMetalurgica)
      }
    }
    return null
  }
  const workerName =
    etiquetaUsuarioNombre(task.workingUser) !== '—'
      ? etiquetaUsuarioNombre(task.workingUser)
      : owner?.name?.trim() || null
  const workerDisplay = workerName ?? 'Sin asignar'
  const isWorkerAssigned = Boolean(workerName)
  const creatorDisplay =
    task.createdBy === 'Sistema' ? 'Sistema' : etiquetaUsuarioNombre(task.createdBy)

  // Fuerza rerender al expirar el "NEW" (timestamp en BD / uiMovedAt, sin localStorage)
  const [, setNowTick] = useState(0)
  const NEW_MOVE_MS = 60 * 60 * 1000 // 1 hora
  const effectiveMovedAt = typeof task.uiMovedAt === 'number' ? task.uiMovedAt : null
  const isNewMove = effectiveMovedAt != null && Date.now() - effectiveMovedAt < NEW_MOVE_MS

  useEffect(() => {
    if (!isNewMove || effectiveMovedAt == null) return
    const remainingMs = Math.max(0, NEW_MOVE_MS - (Date.now() - effectiveMovedAt))
    const t = window.setTimeout(() => {
      setNowTick((x) => x + 1)
    }, remainingMs + 50)
    return () => window.clearTimeout(t)
  }, [isNewMove, effectiveMovedAt])
  
  // Detectar si hay modificaciones (updatedAt es más reciente que createdAt)
  const hasModifications = new Date(task.updatedAt).getTime() > new Date(task.createdAt).getTime() + 1000 // +1 segundo para evitar falsos positivos
  
  // Obtener el color del sector asignado (Column ya pasa activity filtrada por tarea)
  const sectorInfo = useMemo(
    () => sectores.find((s) => s.nombre === task.assignedSector),
    [sectores, task.assignedSector]
  )
  const sectorColor = sectorInfo?.color || '#6B7280'

  const auditEvents = activity

  const renderCardContent = (
    draggableProps?: { ref?: any; className?: string; [key: string]: any },
    snapshotIsDragging = false
  ) => {
    const { ref, className: extraClassName, onClick: dndOnClick, ...restProps } = draggableProps || {}
    // Usar snapshot explícito: si ...draggableProps pisa `className`, antes perdíamos `is-dragging` y la OP
    // expandida seguía pintando toolbar/foto/meta en cada frame (muy pesado; las fichas suelen ir minimizadas).
    const isDragLightMode = Boolean(
      snapshotIsDragging || (extraClassName && String(extraClassName).includes('is-dragging'))
    )
    return (
      <>
        <article
          className={clsx('task-card', `priority-${task.priority}`, {
            'planilla-preliminar': task.planillaPreliminar,
            'ficha-tecnica-incompleta': task.fichaTecnicaIncompleta,
            'ficha-tecnica-cargada': task.fichaTecnicaCargada,
            'presupuesto-enviado': task.presupuestoEnviadoCliente,
            'presupuesto-armado': task.presupuestoArmado,
            'presupuesto-en-espera': task.presupuestoEnEspera,
            'en-reclamo': task.enReclamo && !hideReclamoUI,
            'is-collapsed': !isExpanded,
            'is-minimized': showAsMinimized,
            'is-new-move': isNewMove,
            'is-selected': isSelected,
            'is-drag-surface': isDragLightMode
          }, extraClassName)}
          ref={ref}
          {...restProps}
          onClick={(e: MouseEvent<HTMLElement>) => {
            dndOnClick?.(e)
            if (e.defaultPrevented) return
            if (isReadOnly && onInspectReadOnly) {
              if (Date.now() - getBoardDragEndedAt() > 420) {
                onInspectReadOnly(task)
              }
              return
            }
            if (isMinimized) {
              toggleMinimized()
              return
            }
            onSelect?.(task.id)
            if (
              onViewTask &&
              Date.now() - getBoardDragEndedAt() > 420
            ) {
              onViewTask(task)
            }
          }}
          onContextMenuCapture={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (isReadOnly) return
            const canMove = Boolean(onMoveTask && columns.length > 0 && !moveBlocked)
            const canAgendar = Boolean(onAgendarVisita)
            if (!canMove && !canAgendar) return
            const el = e.currentTarget as HTMLElement
            const moveCount = canMove ? columns.filter((c) => c.id !== task.status).length : 0
            const itemCount = (canAgendar ? 1 : 0) + moveCount
            if (itemCount === 0) return
            setContextMenu(
              getContextMenuViewportPosition(el, e.clientX, e.clientY, itemCount)
            )
          }}
        >
          {pendingSync && (
            <div className="task-card-sync-pending" title="Movimiento guardado sin red · se sincroniza al volver">
              Sync pendiente
            </div>
          )}
          {task.ordenEliminada && (
            <div
              className="task-card-eliminada-strip"
              title={
                task.motivoEliminacion?.trim()
                  ? `Eliminada — ${task.motivoEliminacion.trim()}`
                  : 'Eliminada (no visible en tablero)'
              }
            >
              <span className="task-card-eliminada-label">Eliminada</span>
              {task.motivoEliminacion?.trim() ? (
                <span className="task-card-eliminada-motivo">{task.motivoEliminacion.trim()}</span>
              ) : null}
            </div>
          )}

          {isReadOnly && (task.entregado || task.visibleEnTablero === false) && (
            <div className="task-card-library-flags" aria-label="Estado en biblioteca">
              {task.visibleEnTablero === false && (
                <span className="task-card-libchip task-card-libchip--hidden" title="Oculta en tablero (visible_en_tablero=false)">
                  Oculta
                </span>
              )}
              {task.entregado && (
                <OpEntregaInfoButton
                  taskId={task.id}
                  opNumber={task.opNumber}
                  className="task-card-libchip task-card-libchip--delivered"
                />
              )}
            </div>
          )}
          {(showAsMinimized || isDragLightMode) && (
            <div
              className="task-minimized-label"
              title={`${etiquetaOrden} #${displayNumeroOrden || task.opNumber} — ${task.title}`}
            >
              {task.photoUrl && (
                <span className="task-min-thumb" aria-hidden="true">
                  <img src={task.photoUrl} alt="" loading="lazy" />
                </span>
              )}
              <span className="task-min-op" aria-label={`${etiquetaOrden} ${displayNumeroOrden || task.opNumber}`}>
                {etiquetaOrden === 'Ficha' ? 'Ficha' : 'OP'} #{displayNumeroOrden || task.opNumber || '—'}
              </span>
              {isReadOnly && (
                <span className="task-min-col" title="Columna / estado en el tablero">
                  {(columns.length
                    ? columns.find((c) => c.id === task.status)?.label
                    : undefined) ||
                    task.assignedSector ||
                    String(task.status || '').replace(/-/g, ' ')}
                </span>
              )}
              {isReadOnly && task.visibleEnTablero === false && (
                <span className="task-min-flag task-min-flag--hidden" title="Oculta en tablero (visible_en_tablero=false)">
                  Oculta
                </span>
              )}
              {isReadOnly && task.entregado && (
                <OpEntregaInfoButton
                  taskId={task.id}
                  opNumber={task.opNumber}
                  className="task-min-flag task-min-flag--delivered"
                />
              )}
              <OpCobroPill
                marcadaPagada={task.marcadaPagada}
                sinPago={task.sinPago}
                pagoCuentaCorriente={task.pagoCuentaCorriente}
                montoPagoParcial={task.montoPagoParcial}
                montoSaldoPendiente={task.montoSaldoPendiente}
              />
              <span className="task-min-sep">·</span>
              <span className="task-min-client">{task.title}</span>
              {task.enReclamo && !hideReclamoUI && (
                <span
                  className="task-min-reclamo-wrap"
                  title={
                    task.reclamoMotivo?.trim()
                      ? `Reclamo — ${task.reclamoMotivo.trim()}`
                      : 'Reclamo: el trabajo debe rehacerse'
                  }
                >
                  <ReclamoTriangleIcon className="task-min-reclamo-icon" size={16} />
                </span>
              )}
              {isNewMove && <span className="task-new-pill">NEW</span>}
              {onAgendarVisita && !isReadOnly && (
                <button
                  type="button"
                  className="task-min-agendar"
                  onClick={(e) => {
                    e.stopPropagation()
                    onAgendarVisita(task)
                  }}
                  title="Agendar visita"
                  aria-label="Agendar visita"
                >
                  Agenda
                </button>
              )}
              {(task.fichaTecnicaCargada ||
                task.presupuestoArmado ||
                task.presupuestoEnviadoCliente ||
                task.presupuestoEnEspera) && (
                <div className="task-min-checklist" aria-label="Estado presupuesto">
                  {task.fichaTecnicaCargada ? (
                    <span className="task-min-chip task-min-chip--ficha">Ficha</span>
                  ) : null}
                  {task.presupuestoArmado ? (
                    <span className="task-min-chip task-min-chip--armado">Armado</span>
                  ) : null}
                  {task.presupuestoEnviadoCliente ? (
                    <span className="task-min-chip task-min-chip--enviado">Enviado</span>
                  ) : null}
                  {task.presupuestoEnEspera ? (
                    <span className="task-min-chip task-min-chip--espera">En espera</span>
                  ) : null}
                </div>
              )}
            </div>
          )}
          {/* Durante drag global: sin botones extra ni flechas (menos nodos y menos reconciliación) */}
          {!showAsMinimized && !isDragLightMode && (
            <button
              type="button"
              className="task-minimize-btn"
              onClick={(e) => {
                e.stopPropagation()
                toggleMinimized()
              }}
              title="Minimizar"
              aria-label="Minimizar"
            >
              ⊟
            </button>
          )}
          {!showAsMinimized && !isDragLightMode && isNewMove && (
            <span className="task-new-pill task-new-pill-floating">NEW</span>
          )}
          {!isDragLightMode && task.priority === 'alta' && (
            <div className="priority-led-indicator" title="Prioridad Alta"></div>
          )}
          {!isDragLightMode && task.assignedSector && (
            <div
              className="sector-corner-marker"
              style={{ backgroundColor: sectorColor }}
              title={task.assignedSector}
            ></div>
          )}
          {!isDragLightMode && task.esDuplicado && (
            <div
              className="duplicate-indicator"
              title={`Ficha duplicada de ${etiquetaOrden} #${task.opNumber}`}
            >
              📋
            </div>
          )}
          {!isDragLightMode && task.opBloqueada && (
            <div className="op-bloqueada-indicator" title="OP trabada: solo el operario asignado puede destablar (admin/gerencia puede editar)">
              🔒
            </div>
          )}
          {!isDragLightMode && !showAsMinimized && task.enReclamo && !hideReclamoUI && (
            <div
              className="reclamo-indicator"
              title={
                task.reclamoMotivo?.trim()
                  ? `Reclamo — ${task.reclamoMotivo.trim()}`
                  : 'Reclamo: el trabajo debe rehacerse'
              }
            >
              <ReclamoTriangleIcon className="reclamo-indicator-svg" size={17} />
            </div>
          )}
          {!isDragLightMode && onMoveTask && columns.length > 0 && !moveBlocked && !isReadOnly && (() => {
            const idx = columns.findIndex((c) => c.id === task.status)
            const prevCol = idx > 0 ? columns[idx - 1] : null
            const nextCol = idx >= 0 && idx < columns.length - 1 ? columns[idx + 1] : null
            return prevCol || nextCol ? (
              <div className="task-move-arrows">
                {prevCol && (
                  <button
                    type="button"
                    className="task-action-btn task-move-arrow"
                    onClick={(e) => {
                      e.stopPropagation()
                      onMoveTask(task.id, prevCol.id, task.status)
                    }}
                    title={`Mover a ${prevCol.label}`}
                  >
                    ←
                  </button>
                )}
                {nextCol && (
                  <button
                    type="button"
                    className="task-action-btn task-move-arrow"
                    onClick={(e) => {
                      e.stopPropagation()
                      onMoveTask(task.id, nextCol.id, task.status)
                    }}
                    title={`Mover a ${nextCol.label}`}
                  >
                    →
                  </button>
                )}
              </div>
            ) : null
          })()}
          {!showAsMinimized && !isDragLightMode && (
            <div className={clsx('task-toolbar', !onEdit && 'task-toolbar--no-edit')}>
              <div className="task-actions-extra" aria-label="Acciones secundarias">
            {explicitMoveSheet &&
              explicitMoveSheet.targets.length > 0 &&
              !moveBlocked &&
              !isReadOnly && (
                <button
                  type="button"
                  className="task-action-btn task-explicit-move-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    setContextMenu(null)
                    setMoveSheetOpen(true)
                  }}
                  title="Elegir columna destino"
                  aria-haspopup="dialog"
                  aria-expanded={moveSheetOpen}
                >
                  Mover
                </button>
              )}
            {onAgendarVisita && !isReadOnly && (
              <button
                type="button"
                className="task-action-btn task-agendar-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  onAgendarVisita(task)
                }}
                title="Agendar visita"
              >
                Agenda
              </button>
            )}
            {task.status === 'presupuestos' && task.fichaTecnicaPdfUrl && (
              <button
                type="button"
                className="task-action-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  window.open(task.fichaTecnicaPdfUrl as string, '_blank', 'noopener,noreferrer')
                }}
                title="Ver ficha técnica (PDF)"
              >
                📄
              </button>
            )}
            {onDelete && !isReadOnly && (
              <button
                type="button"
                className="task-action-btn task-delete"
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete(task.id)
                }}
                title="Eliminar"
              >
                🗑️
              </button>
            )}
            <button
              type="button"
              className="task-action-btn"
              onClick={(e) => {
                e.stopPropagation()
                setShowAudit(true)
              }}
              title="Auditoría"
            >
              📜
            </button>
            {hasOrdenId && !task.enReclamo && !hideReclamoUI && !isReadOnly && (
              <button
                type="button"
                className="task-action-btn task-reclamo-btn"
                disabled={(moveBlocked && !isAdmin) || marcandoReclamo}
                aria-label="Marcar reclamo"
                onClick={(e) => {
                  e.stopPropagation()
                  if (moveBlocked && !isAdmin) return
                  setReclamoMotivo('')
                  setReclamoDestino(reclamoEnTerminal ? sugerirDestinoReclamo() : '')
                  setShowReclamoModal(true)
                }}
                title="Marcar reclamo (debe rehacerse el trabajo)"
              >
                {marcandoReclamo ? (
                  <span className="task-reclamo-spinner task-reclamo-spinner--compact" aria-hidden />
                ) : (
                  <ReclamoTriangleIcon size={14} />
                )}
              </button>
            )}
            {hasOrdenId && task.enReclamo && isAdmin && !hideReclamoUI && !isReadOnly && (
              <button
                type="button"
                className="task-action-btn task-reclamo-quitar-btn"
                disabled={marcandoReclamo}
                aria-label="Quitar marca de reclamo"
                onClick={async (e) => {
                  e.stopPropagation()
                  if (!window.confirm('¿Quitar la marca de reclamo de esta ficha?')) return
                  setMarcandoReclamo(true)
                  try {
                    const nombre = nombreVisible?.trim() || 'Usuario'
                    const r = await (await getApiService()).desmarcarReclamoOrden(ordenId, nombre)
                    if (!r.success) {
                      window.alert(r.error || 'No se pudo quitar el reclamo.')
                    }
                  } finally {
                    setMarcandoReclamo(false)
                  }
                }}
                title="Quitar marca de reclamo (admin/gerencia)"
              >
                {marcandoReclamo ? (
                  <span className="task-reclamo-spinner task-reclamo-spinner--light task-reclamo-spinner--compact" aria-hidden />
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                    <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            )}
            {task.opNumber && !isReadOnly && (
              <button
                type="button"
                className="task-action-btn"
                onClick={async (e) => {
                  e.stopPropagation()
                  // Obtener los datos correctos de la orden
                  try {
                    const response = await (await getApiService()).getOrdenByOpNumber(task.opNumber!)
                    if (response.success && response.data) {
                      setQrPrintData({
                        opNumber: response.data.numero_op,
                        cliente: response.data.cliente
                      })
                      setShowQRPrint(true)
                    } else {
                      console.error('Error al obtener orden:', response.error)
                      // Fallback: usar datos de la tarea
                      setQrPrintData({
                        opNumber: task.opNumber,
                        cliente: task.title
                      })
                      setShowQRPrint(true)
                    }
                  } catch (error) {
                    console.error('Error al obtener orden:', error)
                    // Fallback: usar datos de la tarea
                    setQrPrintData({
                      opNumber: task.opNumber,
                      cliente: task.title
                    })
                    setShowQRPrint(true)
                  }
                }}
                title="Imprimir QR para Cliente"
              >
                🖨️
              </button>
            )}
              </div>
              {onEdit && !isReadOnly && (
                <button
                  type="button"
                  className="task-action-btn task-edit task-edit--always"
                  disabled={moveBlocked}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (moveBlocked) return
                    onEdit(task)
                  }}
                  title="Editar ficha"
                >
                  ✏️
                </button>
              )}
            </div>
          )}
          {!showAsMinimized && !isDragLightMode && task.photoUrl && (
            <div className="task-photo">
              <img src={task.photoUrl} alt={`Trabajo ${task.title}`} loading="lazy" />
            </div>
          )}

          {!showAsMinimized && !isDragLightMode && <div className="task-meta">
            {/* Sector asignado al principio */}
            {task.assignedSector && (
              <div className="task-sector-header">
                <span 
                  className="sector-pill-header" 
                  style={{ 
                    backgroundColor: `${sectorColor}20`,
                    borderColor: `${sectorColor}60`,
                    color: sectorColor
                  }}
                >
                  {task.assignedSector}
                </span>
                {/* Mostrar etapa actual para todos los sectores */}
                {(() => {
                  const etapaActual = getEtapaActual()
                  if (!etapaActual || !etapaActual.info) return null
                  
                  const { etapa, fechaInicio, info } = etapaActual
                  const tiempoEnEtapa = fechaInicio 
                    ? Math.floor((new Date().getTime() - new Date(fechaInicio).getTime()) / 1000)
                    : null
                  const tiempoFormateado = tiempoEnEtapa 
                    ? tiempoEnEtapa < 60 
                      ? `${tiempoEnEtapa} seg`
                      : tiempoEnEtapa < 3600
                      ? `${Math.floor(tiempoEnEtapa / 60)} min`
                      : `${Math.floor(tiempoEnEtapa / 3600)} horas`
                    : null
                  
                  return (
                    <span 
                      className="etapa-pill-header" 
                      style={{ 
                        backgroundColor: `${info.color}20`,
                        borderColor: `${info.color}60`,
                        color: info.color,
                        fontSize: '0.75rem',
                        marginLeft: '8px',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontWeight: '600'
                      }}
                      title={`Etapa actual: ${etapa}${tiempoFormateado ? ` (${tiempoFormateado})` : ''}`}
                    >
                      <span>{info.icon}</span>
                      <span>{etapa}</span>
                      {tiempoFormateado && (
                        <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>({tiempoFormateado})</span>
                      )}
                    </span>
                  )
                })()}
              </div>
            )}
            {/* Ubicación física cuando está finalizado */}
            {task.status === 'finalizado-taller' && task.finalLocation && (
              <div className="task-location-pill">
                <span className="location-dot">📍</span>
                <span className="location-text">Ubicación: {task.finalLocation}</span>
              </div>
            )}
            {(task.status === 'taller-imprenta' || task.status === 'finalizado-taller') && task.panolSlot && (
              <div className="task-location-pill task-panol-pill">
                <span className="location-dot">🧰</span>
                <span className="location-text">Pañol: {task.panolSlot}</span>
              </div>
            )}
            <div className="task-op-line">
              <span className="task-op">#{task.opNumber}</span>
              <span className="task-date">
                {task.dueDate ? formatShortDate(task.dueDate) : formatShortDate(task.createdAt)}
                {task.estimatedTime ? ` · ${task.estimatedTime}` : ''}
              </span>
              <OpCobroPill
                marcadaPagada={task.marcadaPagada}
                sinPago={task.sinPago}
                pagoCuentaCorriente={task.pagoCuentaCorriente}
                montoPagoParcial={task.montoPagoParcial}
                montoSaldoPendiente={task.montoSaldoPendiente}
              />
              {hasModifications && (
                <span className="task-notification-bell" title="Hay modificaciones recientes">🔔</span>
              )}
            </div>
            <div
              className={`task-metros-pill ${
                task.metrosCuadrados === undefined || task.metrosCuadrados === null ? 'is-empty' : ''
              }`}
              title="Metros cuadrados (cualquier sector; editar en ✏️)"
            >
              📏 m²:{' '}
              {task.metrosCuadrados === undefined || task.metrosCuadrados === null
                ? '—'
                : `${task.metrosCuadrados.toFixed(2)}`}
            </div>
            {(task.tipoImpresion?.trim() ||
              (task.lineasMetrosM2 && task.lineasMetrosM2.length > 0)) && (
              <div
                className="task-metros-pill"
                style={{ marginTop: 4, fontSize: '0.85em', opacity: 0.95, lineHeight: 1.35 }}
                title={[
                  task.tipoImpresion?.trim() ? `Tipo OP: ${task.tipoImpresion.trim()}` : null,
                  task.lineasMetrosM2?.length
                    ? task.lineasMetrosM2
                        .map(
                          (r) =>
                            `${(r.tipo || '').trim() || 'Ítem'}: ${Number(r.metrosCuadrados || 0).toFixed(2)} m²`
                        )
                        .join(' | ')
                    : null
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Impresión / m²'}
              >
                {task.tipoImpresion?.trim() ? (
                  <span>🖨 {task.tipoImpresion.trim()}</span>
                ) : null}
                {task.lineasMetrosM2 && task.lineasMetrosM2.length > 0 ? (
                  <span style={{ display: 'block', marginTop: task.tipoImpresion?.trim() ? 2 : 0 }}>
                    {task.lineasMetrosM2
                      .filter((r) => (Number(r.metrosCuadrados) || 0) > 0)
                      .map((r) => {
                        const nombre = (r.tipo || '').trim() || 'Ítem'
                        return `${nombre} · ${Number(r.metrosCuadrados).toFixed(2)} m²`
                      })
                      .join(' · ') ||
                      `${task.lineasMetrosM2.length} ítem${task.lineasMetrosM2.length === 1 ? '' : 's'} (sin m² cargados)`}
                  </span>
                ) : null}
              </div>
            )}
            <h4>{task.title}</h4>
            {task.tags.length > 0 && (
              <div className="task-tags">
                {task.tags.map((tag) => {
                  const tagStr = String(tag ?? '').trim()
                  if (!tagStr) return null
                  const color = tagColorsCache.get(tagStr.toLowerCase()) || getTagColor(tagStr)
                  if (!tagColorsCache.has(tagStr.toLowerCase())) {
                    loadTagColor(tagStr).then((loadedColor) => {
                      setTagColorsCache((prev) => {
                        const newMap = new Map(prev)
                        newMap.set(tagStr.toLowerCase(), loadedColor)
                        return newMap
                      })
                    })
                  }
                  const tagStyle = {
                    background: color,
                    border: `1px solid ${color}`,
                    color: '#ffffff'
                  }
                  return (
                    <span key={tagStr} className="task-tag" style={tagStyle} title={tagStr}>
                      {tagStr}
                    </span>
                  )
                })}
              </div>
            )}
            {task.dniCuit && (
              <div className="task-dni-cuit">
                <span className="dni-cuit-label">DNI/CUIT:</span>
                <span className="dni-cuit-value">{task.dniCuit}</span>
              </div>
            )}
            {(task.whatsappUrl || task.clientPhone) && (
              <div className="task-contact-links task-contact-links--meta">
                <a
                  className="contact-pill whatsapp contact-pill--compact"
                  href={
                    task.whatsappUrl ||
                    `https://wa.me/${encodeURIComponent(task.clientPhone!.replace(/[^0-9]/g, ''))}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Abrir WhatsApp"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                  </svg>
                  <span>{task.clientPhone || 'WhatsApp'}</span>
                </a>
              </div>
            )}
            {task.locationUrl && (
              <div className="task-contact-info-compact">
                <span className="contact-info-label">Ubicación:</span>
                <a
                  href={task.locationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="contact-info-link"
                  title="Abrir en Google Maps"
                >
                  📍 Ver mapa
                </a>
              </div>
            )}
            <div className="task-people">
              <div className="people-chip creator-chip">
                <span className="people-label">Creó:</span>
                <strong className="people-name">{creatorDisplay}</strong>
              </div>
              <div className={clsx('people-chip', 'worker-chip', { 'is-unassigned': !isWorkerAssigned })}>
                <span className="people-label">Trabaja:</span>
                <strong className="people-name">{workerDisplay}</strong>
              </div>
            </div>
            {/* Finalizado en Taller o Almacén de Entrega: misma acción que el dashboard mostrador/caja → procesar entrega */}
            {(task.status === 'almacen-entrega' || task.status === 'finalizado-taller') &&
              onMarkDelivered &&
              !isReadOnly && (
              <div className="task-delivered-checkbox">
                <label className="delivered-label" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={task.entregado ?? false}
                    disabled={marcandoEntregado}
                    onChange={async (e) => {
                      e.stopPropagation()
                      
                      if (marcandoEntregado) {
                        e.preventDefault()
                        return
                      }
                      
                      const nuevoValor = e.target.checked

                      // Marcar como entregado → pantalla Procesar entrega (firma, PDF, etc.)
                      if (nuevoValor) {
                        const ordenId = parseTaskIdToOrdenId(task.id)
                        if (!ordenId) {
                          console.error('No se pudo obtener id de orden para procesar entrega:', task.id)
                          return
                        }
                        navigate(`/mostrador/entrega/${ordenId}`)
                        return
                      }

                      setMarcandoEntregado(true)
                      try {
                        await onMarkDelivered(task.id, nuevoValor)
                      } catch (error) {
                        console.error('Error marcando como entregado:', error)
                      } finally {
                        setMarcandoEntregado(false)
                      }
                    }}
                  />
                  <span>
                    {marcandoEntregado
                      ? '⏳ Guardando...'
                      : task.entregado
                        ? '✓ Entregado (desmarcar para desarchivar)'
                        : '📋 Procesar entrega'}
                  </span>
                </label>
              </div>
            )}
          </div>}

          {!showAsMinimized && !isDragLightMode && <div className="task-body">
            <p className="task-description">{task.summary}</p>

            {/* Brief Público */}
            {task.briefPublico && (
              <div className="task-brief">
                <span className="section-label">📋 Brief Público:</span>
                <p className="brief-content">{task.briefPublico}</p>
                {(task.objetivoProyecto || task.publicoObjetivo || task.estiloDiseno || task.referencias) && (
                  <div className="brief-details">
                    {task.objetivoProyecto && (
                      <div className="brief-item">
                        <strong>Objetivo:</strong> {task.objetivoProyecto}
                      </div>
                    )}
                    {task.publicoObjetivo && (
                      <div className="brief-item">
                        <strong>Público:</strong> {task.publicoObjetivo}
                      </div>
                    )}
                    {task.estiloDiseno && (
                      <div className="brief-item">
                        <strong>Estilo:</strong> {task.estiloDiseno}
                      </div>
                    )}
                    {task.referencias && (
                      <div className="brief-item">
                        <strong>Referencias:</strong> 
                        {task.referencias.includes('http') ? (
                          <a href={task.referencias} target="_blank" rel="noopener noreferrer" className="brief-link">
                            {task.referencias}
                          </a>
                        ) : (
                          <span>{task.referencias}</span>
                        )}
                      </div>
                    )}
                    {task.deadlineBrief && (
                      <div className="brief-item">
                        <strong>Deadline Brief:</strong> {new Date(task.deadlineBrief).toLocaleDateString('es-AR')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {(task.clientEmail || task.clientAddress || task.driveUrl) && (
              <div className="task-contact">
                <span className="section-label">Contacto cliente:</span>
                <div className="task-contact-links">
                  {task.clientEmail && (
                    <a
                      className="contact-pill email"
                      href={`mailto:${task.clientEmail}`}
                    >
                      ✉️ Mail
                    </a>
                  )}
                  {task.clientAddress && (
                    <div className="contact-item">
                      <span className="contact-label">Dirección</span>
                      <span className="contact-value">{task.clientAddress}</span>
                    </div>
                  )}
                  {task.driveUrl && (
                    <a
                      className="contact-pill drive"
                      href={task.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      📂 Drive
                    </a>
                  )}
                </div>
              </div>
            )}

            {task.materials.length > 0 && (
              <div className="task-materials">
                <span className="section-label">Materiales:</span>
                <ul>
                  {task.materials.map((material) => (
                    <li key={material}>{material}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="task-progress">
              <div className="progress-track">
                <div className="progress-bar" style={{ width: `${task.progress}%` }} />
              </div>
              <span>{task.progress}%</span>
            </div>

            {hasOrdenId && !isReadOnly && (
              <div className="task-subtasks">
                {((task.subtasks && task.subtasks.length > 0) || (task.subtaskProgress ?? 0) > 0) && (
                  <span className="checklist-badge" title="Tiene subtareas pendientes">
                    ●
                  </span>
                )}
                <button
                  type="button"
                  className="pill checklist-button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsExpanded(true)
                    setShowChecklist(true)
                  }}
                >
                  ☑ Checklist
                </button>
              </div>
            )}

            {/* Sección específica de Estética y Lavado - Visible para taller-grafico y admin */}
            {isTallerGrafico && hasOrdenId && (isAdmin || canManageImpresoras) && (
              <div className="task-taller-grafico-section">
                {/* Botón para cambiar etapa */}
                {!isReadOnly && (
                  <button
                    type="button"
                    className="btn-view-etapas"
                    onClick={(e) => {
                      e.stopPropagation()
                      setShowEtapasTallerModal(true)
                    }}
                    title="Cambiar etapa"
                  >
                    {task.etapaTallerGrafico ? `📍 ${task.etapaTallerGrafico}` : '⚙️ Seleccionar Etapa'}
                  </button>
                )}

                {/* Botón para ver historial */}
                <button
                  type="button"
                  className="btn-view-historial"
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowHistorialTallerModal(true)
                  }}
                  title="Ver historial de etapas"
                >
                  📋 Ver Historial de Etapas
                </button>

                {/* Botón para asignar impresora (solo para usuarios con permisos) */}
                {canManageImpresoras && !isReadOnly && (
                  <div className="task-impresora-section" style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
                    {task.metrosCuadrados !== undefined && task.metrosCuadrados !== null && (
                      <div style={{ marginBottom: '8px', fontSize: '12px', color: '#9ca3af' }}>
                        Metros²: <strong style={{ color: '#10b981' }}>{task.metrosCuadrados.toFixed(2)} m²</strong>
                      </div>
                    )}
                    <button
                      type="button"
                      className="pill"
                      style={{ 
                        background: 'rgba(16, 185, 129, 0.2)', 
                        borderColor: 'rgba(16, 185, 129, 0.5)', 
                        color: '#10b981',
                        fontSize: '12px',
                        padding: '6px 12px'
                      }}
                      onClick={async (e) => {
                        e.stopPropagation()
                        setShowAsignarImpresora(true)
                        setMetrosManuales(task.metrosCuadrados?.toString() || '')
                        // Cargar impresoras disponibles
                        const response = await (await getApiService()).getImpresoras()
                        if (response.success && response.data) {
                          setImpresorasDisponibles(response.data.filter((imp: any) => 
                            imp.estado !== 'Mantenimiento' && imp.estado !== 'Fuera de Servicio' && imp.activa
                          ))
                        }
                      }}
                    >
                      🖨️ Asignar Impresora
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Sección específica de Gestoría - Visible para instalaciones y admin */}
            {isInstalaciones && hasOrdenId && (isAdmin || canManageInstalaciones) && (
              <div className="task-instalaciones-section">
                {/* Botón para cambiar etapa */}
                {!isReadOnly && (
                  <button
                    type="button"
                    className="btn-view-etapas"
                    onClick={(e) => {
                      e.stopPropagation()
                      setShowEtapasInstalacionesModal(true)
                    }}
                    title="Cambiar etapa"
                  >
                    {task.etapaInstalaciones ? `📍 ${task.etapaInstalaciones}` : '⚙️ Seleccionar Etapa'}
                  </button>
                )}

                {/* Botón para ver historial */}
                <button
                  type="button"
                  className="btn-view-historial"
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowHistorialInstalacionesModal(true)
                  }}
                  title="Ver historial de etapas"
                >
                  📋 Ver Historial de Etapas
                </button>
              </div>
            )}

            {/* Sección Taller Mecánico - Modal IMPRESIÓN DIGITAL */}
            {isImprentaArea && hasOrdenId && !isReadOnly && (
              <div className="task-impresion-digital-section">
                <button
                  type="button"
                  className="btn-view-etapas"
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowEtapasImpresionDigitalModal(true)
                  }}
                  title="Abrir Impresión Digital"
                >
                  {task.etapaImpresionDigital ? `📍 ${task.etapaImpresionDigital}` : '🖨️ IMPRESIÓN DIGITAL'}
                </button>
              </div>
            )}

            {/* Sección específica de Chapa y Pintura - Visible para imprenta y admin */}
            {isTallerImprenta && hasOrdenId && (isAdmin || canManageTallerImprenta) && (
              <div className="task-taller-imprenta-section">
                {/* Botón para cambiar etapa */}
                {!isReadOnly && (
                  <button
                    type="button"
                    className="btn-view-etapas"
                    onClick={(e) => {
                      e.stopPropagation()
                      setShowEtapasTallerImprentaModal(true)
                    }}
                    title="Cambiar etapa"
                  >
                    {task.etapaTallerImprenta ? `📍 ${task.etapaTallerImprenta}` : '⚙️ Seleccionar Etapa'}
                  </button>
                )}

                {!isReadOnly && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <PanolSlotPicker
                      compact
                      value={task.panolSlot}
                      label="Depósito pañol"
                      onChange={async (slot) => {
                        const res = await (await getApiService()).updateOrden(ordenId, {
                          panol_slot: slot
                        })
                        if (!res.success) {
                          alert(res.error || 'No se pudo guardar el casillero')
                          return
                        }
                        window.dispatchEvent(
                          new CustomEvent('update-task-panol', {
                            detail: { ordenId, panolSlot: slot }
                          })
                        )
                      }}
                    />
                  </div>
                )}

                {/* Botón para ver historial */}
                <button
                  type="button"
                  className="btn-view-historial"
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowHistorialTallerImprentaModal(true)
                  }}
                  title="Ver historial de etapas"
                >
                  📋 Ver Historial de Etapas
                </button>
              </div>
            )}

            {task.status === 'finalizado-taller' &&
              hasOrdenId &&
              (isAdmin || canManageTallerImprenta) &&
              !isReadOnly && (
                <div
                  className="task-taller-imprenta-section"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <PanolSlotPicker
                    compact
                    value={task.panolSlot}
                    label="Depósito pañol"
                    onChange={async (slot) => {
                      const res = await (await getApiService()).updateOrden(ordenId, {
                        panol_slot: slot
                      })
                      if (!res.success) {
                        alert(res.error || 'No se pudo guardar el casillero')
                        return
                      }
                      window.dispatchEvent(
                        new CustomEvent('update-task-panol', {
                          detail: { ordenId, panolSlot: slot }
                        })
                      )
                    }}
                  />
                </div>
              )}

            {/* Sección específica de Fotos y Publicación - Visible para metalurgica y admin */}
            {isMetalurgica && hasOrdenId && (isAdmin || canManageMetalurgica) && (
              <div className="task-metalurgica-section">
                {/* Botón para cambiar etapa */}
                {!isReadOnly && (
                  <button
                    type="button"
                    className="btn-view-etapas"
                    onClick={(e) => {
                      e.stopPropagation()
                      setShowEtapasMetalurgicaModal(true)
                    }}
                    title="Cambiar etapa"
                  >
                    {task.etapaMetalurgica ? `📍 ${task.etapaMetalurgica}` : '⚙️ Seleccionar Etapa'}
                  </button>
                )}

                {/* Botón para ver historial */}
                <button
                  type="button"
                  className="btn-view-historial"
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowHistorialMetalurgicaModal(true)
                  }}
                  title="Ver historial de etapas"
                >
                  📋 Ver Historial de Etapas
                </button>
              </div>
            )}

            <div className="task-timings">
              <div>
                <span>Creado</span>
                <strong>{formatCompactDateTime(task.createdAt)}</strong>
              </div>
              <div>
                <span>Entrega</span>
                <strong>{formatShortDate(task.dueDate)}</strong>
              </div>
            </div>
          </div>}

          {!showAsMinimized && !isDragLightMode && <button
            type="button"
            className="task-toggle"
            onClick={(event) => {
              event.stopPropagation()
              setIsExpanded((prev) => !prev)
            }}
            aria-expanded={isExpanded}
          >
            {isExpanded ? 'Ocultar detalles' : 'Ver detalles'}
          </button>}
        </article>
        {showChecklist && hasOrdenId && !isReadOnly && (
          <div
            className="modal-overlay subtasks-modal"
            onClick={(e) => {
              e.stopPropagation()
              setShowChecklist(false)
            }}
          >
            <div
              className="modal-content"
              onClick={(e) => e.stopPropagation()}
            >
              <header className="modal-header">
                <h3>Checklist de {etiquetaOrden} {displayNumeroOrden}</h3>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setShowChecklist(false)}
                >
                  ×
                </button>
              </header>
              <div className="modal-body">
                <Subtasks ordenId={ordenId} />
              </div>
            </div>
          </div>
        )}
        {showAudit && (
          <div
            className="modal-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowAudit(false)
            }}
            onTouchStart={(e) => {
              if (e.target === e.currentTarget) setShowAudit(false)
            }}
          >
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <header className="modal-header">
                <h3>Auditoría {etiquetaOrden} {displayNumeroOrden}</h3>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setShowAudit(false)}
                  aria-label="Cerrar"
                >
                  ×
                </button>
              </header>
              <div className="modal-body audit-body">
                {auditEvents.length === 0 && <p className="muted">Sin eventos registrados.</p>}
                {auditEvents.length > 0 && (
                  <div className="audit-list">
                    {auditEvents.map((event) => (
                      <div key={event.id} className="audit-item">
                        <div className="audit-main">
                          <strong>{event.from} → {event.to}</strong>
                          <span className="audit-note">{event.note}</span>
                        </div>
                        <div className="audit-meta">
                          <span>{formatCompactDateTime(event.timestamp)}</span>
                          <span className="audit-actor">
                            Actor:{' '}
                            {members.find((m) => m.id === event.actorId)?.name ?? event.actorId}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {showAsignarImpresora && !isReadOnly && (
          <div
            className="modal-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowAsignarImpresora(false)
            }}
            onTouchStart={(e) => {
              if (e.target === e.currentTarget) setShowAsignarImpresora(false)
            }}
          >
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
              <header className="modal-header">
                <h3>Asignar Impresora - {etiquetaOrden} {displayNumeroOrden}</h3>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setShowAsignarImpresora(false)}
                >
                  ×
                </button>
              </header>
              <div className="modal-body">
                <label style={{ display: 'block', marginBottom: '15px', color: '#fff' }}>
                  Metros Cuadrados (m²) a Imprimir *:
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={metrosManuales}
                    onChange={(e) => setMetrosManuales(e.target.value)}
                    placeholder={task.metrosCuadrados ? `Sugerido: ${task.metrosCuadrados.toFixed(2)}` : 'Ej: 6.24'}
                    style={{
                      width: '100%',
                      padding: '10px',
                      marginTop: '5px',
                      borderRadius: '6px',
                      background: 'rgba(255, 255, 255, 0.1)',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      color: '#fff',
                      fontSize: '14px'
                    }}
                  />
                  {task.metrosCuadrados !== undefined && task.metrosCuadrados !== null && (
                    <small style={{ color: '#9ca3af', fontSize: '11px', marginTop: '4px', display: 'block' }}>
                      Metros² registrados en la ficha: {task.metrosCuadrados.toFixed(2)} m²
                    </small>
                  )}
                </label>
                <label style={{ display: 'block', marginBottom: '10px', color: '#fff' }}>
                  Seleccionar Impresora *:
                  <select
                    value={impresoraSeleccionada || ''}
                    onChange={(e) => setImpresoraSeleccionada(Number(e.target.value))}
                    style={{
                      width: '100%',
                      padding: '10px',
                      marginTop: '5px',
                      borderRadius: '6px',
                      background: 'rgba(255, 255, 255, 0.1)',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      color: '#fff',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Seleccione una impresora...</option>
                    {impresorasDisponibles.map((imp) => (
                      <option key={imp.id} value={imp.id} style={{ background: '#1a1d2e', color: '#fff' }}>
                        {imp.nombre} {imp.modelo ? `(${imp.modelo})` : ''} - {imp.estado}
                      </option>
                    ))}
                  </select>
                </label>
                {impresorasDisponibles.length === 0 && (
                  <p style={{ color: '#9ca3af', fontSize: '12px', marginTop: '10px' }}>
                    No hay impresoras disponibles en este momento.
                  </p>
                )}
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => setShowAsignarImpresora(false)}
                  className="cancel-button"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!impresoraSeleccionada) {
                      alert('Por favor seleccione una impresora')
                      return
                    }
                    if (!metrosManuales || parseFloat(metrosManuales) <= 0) {
                      alert('Por favor ingrese los metros cuadrados a imprimir')
                      return
                    }
                    setAsignandoImpresora(true)
                    try {
                      const metros = parseFloat(metrosManuales)
                      const metrosUpd = await (await getApiService()).actualizarMetrosOrden(ordenId, metros, {
                        motivo: 'Estética y Lavado corroboró/ajustó los m² antes de asignar impresora.'
                      })
                      if (!metrosUpd.success) {
                        alert(`No se pudieron guardar los m² en la OP: ${metrosUpd.error || 'error desconocido'}`)
                        return
                      }
                      const response = await (await getApiService()).asignarOrdenAImpresora(
                        impresoraSeleccionada,
                        ordenId,
                        nombreVisible,
                        metros
                      )
                      if (response.success) {
                        alert('✅ Impresora asignada correctamente. Estado cambiado a "En Uso".')
                        setShowAsignarImpresora(false)
                        setImpresoraSeleccionada(null)
                        setMetrosManuales('')
                        // Recargar la página o actualizar el estado
                        window.location.reload()
                      } else {
                        alert(`Error: ${response.error}`)
                      }
                    } catch (error) {
                      alert(`Error al asignar impresora: ${error}`)
                    } finally {
                      setAsignandoImpresora(false)
                    }
                  }}
                  className="confirm-button"
                  disabled={asignandoImpresora || !impresoraSeleccionada || !metrosManuales || parseFloat(metrosManuales) <= 0}
                >
                  {asignandoImpresora ? 'Asignando...' : 'Asignar Impresora'}
                </button>
              </div>
            </div>
          </div>
        )}
        {showReclamoModal && !isReadOnly && (
          <div
            className="modal-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !marcandoReclamo) setShowReclamoModal(false)
            }}
          >
            <div
              className="modal-content task-reclamo-modal"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: '420px' }}
            >
              <header className="modal-header">
                <h3>Marcar reclamo — {etiquetaOrden} {displayNumeroOrden}</h3>
                <button
                  type="button"
                  className="modal-close"
                  disabled={marcandoReclamo}
                  onClick={() => setShowReclamoModal(false)}
                >
                  ×
                </button>
              </header>
              <div className="modal-body">
                <p style={{ color: '#d1d5db', fontSize: '13px', margin: '0 0 14px' }}>
                  El trabajo debe rehacerse.
                  {reclamoEnTerminal
                    ? ' Elegí a qué taller vuelve la ficha.'
                    : ' Podés dejarla donde está o enviarla a un taller.'}
                </p>
                <label style={{ display: 'block', marginBottom: '14px', color: '#fff' }}>
                  Volver a producción en
                  {reclamoEnTerminal ? ' *' : ''}
                  <select
                    value={reclamoDestino}
                    onChange={(e) =>
                      setReclamoDestino((e.target.value || '') as SectorProduccionReclamo | '')
                    }
                    disabled={marcandoReclamo}
                    style={{
                      width: '100%',
                      padding: '10px',
                      marginTop: '6px',
                      borderRadius: '6px',
                      background: 'rgba(255, 255, 255, 0.1)',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      color: '#fff',
                      fontSize: '14px'
                    }}
                  >
                    {!reclamoEnTerminal && (
                      <option value="" style={{ background: '#1a1d2e', color: '#fff' }}>
                        Quedarse en la columna actual
                      </option>
                    )}
                    {DESTINOS_RECLAMO_UI.map((d) => (
                      <option key={d.value} value={d.value} style={{ background: '#1a1d2e', color: '#fff' }}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'block', color: '#fff' }}>
                  Motivo o detalle (opcional)
                  <textarea
                    value={reclamoMotivo}
                    onChange={(e) => setReclamoMotivo(e.target.value)}
                    disabled={marcandoReclamo}
                    rows={3}
                    placeholder="Ej: mal corte, error de color…"
                    style={{
                      width: '100%',
                      padding: '10px',
                      marginTop: '6px',
                      borderRadius: '6px',
                      background: 'rgba(255, 255, 255, 0.1)',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      color: '#fff',
                      fontSize: '14px',
                      resize: 'vertical'
                    }}
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  disabled={marcandoReclamo}
                  onClick={() => setShowReclamoModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="confirm-button"
                  disabled={marcandoReclamo || (reclamoEnTerminal && !reclamoDestino)}
                  onClick={async () => {
                    if (reclamoEnTerminal && !reclamoDestino) {
                      window.alert('Elegí a qué taller vuelve la ficha.')
                      return
                    }
                    setMarcandoReclamo(true)
                    try {
                      const nombre = nombreVisible?.trim() || 'Usuario'
                      const r = await (await getApiService()).marcarReclamoOrden(
                        ordenId,
                        reclamoMotivo.trim() || undefined,
                        nombre,
                        reclamoDestino || null
                      )
                      if (!r.success) {
                        window.alert(r.error || 'No se pudo registrar el reclamo.')
                        return
                      }
                      setShowReclamoModal(false)
                      if (r.data) {
                        const { applyOrdenRestartLocally } = await import('../utils/ordenLocalSync')
                        applyOrdenRestartLocally(r.data)
                      }
                    } finally {
                      setMarcandoReclamo(false)
                    }
                  }}
                >
                  {marcandoReclamo ? 'Guardando…' : 'Confirmar reclamo'}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    )
  }

  const cardContent =
    boardDnD != null ? (
      renderCardContent(
        {
          ref: boardDnD.provided.innerRef,
          ...boardDnD.provided.draggableProps,
          ...(boardDnD.provided.dragHandleProps ?? {}),
          className: clsx(
            (boardDnD.provided.draggableProps as { className?: string }).className,
            (boardDnD.provided.dragHandleProps as { className?: string } | undefined)?.className,
            { 'is-dragging': boardDnD.snapshot.isDragging }
          )
        },
        boardDnD.snapshot.isDragging
      )
    ) : isDraggable ? (
      <Draggable draggableId={task.id} index={index} isDragDisabled={moveBlocked || dragDisabled}>
        {(provided, snapshot) =>
          renderCardContent(
            {
              ref: provided.innerRef,
              ...provided.draggableProps,
              ...(provided.dragHandleProps ?? {}),
              className: clsx(
                (provided.draggableProps as { className?: string }).className,
                (provided.dragHandleProps as { className?: string } | undefined)?.className,
                { 'is-dragging': snapshot.isDragging }
              )
            },
            snapshot.isDragging
          )
        }
      </Draggable>
    ) : (
      renderCardContent()
    )

  return (
    <>
      {cardContent}
      {contextMenu &&
        !moveBlocked &&
        (onAgendarVisita || (onMoveTask && columns.length > 0)) &&
        createPortal(
          <div
            className="task-card-context-menu"
            style={{ left: contextMenu.left, top: contextMenu.top }}
            role="menu"
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            {onAgendarVisita && (
              <button
                type="button"
                className="context-menu-item context-menu-item--agenda"
                role="menuitem"
                onClick={() => {
                  onAgendarVisita(task)
                  setContextMenu(null)
                }}
              >
                Agendar visita
              </button>
            )}
            {onMoveTask && columns.length > 0 && (
              <>
                <div className="context-menu-title">Mover a →</div>
                {columns
                  .filter((c) => c.id !== task.status)
                  .map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      className="context-menu-item"
                      role="menuitem"
                      onClick={() => {
                        onMoveTask(task.id, col.id, task.status)
                        setContextMenu(null)
                      }}
                    >
                      {col.label}
                    </button>
                  ))}
              </>
            )}
          </div>,
          document.body
        )}
      {moveSheetOpen &&
        explicitMoveSheet &&
        explicitMoveSheet.targets.length > 0 &&
        createPortal(
          <div
            className="task-move-sheet-backdrop"
            role="presentation"
            onClick={() => setMoveSheetOpen(false)}
          >
            <div
              className="task-move-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="task-move-sheet-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="task-move-sheet-handle" aria-hidden />
              <h2 id="task-move-sheet-title" className="task-move-sheet-title">
                Mover ficha
              </h2>
              <p className="task-move-sheet-meta">
                {etiquetaOrden} #{displayNumeroOrden}
                {task.title ? ` · ${task.title}` : ''}
              </p>
              <div className="task-move-sheet-list" role="listbox" aria-label="Columna destino">
                {explicitMoveSheet.targets.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    className="task-move-sheet-item"
                    role="option"
                    onClick={() => {
                      explicitMoveSheet.onPick(col.id)
                      setMoveSheetOpen(false)
                    }}
                  >
                    {col.label}
                  </button>
                ))}
              </div>
              <button type="button" className="task-move-sheet-cancel" onClick={() => setMoveSheetOpen(false)}>
                Cancelar
              </button>
            </div>
          </div>,
          document.body
        )}
      {showQRPrint && qrPrintData && !isReadOnly && (
        <QRPrintView
          opNumber={qrPrintData.opNumber}
          cliente={qrPrintData.cliente}
          onClose={() => {
            setShowQRPrint(false)
            setQrPrintData(null)
          }}
        />
      )}
      {/* Modal de Selector de Etapas Estética y Lavado */}
      {showEtapasTallerModal && hasOrdenId && !isReadOnly && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowEtapasTallerModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '600px' }}
          >
            <header className="modal-header">
              <h3>Cambiar Etapa - Estética y Lavado - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowEtapasTallerModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <EtapaTallerGraficoSelector
                ordenId={ordenId}
                etapaActual={task.etapaTallerGrafico}
                onEtapaChange={() => {
                  setShowEtapasTallerModal(false)
                  // La actualización se maneja mediante el evento 'update-task-etapa'
                  // No es necesario recargar todas las tareas
                }}
              />
            </div>
          </div>
        </div>
      )}
      {/* Modal de Selector de Etapas Gestoría */}
      {showEtapasInstalacionesModal && hasOrdenId && !isReadOnly && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowEtapasInstalacionesModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '600px' }}
          >
            <header className="modal-header">
              <h3>Cambiar Etapa - Gestoría - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowEtapasInstalacionesModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <EtapaInstalacionesSelector
                ordenId={ordenId}
                etapaActual={task.etapaInstalaciones}
                onEtapaChange={() => {
                  setShowEtapasInstalacionesModal(false)
                  // La actualización se maneja mediante el evento 'update-task-etapa'
                  // No es necesario recargar todas las tareas
                }}
              />
            </div>
          </div>
        </div>
      )}
      {/* Modal de Historial Estética y Lavado */}
      {showHistorialTallerModal && hasOrdenId && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowHistorialTallerModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '800px' }}
          >
            <header className="modal-header">
              <h3>Historial de Etapas - Estética y Lavado - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowHistorialTallerModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <HistorialEtapasTallerGrafico ordenId={ordenId} />
            </div>
          </div>
        </div>
      )}
      {/* Modal de Historial Gestoría */}
      {showHistorialInstalacionesModal && hasOrdenId && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowHistorialInstalacionesModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '800px' }}
          >
            <header className="modal-header">
              <h3>Historial de Etapas - Gestoría - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowHistorialInstalacionesModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <HistorialEtapasInstalaciones ordenId={ordenId} />
            </div>
          </div>
        </div>
      )}
      {/* Modal de Selector de Etapas Chapa y Pintura */}
      {showEtapasTallerImprentaModal && hasOrdenId && !isReadOnly && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowEtapasTallerImprentaModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '600px' }}
          >
            <header className="modal-header">
              <h3>Cambiar Etapa - Chapa y Pintura - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowEtapasTallerImprentaModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <EtapaTallerImprentaSelector
                ordenId={ordenId}
                etapaActual={task.etapaTallerImprenta}
                onEtapaChange={() => {
                  setShowEtapasTallerImprentaModal(false)
                  // La actualización se maneja mediante el evento 'update-task-etapa'
                  // No es necesario recargar todas las tareas
                }}
              />
            </div>
          </div>
        </div>
      )}
      {/* Modal IMPRESIÓN DIGITAL - Columna Taller Mecánico */}
      {showEtapasImpresionDigitalModal && hasOrdenId && !isReadOnly && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowEtapasImpresionDigitalModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '600px' }}
          >
            <header className="modal-header">
              <h3>IMPRESIÓN DIGITAL - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowEtapasImpresionDigitalModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <EtapaImpresionDigitalSelector
                ordenId={ordenId}
                etapaActual={task.etapaImpresionDigital}
                onEtapaChange={() => setShowEtapasImpresionDigitalModal(false)}
              />
            </div>
          </div>
        </div>
      )}
      {/* Modal de Historial Chapa y Pintura */}
      {showHistorialTallerImprentaModal && hasOrdenId && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowHistorialTallerImprentaModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '800px' }}
          >
            <header className="modal-header">
              <h3>Historial de Etapas - Chapa y Pintura - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowHistorialTallerImprentaModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <HistorialEtapasTallerImprenta ordenId={ordenId} />
            </div>
          </div>
        </div>
      )}
      {/* Modal de Selector de Etapas Fotos y Publicación */}
      {showEtapasMetalurgicaModal && hasOrdenId && !isReadOnly && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowEtapasMetalurgicaModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '600px' }}
          >
            <header className="modal-header">
              <h3>Cambiar Etapa - Fotos y Publicación - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowEtapasMetalurgicaModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <EtapaMetalurgicaSelector
                ordenId={ordenId}
                etapaActual={task.etapaMetalurgica}
                onEtapaChange={() => {
                  setShowEtapasMetalurgicaModal(false)
                  // La actualización se maneja mediante el evento 'update-task-etapa'
                  // No es necesario recargar todas las tareas
                }}
              />
            </div>
          </div>
        </div>
      )}
      {/* Modal de Historial Fotos y Publicación */}
      {showHistorialMetalurgicaModal && hasOrdenId && (
        <div
          className="modal-overlay subtasks-modal"
          onClick={(e) => {
            e.stopPropagation()
            setShowHistorialMetalurgicaModal(false)
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '800px' }}
          >
            <header className="modal-header">
              <h3>Historial de Etapas - Fotos y Publicación - {etiquetaOrden} {displayNumeroOrden}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowHistorialMetalurgicaModal(false)}
              >
                ×
              </button>
            </header>
            <div className="modal-body">
              <HistorialEtapasMetalurgica ordenId={ordenId} />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function explicitMoveSheetsEqual(
  a: TaskCardProps['explicitMoveSheet'],
  b: TaskCardProps['explicitMoveSheet']
): boolean {
  if (a === b) return true
  if (!a && !b) return true
  if (!a || !b) return false
  if (a.onPick !== b.onPick) return false
  if (a.targets.length !== b.targets.length) return false
  for (let i = 0; i < a.targets.length; i++) {
    if (a.targets[i].id !== b.targets[i].id || a.targets[i].label !== b.targets[i].label) return false
  }
  return true
}

function taskCardPropsAreEqual(prev: TaskCardProps, next: TaskCardProps): boolean {
  if (prev.boardDnD == null && next.boardDnD == null) {
    if (prev.isDraggable || next.isDraggable) return false
    return (
      prev.task === next.task &&
      prev.index === next.index &&
      prev.owner === next.owner &&
      prev.onEdit === next.onEdit &&
      prev.onDelete === next.onDelete &&
      prev.sectores === next.sectores &&
      prev.onMarkDelivered === next.onMarkDelivered &&
      prev.members === next.members &&
      prev.isSelected === next.isSelected &&
      prev.onSelect === next.onSelect &&
      prev.onViewTask === next.onViewTask &&
      prev.hideReclamoUI === next.hideReclamoUI &&
      prev.readOnly === next.readOnly &&
      prev.onInspectReadOnly === next.onInspectReadOnly &&
      prev.dragDisabled === next.dragDisabled &&
      explicitMoveSheetsEqual(prev.explicitMoveSheet, next.explicitMoveSheet) &&
      activityEventsEqual(prev.activity, next.activity)
    )
  }
  if ((prev.boardDnD == null) !== (next.boardDnD == null)) return false

  const pb = prev.boardDnD!
  const nb = next.boardDnD!
  if (pb.snapshot.isDragging || nb.snapshot.isDragging) return false

  // No comparamos draggingOver: en tableros sin «combine» no afecta al render y cambia muy seguido al cruzar columnas,
  // forzando re-render de cientos de TaskCard por movimiento del puntero.
  if (
    pb.snapshot.isDropAnimating !== nb.snapshot.isDropAnimating ||
    pb.snapshot.combineWith !== nb.snapshot.combineWith ||
    pb.snapshot.combineTargetFor !== nb.snapshot.combineTargetFor ||
    pb.snapshot.mode !== nb.snapshot.mode ||
    pb.snapshot.isClone !== nb.snapshot.isClone
  ) {
    return false
  }

  const ps = pb.provided.draggableProps.style
  const ns = nb.provided.draggableProps.style
  if (!draggableInlineStylesEqual(ps, ns)) {
    return false
  }

  if (prev.task !== next.task) {
    if (prev.task.id !== next.task.id) return false
    const keys = [
      'status',
      'title',
      'opNumber',
      'priority',
      'updatedAt',
      'workingUser',
      'entregado',
      'assignedSector',
      'uiMovedAt',
      'summary',
      'opBloqueada',
      'enReclamo',
      'reclamoMotivo'
    ] as const
    for (const k of keys) {
      if (prev.task[k] !== next.task[k]) return false
    }
  }
  if (prev.index !== next.index) return false
  if (prev.isSelected !== next.isSelected) return false
  if (prev.owner !== next.owner) return false
  if (!activityEventsEqual(prev.activity, next.activity)) return false
  if (prev.members !== next.members) return false
  if (prev.sectores !== next.sectores) return false
  if (prev.columns !== next.columns) return false
  if (prev.onEdit !== next.onEdit) return false
  if (prev.onDelete !== next.onDelete) return false
  if (prev.onMoveTask !== next.onMoveTask) return false
  if (prev.onMarkDelivered !== next.onMarkDelivered) return false
  if (prev.onSelect !== next.onSelect) return false
  if (prev.onViewTask !== next.onViewTask) return false
  if (prev.hideReclamoUI !== next.hideReclamoUI) return false
  if (prev.onAgendarVisita !== next.onAgendarVisita) return false
  if (prev.readOnly !== next.readOnly) return false
  if (prev.onInspectReadOnly !== next.onInspectReadOnly) return false
  if (prev.dragDisabled !== next.dragDisabled) return false
  if (!explicitMoveSheetsEqual(prev.explicitMoveSheet, next.explicitMoveSheet)) return false
  return true
}

export default memo(TaskCardInner, taskCardPropsAreEqual)

