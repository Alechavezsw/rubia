import type { ActivityEvent, Priority, Task, TaskStatus } from '../types/board'
import type { HistorialMovimiento, OpGaleriaSlide, OrdenTrabajo, TareaRecord } from '../types/api'
import { resolveDisplayNombre } from './legajoDisplayRegistry'
import { getArgentinaDate } from './dateUtils'
import { ESTADO_CLAUDE, esEstadoClaude, sectoresSinClaude } from '../constants/claude'

export function normalizeGaleriaCarrusel(raw: unknown): OpGaleriaSlide[] {
  if (raw == null) return []
  if (!Array.isArray(raw)) return []
  const out: OpGaleriaSlide[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const url = String(rec.url ?? '').trim()
    if (!url) continue
    const nombre = String(rec.nombre ?? rec.titulo ?? '').trim()
    out.push({ url, nombre })
  }
  return out
}

const STATUS_TO_ESTADO: Record<TaskStatus, string> = {
  claude: ESTADO_CLAUDE,
  'diseno-grafico': 'Ingreso y Peritaje',
  'diseno-proceso': 'Peritaje en Proceso',
  'en-espera': 'En Espera',
  imprenta: 'Taller Mecánico',
  'taller-imprenta': 'Chapa y Pintura',
  'taller-grafico': 'Estética y Lavado',
  instalaciones: 'Gestoría',
  metalurgica: 'Fotos y Publicación',
  // Etiquetas de UI en BOARD_COLUMNS; en DB el CHECK sector exige estos valores canónicos.
  'finalizado-taller': 'Finalizado en Taller',
  'almacen-entrega': 'Almacén de Entrega',
  'visitas-a-coordinar': 'Visitas a coordinar',
  'asesor-tecnico': 'Asesor Técnico',
  presupuestos: 'Presupuestos',
  'armados-enviados-asesor-presupuestos': 'Armados/Enviados',
  'no-aprobados-asesor-presupuestos': 'No Aprobados',
  'finalizado-asesor-presupuestos': 'Finalizado'
}

const ESTADO_TO_STATUS: Record<string, TaskStatus> = Object.entries(STATUS_TO_ESTADO).reduce(
  (acc, [status, estado]) => {
    acc[estado.toLowerCase()] = status as TaskStatus
    return acc
  },
  {} as Record<string, TaskStatus>
)

// Agregar mapeo adicional para "Entregado o Instalado" (las fichas entregadas se filtran por entregado=true)
ESTADO_TO_STATUS['entregado o instalado'] = 'almacen-entrega'
// Alias nombres históricos / variantes de columnas de entrega
ESTADO_TO_STATUS['finalizado en taller'] = 'finalizado-taller'
ESTADO_TO_STATUS['almacén de entrega'] = 'almacen-entrega'
ESTADO_TO_STATUS['almacen de entrega'] = 'almacen-entrega'
ESTADO_TO_STATUS['entregas taller grafico'] = 'almacen-entrega'
ESTADO_TO_STATUS['entregas taller de imprenta'] = 'finalizado-taller'
ESTADO_TO_STATUS['listo para la venta'] = 'finalizado-taller'
ESTADO_TO_STATUS['entrega al cliente'] = 'almacen-entrega'

const PRIORITY_TO_DB: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Normal',
  baja: 'Baja'
}

const PRIORITY_FROM_DB: Record<string, Priority> = {
  alta: 'alta',
  normal: 'media',
  media: 'media',
  baja: 'baja'
}

const IMPACT_TO_COMPLEJIDAD: Record<Task['impact'], string> = {
  alta: 'Alta',
  media: 'Media',
  low: 'Baja'
}

const COMPLEJIDAD_TO_IMPACT: Record<string, Task['impact']> = {
  alta: 'alta',
  media: 'media',
  baja: 'low'
}

// Mapeo de estados a porcentaje de progreso
const STATUS_TO_PROGRESS: Record<TaskStatus, number> = {
  claude: 5,
  'diseno-grafico': 10,
  'diseno-proceso': 20,
  'en-espera': 30,
  'imprenta': 40,
  'taller-imprenta': 50,
  'taller-grafico': 50,
  'instalaciones': 60,
  'metalurgica': 60,
  'finalizado-taller': 80,
  'almacen-entrega': 90,
  'visitas-a-coordinar': 8,
  'asesor-tecnico': 15,
  presupuestos: 25,
  'armados-enviados-asesor-presupuestos': 45,
  'no-aprobados-asesor-presupuestos': 95,
  'finalizado-asesor-presupuestos': 100
}

