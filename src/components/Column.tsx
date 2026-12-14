import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
  type UIEvent
} from 'react'
import { Draggable, type DroppableProvided } from '@hello-pangea/dnd'
import type { ColumnConfig, Task, TaskStatus, TeamMember, ActivityEvent } from '../types/board'
import type { SectorRecord } from '../types/api'
import { useAuth } from '../hooks/useAuth'
import BoardTaskCardRow from './BoardTaskCardRow'

/** Referencia estable para memo(TaskCard); `?? []` en cada render rompe la igualdad superficial */
const EMPTY_ACTIVITY: ActivityEvent[] = []

const INITIAL_VISIBLE_TASKS = 8
const LOAD_MORE_STEP = 12

type ColumnProps = {
  column: ColumnConfig
  tasks: Task[]
  members: TeamMember[]
  maxTasksInColumn: number
  droppableProvided: DroppableProvided
  isActive: boolean
  containerRef: Ref<HTMLDivElement>
  onEditTask?: (task: Task) => void
  onDeleteTask?: (taskId: string) => void
  sectores?: SectorRecord[]
  onMarkDelivered?: (taskId: string, delivered: boolean) => Promise<void>
  activity?: ActivityEvent[]
  onMoveTask?: (taskId: string, destination: TaskStatus, sourceColumn?: TaskStatus) => void
  columns?: ColumnConfig[]
  selectedTaskId?: string | null
  onSelectTask?: (taskId: string | null) => void
  onViewTask?: (task: Task) => void
  hideReclamoUI?: boolean
  onAgendarVisita?: (task: Task) => void
  /** True mientras se arrastra en el tablero: filas no arrastradas usan shell ligero (sin TaskCard completo). */
  isBoardDragging?: boolean
  /** Teléfono: sin arrastre de fichas. */
  disableDrag?: boolean
  /** La fila horizontal acaba de traer esta columna a la vista. */
  railTarget?: boolean
}

