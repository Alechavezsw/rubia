import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, memo, type ReactNode } from 'react'
import { DragDropContext, Droppable, type DropResult } from '@hello-pangea/dnd'
import type { ColumnConfig, Task, TaskStatus, TeamMember, ActivityEvent } from '../types/board'
import type { SectorRecord } from '../types/api'
import { isTaskHiddenFromKanban } from '../utils/dataMappers'
import Column from './Column'
import './Board.css'

type BoardProps = {
  columns: ColumnConfig[]
  tasks: Task[]
  /** `sourceColumn` = columna de origen (drag); útil en tableros con reglas por flujo (ej. asesor-presupuestos). */
  onMoveTask: (taskId: string, destination: TaskStatus, sourceColumn?: TaskStatus) => void
  members: TeamMember[]
  onEditTask?: (task: Task) => void
  onDeleteTask?: (taskId: string) => void
  sectores?: SectorRecord[]
  onMarkDelivered?: (taskId: string, delivered: boolean) => Promise<void>
  activity?: ActivityEvent[]
  selectedTaskId?: string | null
  onSelectTask?: (taskId: string | null) => void
  onViewTask?: (task: Task) => void
  /** Ocultar UI de reclamo en tarjetas (tablero asesor/presupuestos) */
  hideReclamoUI?: boolean
  /** Enviar ficha a la agenda del asesor. */
  onAgendarVisita?: (task: Task) => void
  /** Teléfono: desactiva arrastre (las fichas no se mueven con el dedo). */
  disableDrag?: boolean
  /** Excluir fichas eliminadas u ocultas del tablero (asesor/presupuestos). */
  excludeHiddenFromKanban?: boolean
  /** Panel extra al final de la grilla, en el hueco que dejan las columnas de la última fila. */
  sidePanel?: ReactNode
  /** Al tocar un filtro de etapa, esa columna entra en la zona visible. */
  scrollToColumn?: { id: TaskStatus; tick: number } | null
}