// Función para calcular el progreso basado en el estado
const calculateProgressFromStatus = (status: TaskStatus, entregado?: boolean): number => {
  // Si está entregado, 100%
  if (entregado) return 100
  // Si no, usar el mapeo de estados
  return STATUS_TO_PROGRESS[status] || 0
}

const buildWhatsappLinkFromPhone = (phone?: string | null): string | undefined => {
  if (!phone) return undefined
  const digits = phone.replace(/\D/g, '')
  if (!digits) return undefined

  // Normalizar para Argentina: quitar 0 inicial, asegurar prefijo 54
  let normalized = digits
  if (normalized.startsWith('0')) {
    normalized = normalized.slice(1)
  }

  if (!normalized.startsWith('54')) {
    normalized = `54${normalized}`
  }

  return `https://wa.me/${normalized}`
}

export const mapStatusToEstado = (status: TaskStatus): string =>
  STATUS_TO_ESTADO[status] ?? status

export const mapEstadoToStatus = (estado: string): TaskStatus => {
  const normalized = estado?.toLowerCase().trim()
  return ESTADO_TO_STATUS[normalized] ?? 'en-espera'
}

/** Borrado lógico en BD (boolean, legacy o estado ELIMINADA en historial). */
export function isOrdenMarcadaEliminada(
  orden: Partial<Pick<OrdenTrabajo, 'eliminada' | 'estado' | 'motivo_eliminacion' | 'fecha_eliminacion'>>
): boolean {
  const e = orden.eliminada
  if (e === true) return true
  if (typeof e === 'string' && (e === 'true' || e === 't' || e === '1')) return true
  const est = String(orden.estado ?? '')
    .trim()
    .toLowerCase()
  if (est === 'eliminada' || est === 'eliminado') return true
  if (orden.motivo_eliminacion != null && String(orden.motivo_eliminacion).trim() !== '') {
    return true
  }
  if (orden.fecha_eliminacion != null && String(orden.fecha_eliminacion).trim() !== '') {
    return true
  }
  return false
}

export function isOrdenVisibleOnTablero(
  orden: Partial<
    Pick<
      OrdenTrabajo,
      'eliminada' | 'visible_en_tablero' | 'estado' | 'motivo_eliminacion' | 'fecha_eliminacion' | 'entregado'
    >
  >
): boolean {
  if (isOrdenMarcadaEliminada(orden)) return false
  // Entregadas viven en biblioteca, no en el kanban
  if (orden.entregado === true) return false
  if (orden.estado === 'Entregado o Instalado') return false
  return orden.visible_en_tablero !== false
}

/** Ocultar en kanban (tablero general y asesor/presupuestos). */
export function isTaskHiddenFromKanban(task: Task): boolean {
  if (task.ordenEliminada === true) return true
  if (task.visibleEnTablero === false) return true
  // Procesar entrega / archivadas: solo biblioteca
  if (task.entregado === true) return true
  return false
}

export const mapPriorityToDb = (priority: Priority): string =>
  PRIORITY_TO_DB[priority] ?? 'Normal'

export const mapPriorityFromDb = (priority: string | null | undefined): Priority =>
  PRIORITY_FROM_DB[priority?.toLowerCase() ?? 'normal'] ?? 'media'

export const mapImpactToComplejidad = (impact: Task['impact']): string =>
  IMPACT_TO_COMPLEJIDAD[impact] ?? 'Media'

export const mapComplejidadToImpact = (
  complejidad: string | null | undefined
): Task['impact'] => COMPLEJIDAD_TO_IMPACT[complejidad?.toLowerCase() ?? 'media'] ?? 'media'

/** Muchos navegadores de TV / WebViews no tienen crypto.randomUUID. */
function safeRandomTaskId(): string {
  try {
    const c = globalThis.crypto
    if (c && typeof c.randomUUID === 'function') {
      return c.randomUUID()
    }
  } catch {
    /* empty */
  }
  return `t-${Date.now()}-${Math.floor(Math.random() * 1e9)}`
}

/** Intl con timeZone falla en algunos TVs; toISOString lanza con Date inválido. */
function dateInArgentinaWallClock(source: Date): Date {
  try {
    const wall = source.toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' })
    const d = new Date(wall)
    if (!Number.isNaN(d.getTime())) return d
  } catch {
    /* ignore */
  }
  return source
}

function safeToIso(d: Date): string {
  try {
    const t = d.getTime()
    if (Number.isNaN(t)) return new Date().toISOString()
    return d.toISOString()
  } catch {
    return new Date().toISOString()
  }
}