const Column = ({
  column,
  tasks,
  members,
  maxTasksInColumn,
  droppableProvided,
  isActive,
  containerRef,
  onEditTask,
  onDeleteTask,
  sectores,
  onMarkDelivered,
  activity,
  onMoveTask,
  columns = [],
  selectedTaskId,
  onSelectTask,
  onViewTask,
  hideReclamoUI,
  onAgendarVisita,
  isBoardDragging = false,
  disableDrag = false,
  railTarget = false
}: ColumnProps) => {
  const { isAdmin } = useAuth()
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_TASKS)
  const loadMoreLockRef = useRef(false)

  useEffect(() => {
    setVisibleLimit((prev) => {
      if (tasks.length === 0) return INITIAL_VISIBLE_TASKS
      // Nunca menos que el mínimo: si no, las fichas que entran a una columna corta quedan ocultas.
      if (prev > tasks.length) return Math.max(INITIAL_VISIBLE_TASKS, tasks.length)
      return prev
    })
  }, [tasks.length])

  const loadMore = useCallback(() => {
    setVisibleLimit((v) => {
      if (v >= tasks.length) return v
      return Math.min(v + LOAD_MORE_STEP, tasks.length)
    })
  }, [tasks.length])

  const handleColumnScroll = useCallback(
    (e: UIEvent<HTMLDivElement>) => {
      if (isBoardDragging) return
      const el = e.currentTarget
      const remaining = el.scrollHeight - el.scrollTop - el.clientHeight
      if (remaining > 80) return
      if (loadMoreLockRef.current) return
      if (visibleLimit >= tasks.length) return
      loadMoreLockRef.current = true
      startTransition(() => {
        loadMore()
      })
      window.setTimeout(() => {
        loadMoreLockRef.current = false
      }, 180)
    },
    [isBoardDragging, loadMore, tasks.length, visibleLimit]
  )

  // Calcular el porcentaje de carga de la columna
  const loadPercentage = maxTasksInColumn > 0 ? (tasks.length / maxTasksInColumn) * 100 : 0
  const membersById = useMemo(() => {
    const map = new Map<string, TeamMember>()
    for (const member of members) map.set(member.id, member)
    return map
  }, [members])

  const visibleEnd = Math.min(visibleLimit, tasks.length)

  const visibleIdKey = useMemo(
    () => (visibleEnd <= 0 ? '' : tasks.slice(0, visibleEnd).map((t) => t.id).join('|')),
    [tasks, visibleEnd]
  )

  const visibleRowsKey = useMemo(
    () => (visibleEnd <= 0 ? '' : tasks.slice(0, visibleEnd).map((t) => `${t.id}:${t.updatedAt}`).join('|')),
    [tasks, visibleEnd]
  )

  const visibleTasks = useMemo(
    () => (visibleEnd <= 0 ? [] : tasks.slice(0, visibleEnd)),
    [tasks, visibleEnd, visibleRowsKey]
  )

  const visibleTaskIdSet = useMemo(() => {
    const s = new Set<string>()
    if (!visibleIdKey) return s
    for (const id of visibleIdKey.split('|')) s.add(id)
    return s
  }, [visibleIdKey])

  const activityForVisibleTasks = useMemo(() => {
    const a = activity ?? []
    if (a.length === 0 || visibleTaskIdSet.size === 0) return EMPTY_ACTIVITY
    const filtered: ActivityEvent[] = []
    for (const e of a) {
      if (visibleTaskIdSet.has(e.taskId)) filtered.push(e)
    }
    return filtered.length > 0 ? filtered : EMPTY_ACTIVITY
  }, [activity, visibleTaskIdSet])

  const activityByTaskId = useMemo(() => {
    const map = new Map<string, ActivityEvent[]>()
    for (const event of activityForVisibleTasks) {
      const current = map.get(event.taskId)
      if (current) current.push(event)
      else map.set(event.taskId, [event])
    }
    return map
  }, [activityForVisibleTasks])

  const hiddenTasksCount = Math.max(0, tasks.length - visibleTasks.length)

  return (
    <div
      className={`board-column ${isActive ? 'column-active' : ''}${column.headerFilled ? ' board-column--header-filled' : ''}${railTarget ? ' is-rail-target' : ''}`}
      data-column-id={column.id}
      ref={containerRef}
      style={
        {
          '--column-accent': column.accent,
          ...(column.headerFg ? { '--column-header-fg': column.headerFg } : {})
        } as CSSProperties
      }
    >
      <div className="column-load-indicator" style={{ height: `${loadPercentage}%` }} />
      <header>
        <div>
          <p className="column-eyebrow">
            {column.logo ? <img className="column-logo" src={column.logo} alt="" width={16} height={16} /> : null}
            {column.label}
          </p>
          <h3>{column.description}</h3>
        </div>
        <span className="column-pill" style={{ background: column.accent }}>
          {tasks.length}
        </span>
      </header>

      <div
        className="column-body"
        ref={droppableProvided.innerRef}
        {...droppableProvided.droppableProps}
        onScroll={handleColumnScroll}
      >
        {visibleTasks.map((task, index) => (
          <Draggable
            key={task.id}
            draggableId={task.id}
            index={index}
            isDragDisabled={disableDrag || (Boolean(task.opBloqueada) && !isAdmin)}
          >
            {(provided, snapshot) => (
              <BoardTaskCardRow
                isBoardDragging={isBoardDragging}
                provided={provided}
                snapshot={snapshot}
                task={task}
                index={index}
                owner={membersById.get(task.ownerId)}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
                sectores={sectores}
                onMarkDelivered={onMarkDelivered}
                activity={
                  selectedTaskId === task.id
                    ? activityByTaskId.get(task.id) ?? EMPTY_ACTIVITY
                    : EMPTY_ACTIVITY
                }
                members={members}
                onMoveTask={onMoveTask}
                columns={columns}
                isSelected={selectedTaskId === task.id}
                onSelect={onSelectTask}
                onViewTask={onViewTask}
                hideReclamoUI={hideReclamoUI}
                onAgendarVisita={
                  column.id === 'visitas-a-coordinar' ? onAgendarVisita : undefined
                }
                touchColumnMove={disableDrag}
              />
            )}
          </Draggable>
        ))}
        {droppableProvided.placeholder}

        {tasks.length === 0 && <div className="column-empty">Aún no hay tarjetas aquí</div>}
        {hiddenTasksCount > 0 && (
          <button
            type="button"
            className="column-show-more-btn"
            onClick={() => startTransition(() => loadMore())}
          >
            Cargar más ({hiddenTasksCount})
          </button>
        )}
        {visibleLimit > INITIAL_VISIBLE_TASKS && tasks.length > INITIAL_VISIBLE_TASKS && (
          <button
            type="button"
            className="column-show-more-btn"
            onClick={() =>
              startTransition(() => {
                setVisibleLimit(INITIAL_VISIBLE_TASKS)
              })
            }
          >
            Ver menos
          </button>
        )}
      </div>
    </div>
  )
}

export default memo(Column)