const Board = ({
  columns,
  tasks,
  onMoveTask,
  members,
  onEditTask,
  onDeleteTask,
  sectores,
  onMarkDelivered,
  activity,
  selectedTaskId,
  onSelectTask,
  onViewTask,
  hideReclamoUI,
  onAgendarVisita,
  disableDrag = false,
  excludeHiddenFromKanban = false,
  sidePanel,
  scrollToColumn = null
}: BoardProps) => {
  const [isDragging, setIsDragging] = useState(false)
  /** Evita que un endDragUi diferido pise un drag nuevo (setTimeout tras soltar). */
  const dragSessionRef = useRef(0)
  const columnContainerRefCallbacks = useRef<
    Partial<Record<TaskStatus, (node: HTMLDivElement | null) => void>>
  >({})

  const columnRefs = useRef<Record<TaskStatus, HTMLDivElement | null>>({
    claude: null,
    'diseno-grafico': null,
    'diseno-proceso': null,
    'en-espera': null,
    imprenta: null,
    'taller-imprenta': null,
    'taller-grafico': null,
    instalaciones: null,
    metalurgica: null,
    'finalizado-taller': null,
    'almacen-entrega': null,
    'visitas-a-coordinar': null,
    'asesor-tecnico': null,
    presupuestos: null,
    'armados-enviados-asesor-presupuestos': null,
    'no-aprobados-asesor-presupuestos': null,
    'finalizado-asesor-presupuestos': null
  })

  const boardTasks = useMemo(() => {
    if (!excludeHiddenFromKanban) return tasks
    return tasks.filter((task) => !isTaskHiddenFromKanban(task))
  }, [tasks, excludeHiddenFromKanban])

  const groupedByStatus = useMemo(() => {
    const emptyGroups = columns.reduce<Record<string, Task[]>>((acc, column) => {
      acc[column.id] = []
      return acc
    }, {})

    for (const task of boardTasks) {
      if (emptyGroups[task.status]) {
        emptyGroups[task.status].push(task)
      }
    }

    return emptyGroups
  }, [boardTasks, columns])

  // Calcular el máximo de tareas en cualquier columna para normalizar la barra
  const maxTasksInColumn = useMemo(() => {
    return Math.max(...Object.values(groupedByStatus).map((tasks) => tasks.length), 1)
  }, [groupedByStatus])

  const handleDragEnd = useCallback(
    (result: DropResult) => {
      const { destination, source, draggableId } = result

      const endDragUi = () => {
        startTransition(() => {
          setIsDragging(false)
          window.dispatchEvent(new CustomEvent('board-dragging-changed', { detail: { dragging: false } }))
        })
      }

      // Canceló fuera del tablero o no hubo destino: solo quitar modo drag.
      if (!destination) {
        endDragUi()
        return
      }
      // Soltó en el mismo lugar: sin onMoveTask.
      if (destination.droppableId === source.droppableId && destination.index === source.index) {
        endDragUi()
        return
      }

      const dest = destination.droppableId as TaskStatus
      const src = source.droppableId as TaskStatus
      const sessionAtDrop = dragSessionRef.current

      /*
       * Evitar dos renders pesados seguidos al soltar:
       * antes: setIsDragging(false) → remontaba todas las TaskCard; al frame siguiente setTasks en onMoveTask.
       * Ahora: dos rAF dejan cerrar el drop en hello-pangea; luego onMoveTask y, en el siguiente macrotask,
       * endDragUi (startTransition) para alinear con el update optimista. sessionAtDrop evita pisar un drag nuevo.
       */
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          void onMoveTask(draggableId, dest, src)
          setTimeout(() => {
            if (dragSessionRef.current !== sessionAtDrop) return
            endDragUi()
          }, 0)
        })
      })
    },
    [onMoveTask]
  )

  const getColumnContainerRef = useCallback((columnId: TaskStatus) => {
    let cb = columnContainerRefCallbacks.current[columnId]
    if (!cb) {
      cb = (node: HTMLDivElement | null) => {
        columnRefs.current[columnId] = node
      }
      columnContainerRefCallbacks.current[columnId] = cb
    }
    return cb
  }, [])

  const railRef = useRef<HTMLDivElement>(null)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)

  const syncRailArrows = useCallback(() => {
    const rail = railRef.current
    if (!rail) return
    const max = rail.scrollWidth - rail.clientWidth
    setCanScrollPrev(rail.scrollLeft > 8)
    setCanScrollNext(max > 8 && rail.scrollLeft < max - 8)
  }, [])

  useEffect(() => {
    const rail = railRef.current
    if (!rail) return
    syncRailArrows()
    rail.addEventListener('scroll', syncRailArrows, { passive: true })
    const observer = new ResizeObserver(syncRailArrows)
    observer.observe(rail)
    return () => {
      rail.removeEventListener('scroll', syncRailArrows)
      observer.disconnect()
    }
  }, [syncRailArrows, columns.length])

  const scrollRail = useCallback((direction: -1 | 1) => {
    const rail = railRef.current
    if (!rail) return
    const column = rail.querySelector('.board-column') as HTMLElement | null
    const step = (column?.offsetWidth ?? 260) + 18
    rail.scrollBy({ left: direction * step, behavior: 'smooth' })
  }, [])

  useLayoutEffect(() => {
    if (!scrollToColumn) return
    const rail = railRef.current
    const column = rail?.querySelector(`[data-column-id="${scrollToColumn.id}"]`) as HTMLElement | null
    if (!rail || !column) return
    const delta = column.getBoundingClientRect().left - rail.getBoundingClientRect().left
    rail.scrollTo({ left: rail.scrollLeft + delta - 8, behavior: 'smooth' })
  }, [scrollToColumn])

  return (
    <div
      className={`board-wrapper ${isDragging ? 'is-dragging' : ''}${disableDrag ? ' board-wrapper--no-drag' : ''}`}
    >
      <button
        type="button"
        className="board-rail-arrow board-rail-arrow--prev"
        aria-label="Columnas anteriores"
        disabled={!canScrollPrev}
        onClick={() => scrollRail(-1)}
      >
        ‹
      </button>
      <button
        type="button"
        className="board-rail-arrow board-rail-arrow--next"
        aria-label="Columnas siguientes"
        disabled={!canScrollNext}
        onClick={() => scrollRail(1)}
      >
        ›
      </button>
      <DragDropContext
        onDragStart={() => {
          dragSessionRef.current += 1
          setIsDragging(true)
          window.dispatchEvent(new CustomEvent('board-dragging-changed', { detail: { dragging: true } }))
        }}
        onDragEnd={handleDragEnd}
      >
        <div className="columns-grid" ref={railRef}>
          {columns.map((column) => (
            <Droppable droppableId={column.id} key={column.id}>
              {(provided, snapshot) => (
                <Column
                  column={column}
                  tasks={groupedByStatus[column.id] ?? []}
                  members={members}
                  maxTasksInColumn={maxTasksInColumn}
                  droppableProvided={provided}
                  isActive={snapshot.isDraggingOver}
                  isBoardDragging={isDragging}
                  containerRef={getColumnContainerRef(column.id as TaskStatus)}
                  railTarget={scrollToColumn?.id === column.id}
                  onEditTask={onEditTask}
                  onDeleteTask={onDeleteTask}
                  sectores={sectores}
                  onMarkDelivered={onMarkDelivered}
                  activity={activity}
                  onMoveTask={onMoveTask}
                  columns={columns}
                  selectedTaskId={selectedTaskId}
                  onSelectTask={onSelectTask}
                  onViewTask={onViewTask}
                  hideReclamoUI={hideReclamoUI}
                  onAgendarVisita={onAgendarVisita}
                  disableDrag={disableDrag}
                />
              )}
            </Droppable>
          ))}
          {sidePanel}
        </div>
      </DragDropContext>
    </div>
  )
}

export default memo(Board)