export const ordenToTask = (orden: OrdenTrabajo): Task => {
  // Normalizar fechas a zona horaria de Argentina para evitar "día anterior"
  const baseArgentinaDate = getArgentinaDate()
  const nowArgentinaIso = safeToIso(baseArgentinaDate)
  const createdDate =
    orden.fecha_creacion != null ? new Date(orden.fecha_creacion) : baseArgentinaDate
  const createdArgentina = dateInArgentinaWallClock(createdDate)
  const createdArgentinaIso = safeToIso(createdArgentina)
  const dueDateSource = orden.fecha_entrega ?? orden.fecha_creacion ?? nowArgentinaIso
  // Si viene como DATE (YYYY-MM-DD), NO usar new Date('YYYY-MM-DD') directo (interpreta UTC y se corre de día).
  const dueDateParsed =
    typeof dueDateSource === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dueDateSource)
      ? new Date(`${dueDateSource}T12:00:00Z`) // mediodía UTC evita corrimiento
      : new Date(dueDateSource)
  const dueDateArgentina = dateInArgentinaWallClock(dueDateParsed)
  const dueDateArgentinaIso = safeToIso(dueDateArgentina)
  const updatedSource = orden.fecha_ingreso ?? orden.fecha_creacion ?? nowArgentinaIso
  const updatedArgentina = dateInArgentinaWallClock(new Date(updatedSource))
  const updatedArgentinaIso = safeToIso(updatedArgentina)
  const clientPhone = orden.telefono_cliente?.trim() || undefined
  const whatsappUrl = orden.whatsapp_link?.trim() || buildWhatsappLinkFromPhone(clientPhone)
  const clientEmail = orden.email_cliente?.trim() || undefined
  const clientAddress = orden.direccion_cliente?.trim() || undefined
  const locationUrl = orden.ubicacion_link?.trim() || undefined
  const driveUrl = orden.drive_link?.trim() || undefined

  // ⚠️ IMPORTANTE: Para fichas duplicadas, usar el sector para determinar la columna
  // El backend ya asegura que estado = sector al crear fichas duplicadas
  // Pero si hay discrepancia, priorizar el sector (donde debe aparecer la ficha)
  const estadoMapeado = mapEstadoToStatus(orden.estado)
  // Para fichas duplicadas, siempre usar el sector para determinar la columna
  // Para fichas principales, usar el estado si está bien mapeado, sino el sector
  const statusFinal = orden.es_duplicado && orden.sector
    ? mapEstadoToStatus(orden.sector)  // Fichas duplicadas: usar sector directamente
    : (estadoMapeado !== 'en-espera' || !orden.sector)
      ? estadoMapeado  // Fichas principales: usar estado si es válido
      : mapEstadoToStatus(orden.sector)  // Fallback al sector si el estado es inválido

  return {
    id: orden.id?.toString() ?? safeRandomTaskId(),
    opNumber: String(orden.numero_op ?? ''),
    title: orden.cliente,
    dniCuit: orden.dni_cuit ?? undefined,
    summary: orden.descripcion ?? 'Sin descripción',
    status: statusFinal,
    priority: mapPriorityFromDb(orden.prioridad),
    ownerId: orden.operario_asignado ?? 'sin-asignar',
    createdBy: orden.nombre_creador ?? 'Sistema',
    workingUser: orden.usuario_trabajando_nombre ?? undefined,
    tags: orden.etiquetas ?? [],
    materials: orden.materiales
      ? orden.materiales.split(',').map((m) => m.trim()).filter(Boolean)
      : [],
    // ⚠️ IMPORTANTE: Usar sector (actual) para assignedSector, NO sector_inicial
    // sector_inicial es el sector primario/indeleble donde se creó la OP
    // sector es el sector actual donde está la OP ahora
    assignedSector: orden.sector ?? orden.sector_inicial ?? 'Sin sector',
    sectores: sectoresSinClaude(
      orden.sectores && orden.sectores.length > 0 ? orden.sectores : orden.sector ? [orden.sector] : []
    ),
    sectorInicial: orden.sector_inicial ?? orden.sector ?? undefined,
    finalLocation: orden.ubicacion_final ?? undefined,
    panolSlot: orden.panol_slot?.trim() || null,
    esSubTarea: false, // Las órdenes principales no son sub-tareas
    esDuplicado: orden.es_duplicado ?? false,
    idOrdenOriginal: orden.id_orden_original ?? undefined,
    photoUrl: orden.foto_url?.trim() || '',
    galeriaCarrusel: normalizeGaleriaCarrusel((orden as OrdenTrabajo).galeria_carrusel),
    storyPoints: 0,
    progress: calculateProgressFromStatus(statusFinal, orden.entregado ?? false),
    createdAt: createdArgentinaIso,
    dueDate: dueDateArgentinaIso,
    estimatedTime: (() => {
      const h = orden.hora_estimada?.trim()
      if (!h) return null
      const m = /^(\d{1,2}):(\d{2})/.exec(h)
      if (!m) return h.slice(0, 5)
      return `${m[1].padStart(2, '0')}:${m[2]}`
    })(),
    marcadaPagada: orden.marcada_pagada === true,
    sinPago: orden.sin_pago === true,
    pagoCuentaCorriente: orden.pago_cuenta_corriente === true,
    montoPagoParcial: (() => {
      const n = Number(orden.monto_pago_parcial)
      return Number.isFinite(n) && n > 0 ? n : null
    })(),
    montoSaldoPendiente: (() => {
      const n = Number(orden.monto_saldo_pendiente)
      return Number.isFinite(n) && n > 0 ? n : null
    })(),
    updatedAt: updatedArgentinaIso,
    impact: mapComplejidadToImpact(orden.complejidad),
    uiMovedAt: (() => {
      if (!orden.fecha_ultimo_movimiento) return undefined
      const t = new Date(orden.fecha_ultimo_movimiento).getTime()
      return Number.isFinite(t) ? t : undefined
    })(),
    clientPhone,
    clientEmail,
    clientAddress,
    whatsappUrl,
    locationUrl,
    driveUrl,
    opBloqueada: orden.op_bloqueada === true,
    espejoSectoresOp: orden.espejo_sectores_op === true,
    entregado: orden.entregado ?? false,
    ordenEliminada: isOrdenMarcadaEliminada(orden),
    visibleEnTablero: orden.visible_en_tablero !== false,
    motivoEliminacion: orden.motivo_eliminacion ?? undefined,
    fechaEliminacion: orden.fecha_eliminacion ?? undefined,
    metrosCuadrados: orden.metros_cuadrados ?? undefined,
    tipoImpresion: orden.tipo_impresion?.trim() || undefined,
    lineasMetrosM2:
      Array.isArray(orden.orden_lineas_m2) && orden.orden_lineas_m2.length > 0
        ? orden.orden_lineas_m2.map((r) => ({
            id: r.id,
            tipo: (r.tipo || '').trim(),
            metrosCuadrados: Number(r.metros_cuadrados) || 0
          }))
        : undefined,
    esFichaNoOP: orden.es_ficha_no_op ?? false,
    numeroFichaOriginal: orden.numero_ficha_original ?? undefined,
    planillaPreliminar: orden.planilla_preliminar ?? false,
    fichaTecnicaPdfUrl: orden.ficha_tecnica_pdf_url ?? undefined,
    fichaTecnicaCargada: orden.ficha_tecnica_cargada ?? false,
    fichaTecnicaIncompleta: orden.ficha_tecnica_incompleta ?? false,
    presupuestoEnviadoCliente: orden.presupuesto_enviado_cliente ?? false,
    presupuestoArmado: orden.presupuesto_armado ?? false,
    presupuestoEnEspera: orden.presupuesto_en_espera ?? false,
    etapaTallerGrafico: orden.etapa_taller_grafico ?? undefined,
    etapaTallerGraficoFechaInicio: orden.etapa_taller_grafico_fecha_inicio ?? undefined,
    etapaInstalaciones: orden.etapa_instalaciones ?? undefined,
    etapaInstalacionesFechaInicio: orden.etapa_instalaciones_fecha_inicio ?? undefined,
    etapaTallerImprenta: orden.etapa_taller_imprenta ?? undefined,
    etapaTallerImprentaFechaInicio: orden.etapa_taller_imprenta_fecha_inicio ?? undefined,
    etapaImpresionDigital: orden.etapa_impresion_digital ?? undefined,
    etapaImpresionDigitalFechaInicio: orden.etapa_impresion_digital_fecha_inicio ?? undefined,
    etapaMetalurgica: orden.etapa_metalurgica ?? undefined,
    etapaMetalurgicaFechaInicio: orden.etapa_metalurgica_fecha_inicio ?? undefined,
    briefPublico: orden.brief_publico ?? undefined,
    objetivoProyecto: orden.objetivo_proyecto ?? undefined,
    publicoObjetivo: orden.publico_objetivo ?? undefined,
    estiloDiseno: orden.estilo_diseno ?? undefined,
    referencias: orden.referencias ?? undefined,
    deadlineBrief: orden.deadline_brief ?? undefined,
    estadoRevision: orden.estado_revision ?? undefined,
    briefToken: orden.brief_token ?? undefined,
    // Campos del brief público completo
    clienteNombreCompleto: orden.cliente_nombre_completo ?? undefined,
    clienteEmpresa: orden.cliente_empresa ?? undefined,
    tipoProductoServicio: orden.tipo_producto_servicio ?? undefined,
    tipoProductoOtro: orden.tipo_producto_otro ?? undefined,
    necesitaAsesoramiento: orden.necesita_asesoramiento ?? undefined,
    dondeColocados: orden.donde_colocados ?? undefined,
    digitalOImpresion: orden.digital_o_impresion ?? undefined,
    cantidades: orden.cantidades ?? undefined,
    materialLogo: orden.material_logo ?? undefined,
    materialTextos: orden.material_textos ?? undefined,
    materialImagenes: orden.material_imagenes ?? undefined,
    tieneReferencias: orden.tiene_referencias ?? undefined,
    referenciasLinks: orden.referencias_links ?? undefined,
    fechaLimiteBrief: orden.fecha_limite_brief ?? undefined,
    esUrgencia: orden.es_urgencia ?? undefined,
    enReclamo: orden.en_reclamo === true,
    reclamoMotivo: orden.reclamo_motivo?.trim() || null
  }
}

export const historialToActivity = (registro: HistorialMovimiento): ActivityEvent => ({
  id: registro.id.toString(),
  taskId: registro.id_orden.toString(),
  from: mapEstadoToStatus(registro.estado_anterior || ''),
  to: mapEstadoToStatus(registro.estado_nuevo || ''),
  actorId: registro.id_usuario.toString(),
  actorName: registro.nombre_usuario?.trim()
    ? resolveDisplayNombre(registro.nombre_usuario, registro.id_usuario)
    : null,
  timestamp: registro.timestamp,
  note: registro.comentario ?? 'Cambio de estado'
})

const toDateOnly = (value?: string) => {
  if (!value) return undefined
  // Si ya viene como date-only, no convertir (evita corrimientos por UTC)
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return undefined
  // Generar YYYY-MM-DD en zona horaria Argentina
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date)
}

/**
 * Ficha No OP (presupuesto / asesor técnico): correlativo FICHA-n asignado por BD.
 * No alcanza con el booleano en el Task: si numero_op es "FICHA-" (sin dígitos), es la misma alta.
 */
export function ordenUsaCorrelativoFichaNoOP(
  numeroOp: string | null | undefined,
  esFichaNoOP: boolean | null | undefined
): boolean {
  if (esFichaNoOP === true) return true
  const s = (numeroOp ?? '').trim()
  if (!s) return false
  const up = s.toUpperCase()
  return up.startsWith('FICHA') && !/^FICHA-[0-9]+$/.test(up)
}

/** `sectores[]` de la OP. «Claude» nunca va en la lista: la BD crearía una ficha de más. */
const sectoresParaGuardar = (task: Pick<Task, 'sectores' | 'assignedSector'>): string[] | null => {
  const lista = sectoresSinClaude(task.sectores)
  if (lista.length > 0) return lista
  return task.assignedSector && !esEstadoClaude(task.assignedSector) ? [task.assignedSector] : null
}

export const taskToOrdenPayload = (task: Omit<Task, 'id'> | Task): Partial<OrdenTrabajo> => {
  // Normalizar dniCuit: si es string vacío, convertir a null
  const dniCuitValue = task.dniCuit?.trim() || null

  const clientPhone = task.clientPhone?.trim() || null
  const whatsappLink =
    task.whatsappUrl?.trim() || buildWhatsappLinkFromPhone(clientPhone ?? undefined) || null

  // Asegurar que operario_asignado se normalice correctamente
  // Si es 'sin-asignar', convertir a null para la base de datos
  const operarioAsignado = task.ownerId && task.ownerId !== 'sin-asignar' 
    ? task.ownerId 
    : null

  const payload = {
    numero_op: task.opNumber,
    cliente: task.title,
    dni_cuit: dniCuitValue,
    descripcion: task.summary,
    estado: mapStatusToEstado(task.status), // Preservar el estado (columna) actual
    prioridad: mapPriorityToDb(task.priority),
    fecha_entrega: task.dueDate ? toDateOnly(task.dueDate) : null,
    hora_estimada: (() => {
      const h = task.estimatedTime?.trim()
      if (!h) return null
      const m = /^(\d{1,2}):(\d{2})/.exec(h)
      if (!m) return h.slice(0, 5)
      return `${m[1].padStart(2, '0')}:${m[2]}`
    })(),
    marcada_pagada: task.marcadaPagada === true,
    sin_pago: task.sinPago === true,
    pago_cuenta_corriente: task.pagoCuentaCorriente === true,
    monto_pago_parcial:
      task.montoPagoParcial != null && Number(task.montoPagoParcial) > 0
        ? Number(task.montoPagoParcial)
        : null,
    monto_saldo_pendiente:
      task.montoSaldoPendiente != null && Number(task.montoSaldoPendiente) > 0
        ? Number(task.montoSaldoPendiente)
        : null,
    fecha_creacion: task.createdAt,
    fecha_ingreso: task.updatedAt,
    fecha_ultimo_movimiento:
      typeof task.uiMovedAt === 'number' ? new Date(task.uiMovedAt).toISOString() : null,
    operario_asignado: operarioAsignado, // Normalizar: null si es 'sin-asignar'
    complejidad: mapImpactToComplejidad(task.impact),
    // Actualizar tanto sector como sector_inicial si cambian
    sector: task.assignedSector ?? (task.sectores && task.sectores.length > 0 ? task.sectores[0] : null), // Sector actual
    sectores: sectoresParaGuardar(task),
    sector_inicial: task.sectorInicial ?? task.assignedSector ?? (task.sectores && task.sectores.length > 0 ? task.sectores[0] : null), // Puede actualizarse si cambia
    materiales: task.materials.join(', '),
    nombre_creador: task.createdBy,
    foto_url: task.photoUrl?.trim() || null,
    usuario_trabajando_nombre: task.workingUser ?? null,
    telefono_cliente: clientPhone,
    email_cliente: task.clientEmail?.trim() || null,
    direccion_cliente: task.clientAddress?.trim() || null,
    whatsapp_link: whatsappLink,
    ubicacion_link: task.locationUrl?.trim() || null,
    drive_link: task.driveUrl?.trim() || null,
    etiquetas: task.tags && Array.isArray(task.tags) && task.tags.length > 0 ? task.tags : null,
    metros_cuadrados: task.metrosCuadrados || null,
    tipo_impresion: task.tipoImpresion?.trim() || null,
    etapa_taller_grafico: task.etapaTallerGrafico?.trim() || null,
    etapa_taller_grafico_fecha_inicio: task.etapaTallerGraficoFechaInicio || null,
    etapa_instalaciones: task.etapaInstalaciones?.trim() || null,
    etapa_instalaciones_fecha_inicio: task.etapaInstalacionesFechaInicio || null,
    etapa_taller_imprenta: task.etapaTallerImprenta?.trim() || null,
    etapa_taller_imprenta_fecha_inicio: task.etapaTallerImprentaFechaInicio || null,
    etapa_impresion_digital: task.etapaImpresionDigital?.trim() || null,
    etapa_impresion_digital_fecha_inicio: task.etapaImpresionDigitalFechaInicio || null,
    etapa_metalurgica: task.etapaMetalurgica?.trim() || null,
    etapa_metalurgica_fecha_inicio: task.etapaMetalurgicaFechaInicio || null,
    brief_publico: task.briefPublico?.trim() || null,
    objetivo_proyecto: task.objetivoProyecto?.trim() || null,
    publico_objetivo: task.publicoObjetivo?.trim() || null,
    estilo_diseno: task.estiloDiseno?.trim() || null,
    referencias: task.referencias?.trim() || null,
    deadline_brief: task.deadlineBrief ? toDateOnly(task.deadlineBrief) : null,
    es_ficha_no_op: ordenUsaCorrelativoFichaNoOP(task.opNumber, task.esFichaNoOP),
    ...(task.numeroFichaOriginal !== undefined
      ? {
          numero_ficha_original:
            task.numeroFichaOriginal != null && task.numeroFichaOriginal.trim() !== ''
              ? task.numeroFichaOriginal.trim()
              : null
        }
      : {}),
    planilla_preliminar: task.planillaPreliminar ?? false,
    ficha_tecnica_pdf_url: task.fichaTecnicaPdfUrl?.trim() || null,
    ficha_tecnica_cargada: task.fichaTecnicaCargada ?? false,
    ficha_tecnica_incompleta: task.fichaTecnicaIncompleta ?? false,
    presupuesto_enviado_cliente: task.presupuestoEnviadoCliente ?? false,
    presupuesto_armado: task.presupuestoArmado ?? false,
    presupuesto_en_espera: task.presupuestoEnEspera ?? false,
    galeria_carrusel: normalizeGaleriaCarrusel(task.galeriaCarrusel as unknown),
    ...(task.opBloqueada !== undefined ? { op_bloqueada: task.opBloqueada } : {}),
    espejo_sectores_op: task.espejoSectoresOp === true,
    ...(task.enReclamo !== undefined ? { en_reclamo: task.enReclamo } : {}),
    ...(task.reclamoMotivo !== undefined
      ? { reclamo_motivo: task.reclamoMotivo?.trim() || null }
      : {}),
    ...(task.panolSlot !== undefined
      ? { panol_slot: task.panolSlot?.trim() || null }
      : {})
  }

  return payload
}

// Convertir sub-tarea a Task
export const tareaToTask = (tarea: TareaRecord, orden: OrdenTrabajo): Task => {
  // Mapear estado_kanban a TaskStatus según el sector
  const mapSectorToStatus = (sector: string | null | undefined): TaskStatus => {
    if (!sector) return 'diseno-grafico'
    const sectorMap: Record<string, TaskStatus> = {
      Claude: 'claude',
      'Ingreso y Peritaje': 'diseno-grafico',
      'Peritaje en Proceso': 'diseno-proceso',
      'En Espera': 'en-espera',
      'Chapa y Pintura': 'taller-imprenta',
      'Estética y Lavado': 'taller-grafico',
      'Gestoría': 'instalaciones',
      'Fotos y Publicación': 'metalurgica',
      'Taller Mecánico': 'imprenta',
      'Finalizado en Taller': 'finalizado-taller',
      'Almacén de Entrega': 'almacen-entrega',
      'Listo para la Venta': 'finalizado-taller',
      'Entrega al Cliente': 'almacen-entrega',
      'Entrega al cliente': 'almacen-entrega',
      'Visitas a coordinar': 'visitas-a-coordinar',
      'Asesor Técnico': 'asesor-tecnico',
      'Presupuestos': 'presupuestos',
      'Armados/Enviados': 'armados-enviados-asesor-presupuestos',
      'No Aprobados': 'no-aprobados-asesor-presupuestos',
      'Finalizado': 'finalizado-asesor-presupuestos',
      'Mostrador': 'diseno-grafico',
      'Caja': 'diseno-grafico'
    }
    return sectorMap[sector] || 'diseno-grafico'
  }

  // Mapear estado_kanban a status
  const estadoToStatus: Record<string, TaskStatus> = {
    'Pendiente': mapSectorToStatus(tarea.sector),
    'En Proceso': mapSectorToStatus(tarea.sector),
    'Finalizado': 'almacen-entrega' // Las completadas no se muestran, pero por si acaso
  }

  return {
    id: `subtask-${tarea.id}`,
    opNumber: orden.numero_op,
    title: `${orden.cliente} - ${tarea.sector || 'Sector'}`,
    dniCuit: orden.dni_cuit ?? undefined,
    summary: tarea.descripcion_tarea,
    status: estadoToStatus[tarea.estado_kanban] || mapSectorToStatus(tarea.sector),
    priority: mapPriorityFromDb(orden.prioridad),
    ownerId: orden.operario_asignado ?? 'sin-asignar',
    createdBy: orden.nombre_creador ?? 'Sistema',
    workingUser: undefined,
    tags: [],
    materials: orden.materiales
      ? orden.materiales.split(',').map((m) => m.trim()).filter(Boolean)
      : [],
    assignedSector: tarea.sector || orden.sector || 'Sin sector',
    sectores: sectoresSinClaude(
      orden.sectores && orden.sectores.length > 0 ? orden.sectores : orden.sector ? [orden.sector] : []
    ),
    sectorInicial: orden.sector_inicial || orden.sector || undefined,
    esSubTarea: true,
    idFichaPrincipal: orden.id.toString(),
    photoUrl: orden.foto_url?.trim() || '',
    storyPoints: 0,
    progress: tarea.estado_kanban === 'Finalizado' ? 100 : tarea.estado_kanban === 'En Proceso' ? 50 : 0,
    createdAt: orden.fecha_creacion ?? new Date().toISOString(),
    dueDate: orden.fecha_entrega ?? orden.fecha_creacion ?? new Date().toISOString(),
    updatedAt: orden.fecha_ingreso ?? orden.fecha_creacion ?? new Date().toISOString(),
    impact: mapComplejidadToImpact(orden.complejidad),
    clientPhone: orden.telefono_cliente?.trim() || undefined,
    clientEmail: orden.email_cliente?.trim() || undefined,
    clientAddress: orden.direccion_cliente?.trim() || undefined,
    whatsappUrl: orden.whatsapp_link?.trim() || buildWhatsappLinkFromPhone(orden.telefono_cliente),
    locationUrl: orden.ubicacion_link?.trim() || undefined,
    driveUrl: orden.drive_link?.trim() || undefined,
    galeriaCarrusel: normalizeGaleriaCarrusel((orden as OrdenTrabajo).galeria_carrusel)
  }
}

export const parseTaskIdToOrdenId = (taskId: string): number | null => {
  const direct = Number(taskId)
  if (!Number.isNaN(direct)) return direct
  const match = taskId.match(/(\d+)/)
  return match ? Number(match[1]) : null
}

function countDefinedRealtimeOrdenFields(o: Partial<OrdenTrabajo>): number {
  let n = 0
  for (const v of Object.values(o)) {
    if (v !== undefined) n++
  }
  return n
}

function pickDefinedOrden(o: Partial<OrdenTrabajo>): Partial<OrdenTrabajo> {
  const out: Partial<OrdenTrabajo> = {}
  for (const [k, v] of Object.entries(o)) {
    if (v !== undefined) (out as Record<string, unknown>)[k] = v
  }
  return out
}

/**
 * Realtime `UPDATE` suele traer solo PK + columnas modificadas (replica identity DEFAULT).
 * Aplicar `ordenToTask` solo a ese trozo pisaba cliente/descripcion; si no venía `estado`,
 * el anti-rebote de `recentUserMoves` descartaba el evento entero (p. ej. borrado lógico sin reflejo al instante).
 */
export function taskFromRealtimeOrdenUpdate(prev: Task, incoming: OrdenTrabajo): Task {
  const sameId = String(incoming.id) === prev.id
  const defined = countDefinedRealtimeOrdenFields(incoming as Partial<OrdenTrabajo>)
  const looksSparse = sameId && defined > 0 && defined < 18

  if (!looksSparse) {
    return ordenToTask(incoming)
  }

  const idNum = parseTaskIdToOrdenId(prev.id) ?? incoming.id
  const base = taskToOrdenPayload(prev) as Partial<OrdenTrabajo>
  const merged: Partial<OrdenTrabajo> = {
    ...base,
    id: idNum,
    numero_op: prev.opNumber,
    entregado: prev.entregado,
    eliminada: prev.ordenEliminada === true,
    visible_en_tablero: prev.visibleEnTablero !== false,
    motivo_eliminacion: prev.motivoEliminacion ?? null,
    fecha_eliminacion: prev.fechaEliminacion ?? null,
    es_duplicado: prev.esDuplicado ?? false,
    id_orden_original: prev.idOrdenOriginal ?? null
  }
  if (!('orden_lineas_m2' in (incoming as object)) && prev.lineasMetrosM2?.length) {
    merged.orden_lineas_m2 = prev.lineasMetrosM2.map((r, i) => ({
      id: r.id ?? i,
      id_orden: idNum,
      tipo: r.tipo,
      metros_cuadrados: r.metrosCuadrados,
      sort_order: i
    }))
  }
  Object.assign(merged, pickDefinedOrden(incoming as Partial<OrdenTrabajo>))
  return ordenToTask(merged as OrdenTrabajo)
}

// Mapeo de sectores a roles permitidos
const SECTOR_TO_ROLES: Record<string, string[]> = {
  // La ficha sale de «Claude» hacia Diseño: se ofrece al mismo equipo.
  Claude: ['diseno', 'administracion'],
  'Ingreso y Peritaje': ['diseno', 'administracion'],
  'Peritaje en Proceso': ['diseno', 'administracion'],
  'En Espera': ['administracion', 'gerencia'],
  'Taller Mecánico': ['imprenta', 'administracion'],
  'Chapa y Pintura': ['taller', 'imprenta'],
  'Estética y Lavado': ['taller-grafico', 'taller'],
  'Gestoría': ['instalaciones', 'taller'],
  'Fotos y Publicación': ['metalurgica', 'taller'],
  'Finalizado en Taller': ['administracion', 'gerencia'],
  'Listo para la Venta': ['administracion', 'gerencia'],
  'Almacén de Entrega': ['administracion', 'gerencia', 'mostrador', 'caja', 'imprenta', 'taller-grafico'],
  'Entrega al Cliente': ['administracion', 'gerencia', 'mostrador', 'caja', 'imprenta', 'taller-grafico'],
  'Entrega al cliente': ['administracion', 'gerencia', 'mostrador', 'caja', 'imprenta', 'taller-grafico']
}

// Filtrar operarios según el sector de la ficha
export const filterOperariosBySector = (
  teamMembers: Array<{ id: string; name: string; role: string }>,
  sector: string | null | undefined
): Array<{ id: string; name: string; role: string }> => {
  if (!sector) return teamMembers
  
  const allowedRoles = SECTOR_TO_ROLES[sector] || []
  if (allowedRoles.length === 0) return teamMembers
  
  return teamMembers.filter((member) => {
    const roleLower = member.role.toLowerCase()
    return allowedRoles.some((allowed) => roleLower.includes(allowed.toLowerCase()))
  })
}

