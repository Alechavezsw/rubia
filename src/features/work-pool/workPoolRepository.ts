import { supabase } from '../../services/supabaseClient'
import type { MensajePedidoClienteRecord } from '../../types/api'
import type {
  WorkPoolAdminDashboard,
  WorkPoolBajaRegistro,
  WorkPoolFreelancerResumen,
  WorkPoolJob,
  WorkPoolJobAvance,
  WorkPoolOperarioAvance,
  WorkPoolOrdenSugerida,
  WorkPoolPedidoChat,
  WorkPoolPricingRule,
  WorkPoolProduct,
  WorkPoolProfile,
  WorkPoolResumenSector,
  WorkPoolSaldoOperario,
  WorkPoolSector,
  WorkPoolSolicitud,
  WorkPoolSolicitudNivel,
  WorkPoolSolicitudRubro,
  WorkPoolValoracion
} from '../../types/workPool'
import { WORK_POOL_ESTADO_LABELS } from '../../types/workPool'
import {
  esNombreTipoEmail,
  fallbackNombreSinEmail,
  nombreCompletoLegajo
} from '../../utils/usuarioDisplayName'
import { sectorsForProduct, operarioExternoRolForProduct, operarioRolForProduct } from './workPoolConfig'
import {
  generarPasswordPlotPhi,
  loginPlotPhiIdentidad
} from './workPoolCredenciales'
import {
  mapOrdenRow,
  mergeAndRankWorkPoolOpRows,
  parseWorkPoolOpQuery,
  WORK_POOL_OP_SEARCH_SELECT,
  type WorkPoolOpSearchRow
} from './workPoolOpSearch'
import {
  isOrdenEnTableroCola,
  supabaseHistorialSectorOrFilter,
  supabaseTableroColaOrFilter
} from './workPoolTablero'

function mapJob(row: Record<string, unknown>): WorkPoolJob {
  return {
    id: Number(row.id),
    sector: row.sector as WorkPoolJob['sector'],
    id_orden: row.id_orden != null ? Number(row.id_orden) : null,
    numero_op: (row.numero_op as string) ?? null,
    id_pedido_cliente: row.id_pedido_cliente != null ? Number(row.id_pedido_cliente) : null,
    numero_pedido: (row.numero_pedido as string) ?? null,
    titulo: String(row.titulo ?? ''),
    descripcion: (row.descripcion as string) ?? null,
    modo: row.modo as WorkPoolJob['modo'],
    estado: row.estado as WorkPoolJob['estado'],
    prioridad: String(row.prioridad ?? 'normal'),
    plazo: (row.plazo as string) ?? null,
    monto_presupuestado: Number(row.monto_presupuestado ?? 0),
    monto_final: row.monto_final != null ? Number(row.monto_final) : null,
    moneda: String(row.moneda ?? 'ARS'),
    id_usuario_asignado: row.id_usuario_asignado != null ? Number(row.id_usuario_asignado) : null,
    id_usuario_creador: row.id_usuario_creador != null ? Number(row.id_usuario_creador) : null,
    codigo_tarifa: (row.codigo_tarifa as string) ?? null,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    notas_entrega: (row.notas_entrega as string) ?? null,
    motivo_rechazo: (row.motivo_rechazo as string) ?? null,
    tomado_at: (row.tomado_at as string) ?? null,
    entregado_at: (row.entregado_at as string) ?? null,
    aprobado_at: (row.aprobado_at as string) ?? null,
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
    asignado_nombre: (row.asignado_nombre as string) ?? null
  }
}

export async function listWorkPoolJobs(opts: {
  sector?: WorkPoolSector
  estado?: string
  soloDisponibles?: boolean
  idUsuario?: number
  limit?: number
}): Promise<{ success: boolean; data?: WorkPoolJob[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  let query = supabase
    .from('work_pool_jobs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 200)

  if (opts.sector) query = query.eq('sector', opts.sector)
  if (opts.estado) query = query.eq('estado', opts.estado)
  if (opts.soloDisponibles) query = query.eq('estado', 'disponible')
  if (opts.idUsuario) query = query.eq('id_usuario_asignado', opts.idUsuario)

  const { data, error } = await query
  if (error) return { success: false, error: error.message }
  return { success: true, data: (data ?? []).map((r) => mapJob(r as Record<string, unknown>)) }
}

/** Operario externo: trabajos asignados + publicados en bolsa (disponible) del producto. */
export async function listWorkPoolJobsForOperario(
  idUsuario: number,
  product: WorkPoolProduct
): Promise<{ success: boolean; data?: WorkPoolJob[]; error?: string }> {
  const sectors = sectorsForProduct(product)
  const assignedBatches = await Promise.all(
    sectors.map((s) => listWorkPoolJobs({ sector: s, idUsuario, limit: 100 }))
  )
  const bolsaBatches = await Promise.all(
    sectors.map((s) => listWorkPoolJobs({ sector: s, soloDisponibles: true, limit: 100 }))
  )

  const failed =
    assignedBatches.find((b) => !b.success) || bolsaBatches.find((b) => !b.success)
  if (failed && !failed.success) return { success: false, error: failed.error }

  const seen = new Set<number>()
  const merged: WorkPoolJob[] = []
  for (const batch of [...bolsaBatches, ...assignedBatches]) {
    for (const job of batch.data ?? []) {
      if (seen.has(job.id)) continue
      seen.add(job.id)
      merged.push(job)
    }
  }
  merged.sort((a, b) => {
    const rank = (j: WorkPoolJob) => (j.estado === 'disponible' ? 0 : 1)
    return rank(a) - rank(b) || String(b.created_at).localeCompare(String(a.created_at))
  })
  return { success: true, data: merged }
}

async function patchWorkPoolJobPedidoPortal(
  jobId: number,
  input: {
    id_pedido_cliente?: number
    numero_pedido?: string
    id_usuario_asignado?: number
    modo?: 'bolsa' | 'asignado'
  }
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Sin conexión a Supabase' }
  const patch: Record<string, unknown> = {}
  if (input.id_pedido_cliente != null) patch.id_pedido_cliente = input.id_pedido_cliente
  if (input.numero_pedido) patch.numero_pedido = input.numero_pedido
  if (input.id_usuario_asignado != null) {
    patch.id_usuario_asignado = input.id_usuario_asignado
    patch.modo = input.modo ?? 'asignado'
    patch.estado = 'asignado'
    patch.tomado_at = new Date().toISOString()
  }
  if (Object.keys(patch).length === 0) return { ok: true }
  const { error } = await supabase.from('work_pool_jobs').update(patch).eq('id', jobId)
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

async function mergeWorkPoolJobMetadata(
  jobId: number,
  extra: Record<string, unknown>
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Sin conexión a Supabase' }
  const { data, error: readErr } = await supabase
    .from('work_pool_jobs')
    .select('metadata')
    .eq('id', jobId)
    .maybeSingle()
  if (readErr) return { ok: false, error: readErr.message }
  const prev =
    data?.metadata && typeof data.metadata === 'object' && !Array.isArray(data.metadata)
      ? (data.metadata as Record<string, unknown>)
      : {}
  const { error } = await supabase
    .from('work_pool_jobs')
    .update({ metadata: { ...prev, ...extra } })
    .eq('id', jobId)
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

function activasOrdenesFilter<T extends { or: (filters: string) => T }>(query: T): T {
  return query.or('eliminada.eq.false,eliminada.is.null')
}

function mapOrdenTableroSugerida(row: WorkPoolOpSearchRow): WorkPoolOrdenSugerida {
  return {
    id: row.id,
    numero_op: row.numero_op,
    cliente: row.cliente,
    descripcion: row.descripcion,
    estado: row.estado,
    sector: row.sector,
    en_tablero: true,
    en_tablero_diseno: true,
    brief_publico: row.brief_publico,
    objetivo_proyecto: row.objetivo_proyecto,
    brief_token: row.brief_token,
    id_pedido_cliente: row.id_pedido_cliente
  }
}

export async function listOrdenesTableroPorSector(
  sector: WorkPoolSector,
  limit = 30
): Promise<{ success: boolean; data?: WorkPoolOrdenSugerida[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const { data, error } = await activasOrdenesFilter(
    supabase
      .from('ordenes_trabajo')
      .select(WORK_POOL_OP_SEARCH_SELECT)
      .or(supabaseTableroColaOrFilter(sector))
  )
    .order('fecha_creacion', { ascending: false })
    .limit(limit)

  if (error) return { success: false, error: error.message }

  return {
    success: true,
    data: (data ?? []).map((row) => mapOrdenTableroSugerida(mapOrdenRow(row as Record<string, unknown>)))
  }
}

/** @deprecated Usar listOrdenesTableroPorSector('diseno') */
export async function listOrdenesDisenoGraficoTablero(limit = 30) {
  return listOrdenesTableroPorSector('diseno', limit)
}

export type WorkPoolOperarioTrabajoItem = {
  id: string
  tipo: 'bolsa' | 'orden'
  titulo: string
  subtitulo: string
  fecha: string | null
  estado: string
  numero_op: string | null
  monto?: number | null
}

export type WorkPoolOperarioDetail = {
  foto_url: string | null
  legajo_sector: string | null
  saldo_pendiente: number
  acreditado: number
  trabajos: WorkPoolOperarioTrabajoItem[]
}

export async function loadOperarioWorkPoolDetail(input: {
  idUsuario: number
  nombre: string
  sector: WorkPoolSector
}): Promise<{ success: boolean; data?: WorkPoolOperarioDetail; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const nombreNorm = input.nombre.trim().toLowerCase()
  const nombreLocal = nombreNorm.split('@')[0]

  const [jobsRes, ordenesRes, saldoRes, legajoRes] = await Promise.all([
    listWorkPoolJobs({ sector: input.sector, idUsuario: input.idUsuario, limit: 40 }),
    fetchOrdenesTableroHistorial(input.sector, 200),
    getSaldoOperario(input.idUsuario),
    supabase.rpc('obtener_legajo_empleado', { p_id_usuario: input.idUsuario })
  ])

  const trabajos: WorkPoolOperarioTrabajoItem[] = []

  for (const job of jobsRes.data ?? []) {
    trabajos.push({
      id: `job-${job.id}`,
      tipo: 'bolsa',
      titulo: job.titulo || job.numero_op || `Trabajo #${job.id}`,
      subtitulo: job.descripcion?.slice(0, 120) ?? '',
      fecha: job.aprobado_at ?? job.entregado_at ?? job.tomado_at ?? job.created_at,
      estado: job.estado,
      numero_op: job.numero_op,
      monto: job.monto_final ?? job.monto_presupuestado
    })
  }

  for (const orden of ordenesRes.data ?? []) {
    const opName = (orden.operario_asignado ?? '').toLowerCase()
    if (!opName.includes(nombreLocal) && !opName.includes(nombreNorm)) continue
    trabajos.push({
      id: `orden-${orden.numero_op ?? orden.fecha_creacion}`,
      tipo: 'orden',
      titulo: orden.numero_op
        ? `OP ${orden.numero_op}${orden.cliente ? ` · ${orden.cliente}` : ''}`
        : orden.descripcion?.slice(0, 80) || 'Trabajo en tablero',
      subtitulo: orden.descripcion?.slice(0, 100) ?? orden.estado ?? '',
      fecha: orden.fecha_entrega ?? orden.fecha_creacion,
      estado: orden.estado ?? 'tablero',
      numero_op: orden.numero_op ?? null
    })
  }

  trabajos.sort((a, b) => {
    const ta = a.fecha ? new Date(a.fecha).getTime() : 0
    const tb = b.fecha ? new Date(b.fecha).getTime() : 0
    return tb - ta
  })

  const legajoRow = Array.isArray(legajoRes.data) ? legajoRes.data[0] : legajoRes.data
  const legajo = legajoRow as { foto_url?: string | null; sector?: string | null } | null

  return {
    success: true,
    data: {
      foto_url: (legajo?.foto_url ?? '').trim() || null,
      legajo_sector: legajo?.sector ?? null,
      saldo_pendiente: saldoRes.data?.saldo_pendiente ?? 0,
      acreditado: saldoRes.data?.acreditado ?? 0,
      trabajos: trabajos.slice(0, 24)
    }
  }
}

export async function updateWorkPoolUsuarioNombre(
  idUsuario: number,
  nombre: string
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const clean = nombre.trim()
  if (!clean) return { success: false, error: 'Nombre vacío' }

  const { error } = await supabase.from('usuarios').update({ nombre: clean }).eq('id', idUsuario)
  if (error) return { success: false, error: error.message }

  // Si tiene legajo, sincronizar nombre/apellido aproximado
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length >= 1) {
    const apellido = parts.length > 1 ? parts.slice(1).join(' ') : null
    await supabase
      .from('legajos_empleados')
      .update({
        nombre: parts[0],
        ...(apellido ? { apellido } : {})
      })
      .eq('id_usuario', idUsuario)
  }

  return { success: true }
}

export type WorkPoolLegajoPersona = {
  nombre: string | null
  apellido: string | null
  telefono: string | null
  dni: string | null
  fecha_nacimiento: string | null
  direccion: string | null
  foto_url: string | null
  email: string | null
  fecha_ingreso: string | null
}

export async function loadWorkPoolLegajoPersona(
  idUsuario: number
): Promise<{ success: boolean; data?: WorkPoolLegajoPersona; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const { data, error } = await supabase.rpc('obtener_legajo_empleado', { p_id_usuario: idUsuario })
  if (error) return { success: false, error: error.message }

  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null
  if (!row) {
    return {
      success: true,
      data: {
        nombre: null,
        apellido: null,
        telefono: null,
        dni: null,
        fecha_nacimiento: null,
        direccion: null,
        foto_url: null,
        email: null,
        fecha_ingreso: null
      }
    }
  }

  return {
    success: true,
    data: {
      nombre: (row.nombre as string) ?? null,
      apellido: (row.apellido as string) ?? null,
      telefono: (row.telefono as string) ?? null,
      dni: (row.dni as string) ?? null,
      fecha_nacimiento: (row.fecha_nacimiento as string) ?? null,
      direccion: (row.direccion as string) ?? null,
      foto_url: (row.foto_url as string) ?? null,
      email: (row.email as string) ?? null,
      fecha_ingreso: (row.fecha_ingreso as string) ?? null
    }
  }
}

export async function saveWorkPoolLegajoPersona(
  idUsuario: number,
  persona: WorkPoolLegajoPersona & { sector?: string | null }
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const fechaIngreso =
    persona.fecha_ingreso?.trim() || new Date().toISOString().slice(0, 10)

  const { error } = await supabase.rpc('crear_actualizar_legajo', {
    p_id_usuario: idUsuario,
    p_nombre: persona.nombre?.trim() || null,
    p_apellido: persona.apellido?.trim() || null,
    p_telefono: persona.telefono?.trim() || null,
    p_ubicacion: null,
    p_foto_url: persona.foto_url?.trim() || null,
    p_sector: persona.sector?.trim() || null,
    p_funciones: null,
    p_fecha_ingreso: fechaIngreso,
    p_fecha_nacimiento: persona.fecha_nacimiento?.trim() || null,
    p_dni: persona.dni?.trim() || null,
    p_direccion: persona.direccion?.trim() || null,
    p_email: persona.email?.trim() || null,
    p_estado_civil: null,
    p_contacto_emergencia_nombre: null,
    p_contacto_emergencia_telefono: null,
    p_observaciones: null
  })

  return error ? { success: false, error: error.message } : { success: true }
}

export async function upsertWorkPoolProfile(input: {
  id_usuario: number
  sector: WorkPoolSector
  skills: string[]
  zona_cobertura: string | null
  activo: boolean
  aprobado: boolean
  notas_admin: string | null
}): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const { error } = await supabase.from('work_pool_profiles').upsert(
    {
      id_usuario: input.id_usuario,
      sector: input.sector,
      skills: input.skills,
      zona_cobertura: input.zona_cobertura,
      activo: input.activo,
      aprobado: input.aprobado,
      notas_admin: input.notas_admin,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'id_usuario,sector' }
  )

  return error ? { success: false, error: error.message } : { success: true }
}

export async function listWorkPoolValoraciones(
  idUsuario: number
): Promise<{ success: boolean; data?: WorkPoolValoracion[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const { data, error } = await supabase
    .from('work_pool_valoraciones')
    .select('id, id_usuario, id_job, numero_op, rating, comentario, id_usuario_autor, created_at')
    .eq('id_usuario', idUsuario)
    .order('created_at', { ascending: false })
    .limit(40)

  if (error) return { success: false, error: error.message }

  const adminRows = (data ?? []).map((row) => ({
    id: Number((row as { id: number }).id),
    id_usuario: Number((row as { id_usuario: number }).id_usuario),
    id_job: (row as { id_job?: number | null }).id_job != null ? Number((row as { id_job: number }).id_job) : null,
    numero_op: (row as { numero_op?: string | null }).numero_op ?? null,
    rating: Number((row as { rating: number }).rating),
    comentario: (row as { comentario?: string | null }).comentario ?? null,
    id_usuario_autor:
      (row as { id_usuario_autor?: number | null }).id_usuario_autor != null
        ? Number((row as { id_usuario_autor: number }).id_usuario_autor)
        : null,
    created_at: String((row as { created_at: string }).created_at),
    origen: 'admin' as const
  }))

  return { success: true, data: adminRows }
}

export async function crearWorkPoolValoracion(input: {
  id_usuario: number
  rating: number
  comentario?: string
  numero_op?: string
  id_job?: number
  id_usuario_autor?: number
}): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)))
  const { error } = await supabase.from('work_pool_valoraciones').insert({
    id_usuario: input.id_usuario,
    rating,
    comentario: input.comentario?.trim() || null,
    numero_op: input.numero_op?.trim() || null,
    id_job: input.id_job ?? null,
    id_usuario_autor: input.id_usuario_autor ?? null
  })
  return error ? { success: false, error: error.message } : { success: true }
}

/**
 * Valoraciones del cliente ligadas a OPs del operario.
 * Fuente: encuesta post-entrega del portal (/firma-cliente → atencion_satisfaccion_entrega).
 */
export async function listValoracionesClientePorOps(
  numerosOp: string[]
): Promise<{ success: boolean; data?: WorkPoolValoracion[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const ops = [...new Set(numerosOp.map((o) => o.trim()).filter(Boolean))]
  if (ops.length === 0) return { success: true, data: [] }

  const { data, error } = await supabase
    .from('atencion_satisfaccion_entrega')
    .select('id, numero_op, rating, comentario, created_at, updated_at')
    .in('numero_op', ops)
    .order('updated_at', { ascending: false })
    .limit(40)

  if (error) return { success: false, error: error.message }

  return {
    success: true,
    data: (data ?? []).map((row) => ({
      id: Number((row as { id: number }).id),
      id_usuario: 0,
      id_job: null,
      numero_op: (row as { numero_op?: string | null }).numero_op ?? null,
      rating: Number((row as { rating: number }).rating),
      comentario: (row as { comentario?: string | null }).comentario ?? null,
      id_usuario_autor: null,
      created_at: String(
        (row as { updated_at?: string; created_at: string }).updated_at ||
          (row as { created_at: string }).created_at
      ),
      origen: 'cliente' as const
    }))
  }
}

export async function searchOrdenesWorkPool(
  query: string,
  limit = 15,
  opts?: { incluirTableroSector?: WorkPoolSector }
): Promise<{ success: boolean; data?: WorkPoolOrdenSugerida[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const parsed = parseWorkPoolOpQuery(query)
  if (!parsed.canSearch) return { success: true, data: [] }

  const fetchIlike = async (column: string, value: string, take: number) => {
    const pattern = `%${value.replace(/[%_\\]/g, '\\$&')}%`
    const { data, error } = await activasOrdenesFilter(
      supabase!
        .from('ordenes_trabajo')
        .select(WORK_POOL_OP_SEARCH_SELECT)
        .ilike(column, pattern)
    )
      .order('fecha_creacion', { ascending: false })
      .limit(take)

    if (error) throw new Error(error.message)
    return (data ?? []).map((row) => mapOrdenRow(row as Record<string, unknown>))
  }

  try {
    const tasks: Promise<ReturnType<typeof mapOrdenRow>[]>[] = []

    if (parsed.idBd != null) {
      tasks.push(
        (async () => {
          const { data, error } = await activasOrdenesFilter(
            supabase.from('ordenes_trabajo').select(WORK_POOL_OP_SEARCH_SELECT).eq('id', parsed.idBd!)
          )
          if (error) throw new Error(error.message)
          return (data ?? []).map((row) => mapOrdenRow(row as Record<string, unknown>))
        })()
      )
    }

    if (parsed.opDigits) {
      tasks.push(fetchIlike('numero_op', parsed.opDigits, 30))
      tasks.push(fetchIlike('numero_ficha_original', parsed.opDigits, 12))
      if (parsed.opRaw && parsed.opRaw !== parsed.opDigits) {
        tasks.push(fetchIlike('numero_op', parsed.opRaw, 20))
      }
    }

    const searchTerms = new Set<string>()
    if (parsed.textBlob.length >= 2) searchTerms.add(parsed.textBlob)
    for (const token of parsed.tokens) searchTerms.add(token)

    for (const term of searchTerms) {
      if (parsed.isOpNumeric && term.replace(/\D/g, '') === parsed.opDigits) continue
      tasks.push(fetchIlike('cliente', term, 20))
      tasks.push(fetchIlike('descripcion', term, 15))
      tasks.push(fetchIlike('dni_cuit', term.replace(/\s/g, ''), 12))
      if (term.replace(/\D/g, '').length >= 4) {
        tasks.push(fetchIlike('telefono_cliente', term.replace(/\D/g, ''), 10))
      }
      if (term.includes('@')) {
        tasks.push(fetchIlike('email_cliente', term, 10))
      }
    }

    if (opts?.incluirTableroSector) {
      const tableroSector = opts.incluirTableroSector
      tasks.push(
        (async () => {
          const res = await listOrdenesTableroPorSector(tableroSector, 40)
          if (!res.success || !res.data) return []
          const q = parsed.textBlob
          if (!q || q.length < 2) {
            return res.data.map((o) => mapOrdenRow({ ...o, en_tablero: true, en_tablero_diseno: true }))
          }
          return res.data
            .filter((o) => {
              const blob = `${o.numero_op} ${o.cliente} ${o.descripcion ?? ''}`.toLowerCase()
              return blob.includes(q) || parsed.tokens.some((t) => blob.includes(t))
            })
            .map((o) => mapOrdenRow({ ...o, en_tablero: true, en_tablero_diseno: true }))
        })()
      )
    }

    const batches = await Promise.all(tasks)
    const tableroSector = opts?.incluirTableroSector
    const marked = batches.map((batch) =>
      batch.map((row) => {
        const enCola =
          row.en_tablero ??
          row.en_tablero_diseno ??
          (tableroSector ? isOrdenEnTableroCola(row.estado, tableroSector, row.sector) : false)
        return { ...row, en_tablero: enCola, en_tablero_diseno: enCola }
      })
    ) as WorkPoolOpSearchRow[][]
    const data = mergeAndRankWorkPoolOpRows(marked, parsed, limit)
    return { success: true, data }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error al buscar OP'
    return { success: false, error: msg }
  }
}

export async function findWorkPoolJobForOp(
  numeroOp: string,
  sector: WorkPoolSector
): Promise<{ success: boolean; data?: WorkPoolJob | null; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const op = numeroOp.trim()
  if (!op) return { success: true, data: null }

  const { data, error } = await supabase
    .from('work_pool_jobs')
    .select('*')
    .eq('sector', sector)
    .eq('numero_op', op)
    .not('estado', 'in', '("cancelado")')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) return { success: false, error: error.message }
  if (!data) return { success: true, data: null }
  return { success: true, data: mapJob(data as Record<string, unknown>) }
}

export async function listPricingRules(
  sector: WorkPoolSector
): Promise<{ success: boolean; data?: WorkPoolPricingRule[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase
    .from('work_pool_pricing_rules')
    .select('*')
    .eq('sector', sector)
    .eq('activo', true)
    .order('nombre')
  if (error) return { success: false, error: error.message }
  return {
    success: true,
    data: (data ?? []) as WorkPoolPricingRule[]
  }
}

export async function crearWorkPoolJob(input: {
  sector: WorkPoolSector
  numero_op?: string
  titulo?: string
  descripcion?: string
  modo?: 'bolsa' | 'asignado'
  monto?: number
  codigo_tarifa?: string
  id_usuario_creador?: number
  id_usuario_asignado?: number
  plazo?: string
  prioridad?: string
  id_pedido_cliente?: number
  numero_pedido?: string
  /** Brief público sin OP: se guarda en metadata del job */
  brief_token?: string
  id_brief?: number
}): Promise<{ success: boolean; data?: WorkPoolJob; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const rpcBase = {
    p_sector: input.sector,
    p_numero_op: input.numero_op ?? null,
    p_titulo: input.titulo ?? null,
    p_descripcion: input.descripcion ?? null,
    p_modo: input.modo ?? 'bolsa',
    p_monto: input.monto ?? null,
    p_codigo_tarifa: input.codigo_tarifa ?? null,
    p_id_usuario_creador: input.id_usuario_creador ?? null,
    p_id_usuario_asignado: input.id_usuario_asignado ?? null,
    p_plazo: input.plazo ?? null,
    p_prioridad: input.prioridad ?? 'normal'
  }

  let data: unknown = null
  let error: { message: string } | null = null

  const full = await supabase.rpc('work_pool_crear_job', {
    ...rpcBase,
    p_id_pedido_cliente: input.id_pedido_cliente ?? null,
    p_numero_pedido: input.numero_pedido ?? null
  })
  data = full.data
  error = full.error

  if (error) {
    const msg = error.message.toLowerCase()
    const rpcSignatureMismatch =
      msg.includes('does not exist') ||
      msg.includes('could not find') ||
      msg.includes('no matches') ||
      msg.includes('p_id_pedido')
    if (rpcSignatureMismatch) {
      const legacy = await supabase.rpc('work_pool_crear_job', rpcBase)
      data = legacy.data
      error = legacy.error
    }
  }

  if (error) return { success: false, error: error.message }
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return { success: false, error: 'No se creó el trabajo' }

  const jobId = Number((row as { id: number }).id)
  if (input.id_pedido_cliente || input.numero_pedido || input.id_usuario_asignado) {
    const patched = await patchWorkPoolJobPedidoPortal(jobId, {
      id_pedido_cliente: input.id_pedido_cliente,
      numero_pedido: input.numero_pedido,
      id_usuario_asignado: input.id_usuario_asignado,
      modo: input.modo
    })
    if (!patched.ok) {
      return {
        success: false,
        error:
          patched.error ||
          'El trabajo se creó pero no se pudo vincular el pedido ni la asignación. Aplicá el patch SQL 2026-06-13 en Supabase.'
      }
    }
  }

  if (input.brief_token || input.id_brief != null) {
    const metaPatch: Record<string, unknown> = { origen: 'brief' }
    if (input.brief_token) metaPatch.brief_token = input.brief_token
    if (input.id_brief != null) metaPatch.id_brief = input.id_brief
    const linked = await mergeWorkPoolJobMetadata(jobId, metaPatch)
    if (!linked.ok) {
      return {
        success: false,
        error: linked.error || 'El trabajo se creó pero no se pudo vincular el brief'
      }
    }
  }

  const { data: fresh } = await supabase
    .from('work_pool_jobs')
    .select('*')
    .eq('id', jobId)
    .maybeSingle()
  return { success: true, data: fresh ? mapJob(fresh as Record<string, unknown>) : mapJob(row as Record<string, unknown>) }
}

export async function tomarWorkPoolJob(
  idJob: number,
  idUsuario: number
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { error } = await supabase.rpc('work_pool_tomar_job', {
    p_id_job: idJob,
    p_id_usuario: idUsuario
  })
  if (error) return { success: false, error: error.message }
  const { registrarActividadOperarioAutomatica } = await import('./workPoolOperarioNotas')
  void registrarActividadOperarioAutomatica({
    id_usuario: idUsuario,
    id_job: idJob,
    detalle: 'Tomó el trabajo',
    titulo: 'Inicio de trabajo'
  })
  return { success: true }
}

export async function entregarWorkPoolJob(
  idJob: number,
  idUsuario: number,
  notas?: string,
  driveUrl?: string
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const drive = (driveUrl ?? '').trim()
  if (!drive) {
    return { success: false, error: 'Para entregar necesitás el link de Google Drive' }
  }
  const { error } = await supabase.rpc('work_pool_entregar_job', {
    p_id_job: idJob,
    p_id_usuario: idUsuario,
    p_notas: notas ?? null,
    p_drive_url: drive
  })
  if (error) return { success: false, error: error.message }
  const { registrarActividadOperarioAutomatica } = await import('./workPoolOperarioNotas')
  void registrarActividadOperarioAutomatica({
    id_usuario: idUsuario,
    id_job: idJob,
    detalle: notas?.trim() || 'Entregó el trabajo',
    titulo: 'Entrega'
  })
  return { success: true }
}

export type WorkPoolJobDetalleBrief = {
  id: number
  token: string
  cliente_nombre_completo: string | null
  cliente_empresa: string | null
  telefono_cliente: string | null
  email_cliente: string | null
  tipo_producto_servicio: string[] | null
  tipo_producto_otro: string | null
  objetivo_proyecto: string | null
  brief_publico: string | null
  estilo_diseno: string | null
  referencias: string | null
  referencias_links: string | null
  donde_colocados: string | null
  digital_o_impresion: string | null
  cantidades: string | null
  material_logo: string | null
  material_textos: string | null
  material_imagenes: string | null
  fecha_limite_brief: string | null
  es_urgencia: boolean | null
  mockup_url: string | null
  archivos: Array<{
    id: number
    nombre_archivo: string | null
    url: string
    tipo: string | null
  }>
}

export type WorkPoolJobDetalleOperario = {
  job: {
    id: number
    titulo: string
    descripcion: string | null
    sector: string
    estado: string
    modo: string
    prioridad: string
    plazo: string | null
    monto_presupuestado: number
    monto_final: number | null
    numero_op: string | null
    numero_pedido: string | null
    id_orden: number | null
    id_pedido_cliente: number | null
    metadata: Record<string, unknown>
    notas_entrega: string | null
    motivo_rechazo: string | null
    entregado_at: string | null
    tomado_at: string | null
    aprobado_at: string | null
    created_at: string | null
  }
  orden: {
    id: number
    numero_op: string | null
    cliente: string | null
    cliente_empresa: string | null
    cliente_nombre_completo: string | null
    sector: string | null
    descripcion: string | null
    brief_publico: string | null
    objetivo_proyecto: string | null
    publico_objetivo: string | null
    etiquetas: string | string[] | null
    foto_url: string | null
    fecha_limite_brief: string | null
    deadline_brief: string | null
    id_pedido_cliente: number | null
    brief_token: string | null
  } | null
  /** Brief público vinculado (sin OP) */
  brief: WorkPoolJobDetalleBrief | null
  adjuntos: Array<{
    id: number
    titulo: string | null
    url: string
    creado_en: string | null
    es_evidencia_campo: boolean | null
  }>
  pedido_archivos: Array<{
    id: number
    nombre_archivo: string | null
    url: string
    tipo: string | null
    uploaded_at: string | null
  }>
  entrega_drive_url: string | null
}

function mapBriefDetalleRow(
  row: Record<string, unknown>,
  archivos: WorkPoolJobDetalleBrief['archivos'] = []
): WorkPoolJobDetalleBrief {
  const tipos = row.tipo_producto_servicio
  return {
    id: Number(row.id),
    token: String(row.token ?? ''),
    cliente_nombre_completo: (row.cliente_nombre_completo as string) ?? null,
    cliente_empresa: (row.cliente_empresa as string) ?? null,
    telefono_cliente: (row.telefono_cliente as string) ?? null,
    email_cliente: (row.email_cliente as string) ?? null,
    tipo_producto_servicio: Array.isArray(tipos) ? (tipos as string[]) : null,
    tipo_producto_otro: (row.tipo_producto_otro as string) ?? null,
    objetivo_proyecto: (row.objetivo_proyecto as string) ?? null,
    brief_publico: (row.brief_publico as string) ?? null,
    estilo_diseno: (row.estilo_diseno as string) ?? null,
    referencias: (row.referencias as string) ?? null,
    referencias_links: (row.referencias_links as string) ?? null,
    donde_colocados: (row.donde_colocados as string) ?? null,
    digital_o_impresion: (row.digital_o_impresion as string) ?? null,
    cantidades: (row.cantidades as string) ?? null,
    material_logo: (row.material_logo as string) ?? null,
    material_textos: (row.material_textos as string) ?? null,
    material_imagenes: (row.material_imagenes as string) ?? null,
    fecha_limite_brief: (row.fecha_limite_brief as string) ?? null,
    es_urgencia: row.es_urgencia == null ? null : Boolean(row.es_urgencia),
    mockup_url: (row.mockup_url as string) ?? null,
    archivos
  }
}

async function loadBriefArchivos(idBrief: number): Promise<WorkPoolJobDetalleBrief['archivos']> {
  if (!supabase) return []
  const { data } = await supabase
    .from('briefs_publicos_archivos')
    .select('id, nombre_archivo, url, tipo')
    .eq('id_brief', idBrief)
    .order('id', { ascending: false })
  return (data ?? [])
    .filter((a) => a.url)
    .map((a) => ({
      id: Number(a.id),
      nombre_archivo: (a.nombre_archivo as string) ?? null,
      url: String(a.url),
      tipo: (a.tipo as string) ?? null
    }))
}

async function resolveBriefForWorkPoolJob(job: WorkPoolJobDetalleOperario['job']): Promise<WorkPoolJobDetalleBrief | null> {
  if (!supabase) return null
  if (job.id_orden || job.numero_op) return null

  const meta = job.metadata ?? {}
  const token =
    typeof meta.brief_token === 'string' && meta.brief_token.trim()
      ? meta.brief_token.trim()
      : null
  const idBriefMeta =
    meta.id_brief != null && Number.isFinite(Number(meta.id_brief)) ? Number(meta.id_brief) : null

  if (token) {
    const { data, error } = await supabase.rpc('obtener_brief_por_token', { p_token: token })
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data
      if (row && typeof row === 'object') {
        const r = row as Record<string, unknown>
        const id = Number(r.id)
        const archivos = Number.isFinite(id) ? await loadBriefArchivos(id) : []
        return mapBriefDetalleRow(r, archivos)
      }
    }
  }

  if (idBriefMeta) {
    const { data } = await supabase.from('briefs_publicos').select('*').eq('id', idBriefMeta).maybeSingle()
    if (data) {
      const archivos = await loadBriefArchivos(idBriefMeta)
      let mockupUrl: string | null =
        archivos.find((a) => (a.tipo || '').includes('mockup'))?.url ?? archivos[0]?.url ?? null
      try {
        const { data: mu } = await supabase.rpc('brief_mockup_url', { p_id_brief: idBriefMeta })
        if (typeof mu === 'string' && mu.trim()) mockupUrl = mu
      } catch {
        /* ignore */
      }
      return mapBriefDetalleRow({ ...data, mockup_url: mockupUrl }, archivos)
    }
  }

  // Fallback jobs viejos sin metadata: matchear por cliente del título ("Empresa · tipo")
  const clienteHint = String(job.titulo || '')
    .split('·')[0]
    ?.trim()
  if (!clienteHint || clienteHint.length < 3) return null

  const safeHint = clienteHint.replace(/[%_,]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!safeHint) return null

  const { data: candidates } = await supabase
    .from('briefs_publicos')
    .select('*')
    .or(`cliente_empresa.ilike.%${safeHint}%,cliente_nombre_completo.ilike.%${safeHint}%`)
    .order('id', { ascending: false })
    .limit(8)

  if (!candidates?.length) return null

  // Preferir brief con mockup reciente
  let pick = candidates[0]
  for (const c of candidates) {
    const id = Number(c.id)
    try {
      const { data: mu } = await supabase.rpc('brief_mockup_url', { p_id_brief: id })
      if (typeof mu === 'string' && mu.trim()) {
        pick = c
        const archivos = await loadBriefArchivos(id)
        return mapBriefDetalleRow({ ...c, token: c.token, mockup_url: mu }, archivos)
      }
    } catch {
      /* try next */
    }
  }

  const id = Number(pick.id)
  const archivos = await loadBriefArchivos(id)
  return mapBriefDetalleRow(
    {
      ...pick,
      token: pick.token,
      mockup_url: archivos.find((a) => (a.tipo || '').includes('mockup'))?.url ?? archivos[0]?.url ?? null
    },
    archivos
  )
}

export async function loadWorkPoolJobDetalleOperario(
  idJob: number,
  idUsuario: number
): Promise<{ success: boolean; data?: WorkPoolJobDetalleOperario; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('work_pool_job_detalle_operario', {
    p_id_job: idJob,
    p_id_usuario: idUsuario
  })
  if (error) return { success: false, error: error.message }
  if (!data || typeof data !== 'object') {
    return { success: false, error: 'Sin detalle del trabajo' }
  }
  const raw = data as Record<string, unknown>
  const job = (raw.job ?? {}) as WorkPoolJobDetalleOperario['job']
  if (!job.metadata || typeof job.metadata !== 'object') {
    job.metadata = {}
  }

  let brief: WorkPoolJobDetalleBrief | null = null
  if (raw.brief && typeof raw.brief === 'object') {
    const b = raw.brief as Record<string, unknown>
    const archivos = Array.isArray(b.archivos)
      ? (b.archivos as WorkPoolJobDetalleBrief['archivos'])
      : await loadBriefArchivos(Number(b.id))
    brief = mapBriefDetalleRow(b, archivos)
  } else {
    brief = await resolveBriefForWorkPoolJob(job)
  }

  return {
    success: true,
    data: {
      job,
      orden: (raw.orden as WorkPoolJobDetalleOperario['orden']) ?? null,
      brief,
      adjuntos: Array.isArray(raw.adjuntos)
        ? (raw.adjuntos as WorkPoolJobDetalleOperario['adjuntos'])
        : [],
      pedido_archivos: Array.isArray(raw.pedido_archivos)
        ? (raw.pedido_archivos as WorkPoolJobDetalleOperario['pedido_archivos'])
        : [],
      entrega_drive_url: (raw.entrega_drive_url as string) || null
    }
  }
}

export async function aprobarWorkPoolJob(
  idJob: number,
  idUsuarioAprobador: number,
  montoFinal?: number
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { error } = await supabase.rpc('work_pool_aprobar_job', {
    p_id_job: idJob,
    p_id_usuario_aprobador: idUsuarioAprobador,
    p_monto_final: montoFinal ?? null
  })
  return error ? { success: false, error: error.message } : { success: true }
}

export async function solicitarCambiosWorkPoolJob(
  idJob: number,
  idUsuario: number,
  motivo?: string
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { error } = await supabase.rpc('work_pool_solicitar_cambios_job', {
    p_id_job: idJob,
    p_id_usuario: idUsuario,
    p_motivo: motivo ?? null
  })
  return error ? { success: false, error: error.message } : { success: true }
}

export async function getSaldoOperario(
  idUsuario: number
): Promise<{ success: boolean; data?: WorkPoolSaldoOperario; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('work_pool_saldo_operario', {
    p_id_usuario: idUsuario
  })
  if (error) return { success: false, error: error.message }
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return { success: true, data: { acreditado: 0, pagado: 0, saldo_pendiente: 0 } }
  return {
    success: true,
    data: {
      acreditado: Number((row as WorkPoolSaldoOperario).acreditado ?? 0),
      pagado: Number((row as WorkPoolSaldoOperario).pagado ?? 0),
      saldo_pendiente: Number((row as WorkPoolSaldoOperario).saldo_pendiente ?? 0)
    }
  }
}

export async function getResumenPlot(): Promise<{
  success: boolean
  data?: WorkPoolResumenSector[]
  error?: string
}> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('work_pool_resumen_plot')
  if (error) return { success: false, error: error.message }
  return {
    success: true,
    data: (data ?? []) as WorkPoolResumenSector[]
  }
}

export async function registrarPagoOperario(input: {
  id_usuario: number
  monto: number
  notas?: string
  registrado_por?: number
}): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { error } = await supabase.rpc('work_pool_registrar_pago', {
    p_id_usuario: input.id_usuario,
    p_monto: input.monto,
    p_notas: input.notas ?? null,
    p_registrado_por: input.registrado_por ?? null
  })
  return error ? { success: false, error: error.message } : { success: true }
}

export function isWorkPoolModuleAvailable(): boolean {
  return Boolean(supabase)
}

export async function fetchOrdenesTableroHistorial(
  sector: WorkPoolSector,
  limit = 350
): Promise<{
  success: boolean
  data?: import('./workPoolOperarioRecommendations').OrdenDisenoHistorial[]
  error?: string
}> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const { data, error } = await supabase
    .from('ordenes_trabajo')
    .select('numero_op, cliente, descripcion, operario_asignado, fecha_creacion, fecha_entrega, etiquetas, sector, estado')
    .or('eliminada.eq.false,eliminada.is.null')
    .or(supabaseHistorialSectorOrFilter(sector))
    .order('fecha_creacion', { ascending: false })
    .limit(limit)

  if (error) return { success: false, error: error.message }
  return {
    success: true,
    data: (data ?? []).map((row) => ({
      numero_op: (row as { numero_op: string | null }).numero_op ?? null,
      cliente: (row as { cliente: string | null }).cliente ?? null,
      descripcion: (row as { descripcion: string | null }).descripcion ?? null,
      operario_asignado: (row as { operario_asignado: string | null }).operario_asignado ?? null,
      fecha_creacion: (row as { fecha_creacion: string | null }).fecha_creacion ?? null,
      fecha_entrega: (row as { fecha_entrega: string | null }).fecha_entrega ?? null,
      etiquetas: (row as { etiquetas: unknown }).etiquetas,
      estado: (row as { estado: string | null }).estado ?? null
    }))
  }
}

/** @deprecated Usar fetchOrdenesTableroHistorial('diseno') */
export async function fetchOrdenesDisenoHistorial(limit = 350) {
  return fetchOrdenesTableroHistorial('diseno', limit)
}

export async function recommendWorkPoolOperarios(input: {
  sector: WorkPoolSector
  candidatos: import('../../types/api').UsuarioRecord[]
  descripcion?: string
  codigoTarifa?: string | null
}): Promise<{
  success: boolean
  data?: import('./workPoolOperarioRecommendations').WorkPoolOperarioRecommendation[]
  error?: string
}> {
  const { buildWorkPoolOperarioRecommendations } = await import('./workPoolOperarioRecommendations')

  const [jobsRes, ordenesRes] = await Promise.all([
    listWorkPoolJobs({ sector: input.sector, limit: 450 }),
    fetchOrdenesTableroHistorial(input.sector)
  ])

  if (!jobsRes.success) return { success: false, error: jobsRes.error }

  const recommendations = buildWorkPoolOperarioRecommendations({
    candidatos: input.candidatos,
    jobs: jobsRes.data ?? [],
    ordenesDiseno: ordenesRes.data ?? [],
    descripcion: input.descripcion,
    codigoTarifa: input.codigoTarifa,
    sector: input.sector
  })

  return { success: true, data: recommendations }
}

export async function listWorkPoolProfiles(): Promise<{
  success: boolean
  data?: WorkPoolProfile[]
  error?: string
}> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase
    .from('work_pool_profiles')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) return { success: false, error: error.message }
  return { success: true, data: (data ?? []) as WorkPoolProfile[] }
}

async function fetchUsuarioNombres(
  ids: number[]
): Promise<Map<number, string>> {
  const map = new Map<number, string>()
  if (!supabase || ids.length === 0) return map

  const unique = [...new Set(ids)].filter((id) => Number.isFinite(id) && id > 0)
  if (unique.length === 0) return map

  const { data, error } = await supabase.rpc('obtener_usuarios_por_ids', {
    p_ids: unique
  })
  if (!error && Array.isArray(data)) {
    for (const row of data as Array<{ id: number; nombre?: string }>) {
      const id = Number(row.id)
      const raw = String(row.nombre ?? '').trim()
      if (id > 0 && raw) map.set(id, fallbackNombreSinEmail(raw))
    }
  }

  const missing = unique.filter((id) => !map.has(id))
  if (missing.length > 0) {
    const { data: rows } = await supabase
      .from('usuarios')
      .select('id, nombre')
      .in('id', missing)
    for (const row of rows ?? []) {
      const id = Number((row as { id: number }).id)
      const raw = String((row as { nombre?: string }).nombre ?? '').trim()
      if (id > 0 && raw) map.set(id, fallbackNombreSinEmail(raw))
    }
  }

  // Legajo RRHH (nombre + apellido) pisa login/email cuando existe
  const { data: legajos } = await supabase
    .from('legajos_empleados')
    .select('id_usuario, nombre, apellido')
    .in('id_usuario', unique)
  for (const row of legajos ?? []) {
    const id = Number((row as { id_usuario: number }).id_usuario)
    const full = nombreCompletoLegajo(row as { nombre?: string; apellido?: string })
    if (id > 0 && full) map.set(id, full)
  }

  // Solicitudes aprobadas: nombre completo del postulante
  const stillWeak = unique.filter((id) => {
    const n = map.get(id)
    return !n || n.startsWith('Operario #') || n.startsWith('Usuario #')
  })
  if (stillWeak.length > 0) {
    const { data: sols } = await supabase
      .from('work_pool_solicitudes')
      .select('id_usuario_creado, nombre_completo')
      .eq('estado', 'aprobada')
      .in('id_usuario_creado', stillWeak)
    for (const row of sols ?? []) {
      const id = Number((row as { id_usuario_creado: number }).id_usuario_creado)
      const nom = String((row as { nombre_completo?: string }).nombre_completo ?? '').trim()
      if (id > 0 && nom) map.set(id, nom)
    }
  }

  return map
}

function applyNombresToFreelancers(
  freelancerMap: Map<number, WorkPoolFreelancerResumen>,
  nombres: Map<number, string>
) {
  for (const [id, f] of freelancerMap) {
    const resolved = nombres.get(id)?.trim()
    if (!resolved) continue
    if (
      !f.nombre ||
      f.nombre === `Operario #${id}` ||
      f.nombre === `Usuario #${id}` ||
      esNombreTipoEmail(f.nombre)
    ) {
      f.nombre = resolved
    }
  }
}

async function applyFotosToFreelancers(
  freelancerMap: Map<number, WorkPoolFreelancerResumen>
): Promise<void> {
  if (!supabase || freelancerMap.size === 0) return
  const ids = [...freelancerMap.keys()]
  const { data: legajos } = await supabase
    .from('legajos_empleados')
    .select('id_usuario, foto_url')
    .in('id_usuario', ids)
  for (const row of legajos ?? []) {
    const id = Number((row as { id_usuario: number }).id_usuario)
    const foto = String((row as { foto_url?: string | null }).foto_url ?? '').trim()
    const f = freelancerMap.get(id)
    if (f && foto) f.foto_url = foto
  }
}

/**
 * Saca del listado operativo a usuarios dados de baja.
 * 1) Log RRHH (usuarios_bajas_log) — legible aunque RLS oculte `usuarios.activo`.
 * 2) RPC SECURITY DEFINER si existe.
 * 3) SELECT directo como último recurso (solo activo === true).
 */
async function pruneInactiveFreelancers(
  freelancerMap: Map<number, WorkPoolFreelancerResumen>
): Promise<Set<number>> {
  const pruned = new Set<number>()
  if (!supabase || freelancerMap.size === 0) return pruned
  const ids = [...freelancerMap.keys()]

  // Siempre: si hay baja formal registrada, fuera de listas activas.
  const { data: bajas } = await supabase
    .from('usuarios_bajas_log')
    .select('id_usuario')
    .in('id_usuario', ids)
  const bajaIds = new Set<number>()
  for (const row of bajas ?? []) {
    const id = Number((row as { id_usuario: number }).id_usuario)
    if (id > 0) bajaIds.add(id)
  }

  const activeIds = new Set<number>()
  const { data: rpcData, error: rpcError } = await supabase.rpc('work_pool_filter_usuarios_activos', {
    p_ids: ids
  })
  if (!rpcError && Array.isArray(rpcData)) {
    for (const id of rpcData) {
      const n = Number(id)
      if (Number.isFinite(n) && n > 0 && !bajaIds.has(n)) activeIds.add(n)
    }
  } else {
    if (rpcError) console.warn('[work-pool] filter_usuarios_activos:', rpcError.message)
    const { data } = await supabase.from('usuarios').select('id, activo').in('id', ids)
    for (const row of data ?? []) {
      const id = Number((row as { id: number }).id)
      if ((row as { activo?: boolean }).activo === true && !bajaIds.has(id)) {
        activeIds.add(id)
      }
    }
    // Si el SELECT no devolvió nada (RLS), conservar solo los que NO están en bajas.
    if ((data ?? []).length === 0) {
      for (const id of ids) {
        if (!bajaIds.has(id)) activeIds.add(id)
      }
    }
  }

  for (const id of ids) {
    if (activeIds.has(id) && !bajaIds.has(id)) continue
    freelancerMap.delete(id)
    pruned.add(id)
  }
  return pruned
}

/** Última baja formal por usuario, filtrada a roles del producto. */
async function loadDadosDeBajaForProduct(
  product?: WorkPoolProduct
): Promise<WorkPoolBajaRegistro[]> {
  if (!supabase) return []
  const roles = product ? operarioRolForProduct(product) : null
  let query = supabase
    .from('usuarios_bajas_log')
    .select(
      'id, id_usuario, nombre_snapshot, motivo, registrado_por, created_at, fecha_desvinculacion, tipo_desvinculacion, observaciones_finales, rol_snapshot'
    )
    .order('created_at', { ascending: false })
    .limit(80)

  if (roles && roles.length > 0) {
    query = query.in('rol_snapshot', roles)
  }

  const { data, error } = await query
  if (error || !data) return []

  // Una entrada por usuario (la más reciente)
  const seen = new Set<number>()
  const out: WorkPoolBajaRegistro[] = []
  for (const row of data) {
    const idUsuario = Number((row as { id_usuario: number }).id_usuario)
    if (!idUsuario || seen.has(idUsuario)) continue
    seen.add(idUsuario)
    out.push({
      id: Number((row as { id: number }).id),
      id_usuario: idUsuario,
      nombre: String((row as { nombre_snapshot?: string }).nombre_snapshot ?? `Usuario #${idUsuario}`),
      rol: (row as { rol_snapshot?: string | null }).rol_snapshot ?? null,
      motivo: String((row as { motivo?: string }).motivo ?? ''),
      tipo_desvinculacion: (row as { tipo_desvinculacion?: string | null }).tipo_desvinculacion ?? null,
      fecha_desvinculacion:
        (row as { fecha_desvinculacion?: string | null }).fecha_desvinculacion != null
          ? String((row as { fecha_desvinculacion: string }).fecha_desvinculacion)
          : null,
      observaciones: (row as { observaciones_finales?: string | null }).observaciones_finales ?? null,
      registrado_por:
        (row as { registrado_por?: number | null }).registrado_por != null
          ? Number((row as { registrado_por: number }).registrado_por)
          : null,
      created_at: String((row as { created_at: string }).created_at)
    })
  }
  return out
}

/** Promedio de encuesta de entrega (cliente) por OPs asignadas a cada freelancer. */
async function applyValoracionesClienteToFreelancers(
  freelancerMap: Map<number, WorkPoolFreelancerResumen>,
  jobs: WorkPoolJob[]
): Promise<void> {
  if (!supabase || freelancerMap.size === 0) return

  const opsPorUsuario = new Map<number, Set<string>>()
  for (const j of jobs) {
    if (!j.id_usuario_asignado || !j.numero_op?.trim()) continue
    const id = j.id_usuario_asignado
    if (!freelancerMap.has(id)) continue
    const set = opsPorUsuario.get(id) ?? new Set<string>()
    set.add(j.numero_op.trim())
    opsPorUsuario.set(id, set)
  }

  const allOps = [...new Set([...opsPorUsuario.values()].flatMap((s) => [...s]))]
  if (allOps.length === 0) return

  const ratingPorOp = new Map<string, number>()
  const chunkSize = 80
  for (let i = 0; i < allOps.length; i += chunkSize) {
    const chunk = allOps.slice(i, i + chunkSize)
    const { data, error } = await supabase
      .from('atencion_satisfaccion_entrega')
      .select('numero_op, rating')
      .in('numero_op', chunk)
    if (error) continue
    for (const row of data ?? []) {
      const op = String((row as { numero_op?: string | null }).numero_op ?? '').trim()
      const rating = Number((row as { rating?: number }).rating)
      if (!op || !Number.isFinite(rating)) continue
      ratingPorOp.set(op, Math.min(5, Math.max(1, rating)))
    }
  }

  for (const [id, ops] of opsPorUsuario) {
    const f = freelancerMap.get(id)
    if (!f) continue
    let sum = 0
    let count = 0
    for (const op of ops) {
      const r = ratingPorOp.get(op)
      if (r == null) continue
      sum += r
      count += 1
    }
    if (count === 0) continue
    f.valoracion_count = count
    f.valoracion_promedio = Math.round((sum / count) * 10) / 10
  }
}

function compareFreelancersByValoracion(a: WorkPoolFreelancerResumen, b: WorkPoolFreelancerResumen) {
  const ra = a.valoracion_promedio
  const rb = b.valoracion_promedio
  if (ra == null && rb == null) {
    return (
      b.trabajos_aprobados - a.trabajos_aprobados ||
      b.trabajos_activos - a.trabajos_activos ||
      a.nombre.localeCompare(b.nombre, 'es')
    )
  }
  if (ra == null) return 1
  if (rb == null) return -1
  return (
    rb - ra ||
    b.valoracion_count - a.valoracion_count ||
    b.trabajos_aprobados - a.trabajos_aprobados ||
    a.nombre.localeCompare(b.nombre, 'es')
  )
}

/** Clave de identidad visible: evita “ale” + “ale@plotphi…” como dos fichas. */
function freelancerIdentityKey(f: WorkPoolFreelancerResumen): string {
  const raw = f.nombre.trim().toLowerCase()
  const local = raw.includes('@') ? raw.split('@')[0]! : raw
  return local
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
}

function freelancerKeepScore(f: WorkPoolFreelancerResumen): number {
  return (
    (f.valoracion_promedio ?? 0) * 10 +
    f.valoracion_count * 2 +
    f.trabajos_aprobados * 5 +
    f.trabajos_activos * 3 +
    (f.perfil_aprobado ? 4 : 0) +
    (f.perfil_activo ? 2 : 0) +
    (f.foto_url ? 1 : 0) +
    f.id_usuario / 100000
  )
}

function mergeFreelancerDup(into: WorkPoolFreelancerResumen, from: WorkPoolFreelancerResumen) {
  into.sectores = [...new Set([...into.sectores, ...from.sectores])]
  into.skills = [...new Set([...into.skills, ...from.skills])]
  into.zona_cobertura = into.zona_cobertura || from.zona_cobertura
  into.perfil_aprobado = into.perfil_aprobado || from.perfil_aprobado
  into.perfil_activo = into.perfil_activo || from.perfil_activo
  into.trabajos_activos += from.trabajos_activos
  into.trabajos_aprobados += from.trabajos_aprobados
  into.pendientes_revision += from.pendientes_revision
  into.acreditado += from.acreditado
  into.pagado += from.pagado
  into.saldo_pendiente += from.saldo_pendiente
  if (!into.foto_url && from.foto_url) into.foto_url = from.foto_url
  if (!into.notas_admin && from.notas_admin) into.notas_admin = from.notas_admin
  if (
    from.ultimo_trabajo_at &&
    (!into.ultimo_trabajo_at || from.ultimo_trabajo_at > into.ultimo_trabajo_at)
  ) {
    into.ultimo_trabajo_at = from.ultimo_trabajo_at
  }
  if (from.valoracion_count > 0) {
    const sum =
      (into.valoracion_promedio ?? 0) * into.valoracion_count +
      (from.valoracion_promedio ?? 0) * from.valoracion_count
    const count = into.valoracion_count + from.valoracion_count
    into.valoracion_count = count
    into.valoracion_promedio = count > 0 ? Math.round((sum / count) * 10) / 10 : null
  }
}

/** Una ficha por persona (mismo nombre visible / login local). */
function dedupeFreelancersByIdentity(list: WorkPoolFreelancerResumen[]): WorkPoolFreelancerResumen[] {
  const byKey = new Map<string, WorkPoolFreelancerResumen>()
  for (const f of list) {
    const key = freelancerIdentityKey(f) || `id-${f.id_usuario}`
    const prev = byKey.get(key)
    if (!prev) {
      byKey.set(key, { ...f, sectores: [...f.sectores], skills: [...f.skills] })
      continue
    }
    const keepPrev = freelancerKeepScore(prev) >= freelancerKeepScore(f)
    if (keepPrev) mergeFreelancerDup(prev, f)
    else {
      const next = { ...f, sectores: [...f.sectores], skills: [...f.skills] }
      mergeFreelancerDup(next, prev)
      byKey.set(key, next)
    }
  }
  return [...byKey.values()]
}

function isCurrentMonth(iso: string | null): boolean {
  if (!iso) return false
  const d = new Date(iso)
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
}

function jobToAvance(job: WorkPoolJob): WorkPoolJobAvance {
  const estado = job.estado
  if (estado === 'asignado') {
    return { job, paso: 1, etiqueta_paso: 'Asignado', en_cambios: false }
  }
  if (estado === 'en_curso') {
    return { job, paso: 2, etiqueta_paso: 'En curso', en_cambios: false }
  }
  if (estado === 'cambios') {
    return { job, paso: 2, etiqueta_paso: 'Cambios', en_cambios: true }
  }
  if (estado === 'entregado' || estado === 'en_revision') {
    return {
      job,
      paso: 3,
      etiqueta_paso: estado === 'en_revision' ? 'En revisión' : 'Entregado',
      en_cambios: false
    }
  }
  if (estado === 'aprobado') {
    return { job, paso: 4, etiqueta_paso: 'Aprobado', en_cambios: false }
  }
  return {
    job,
    paso: 0,
    etiqueta_paso: WORK_POOL_ESTADO_LABELS[estado] ?? estado,
    en_cambios: false
  }
}

function buildAvancesPorOperario(
  jobs: WorkPoolJob[],
  nombres: Map<number, string>
): WorkPoolOperarioAvance[] {
  const activos = new Set(['asignado', 'en_curso', 'cambios', 'entregado', 'en_revision'])
  const byUser = new Map<number, WorkPoolJobAvance[]>()

  for (const job of jobs) {
    if (!job.id_usuario_asignado || !activos.has(job.estado)) continue
    const id = job.id_usuario_asignado
    const list = byUser.get(id) ?? []
    list.push(jobToAvance(job))
    byUser.set(id, list)
  }

  const rows: WorkPoolOperarioAvance[] = []
  for (const [id_usuario, jobAvances] of byUser) {
    jobAvances.sort((a, b) => String(b.job.updated_at).localeCompare(String(a.job.updated_at)))
    rows.push({
      id_usuario,
      nombre: nombres.get(id_usuario) ?? `Operario #${id_usuario}`,
      trabajos_en_curso: jobAvances.filter((j) =>
        ['asignado', 'en_curso', 'cambios'].includes(j.job.estado)
      ).length,
      en_revision: jobAvances.filter((j) =>
        ['entregado', 'en_revision'].includes(j.job.estado)
      ).length,
      jobs: jobAvances
    })
  }

  rows.sort(
    (a, b) =>
      b.trabajos_en_curso + b.en_revision - (a.trabajos_en_curso + a.en_revision) ||
      a.nombre.localeCompare(b.nombre, 'es')
  )
  return rows
}

function rubroToSector(rubro: string | null | undefined): WorkPoolSector | null {
  if (rubro === 'diseno') return 'diseno'
  if (rubro === 'instalaciones') return 'instalaciones'
  if (rubro === 'metalurgica') return 'metalurgica'
  return null
}

async function mergeOperariosExternosAfines(
  product: WorkPoolProduct,
  productSectors: WorkPoolSector[],
  ensureFreelancer: (id: number) => WorkPoolFreelancerResumen,
  nombres: Map<number, string>
): Promise<void> {
  if (!supabase) return

  const rol = operarioExternoRolForProduct(product)
  const { data: usuarios } = await supabase
    .from('usuarios')
    .select('id, nombre, activo')
    .eq('rol', rol)
    .eq('activo', true)

  const ids = (usuarios ?? []).map((u) => Number((u as { id: number }).id))
  if (ids.length === 0) return

  const rubroPorUsuario = new Map<number, WorkPoolSector>()
  const { data: solicitudes } = await supabase
    .from('work_pool_solicitudes')
    .select('id_usuario_creado, rubro, tipo')
    .eq('estado', 'aprobada')
    .in('id_usuario_creado', ids)

  for (const row of solicitudes ?? []) {
    const id = Number((row as { id_usuario_creado: number }).id_usuario_creado)
    const rubro = (row as { rubro?: string | null; tipo?: string }).rubro
    const tipo = (row as { tipo?: string }).tipo
    const sector =
      rubroToSector(rubro) ??
      (tipo === 'diseno' ? 'diseno' : tipo === 'bolsa' ? 'instalaciones' : null)
    if (sector) rubroPorUsuario.set(id, sector)
  }

  for (const u of usuarios ?? []) {
    const id = Number((u as { id: number }).id)
    const f = ensureFreelancer(id)
    const rawNombre = String((u as { nombre?: string }).nombre ?? '').trim()
    const resolved =
      (rawNombre ? fallbackNombreSinEmail(rawNombre) : null) ||
      nombres.get(id) ||
      f.nombre
    if (resolved && resolved !== `Operario #${id}`) f.nombre = resolved
    f.perfil_aprobado = true
    f.perfil_activo = true

    const sectorSolicitud = rubroPorUsuario.get(id)
    if (sectorSolicitud && productSectors.includes(sectorSolicitud) && !f.sectores.includes(sectorSolicitud)) {
      f.sectores.push(sectorSolicitud)
    }
    // operario-diseno sin perfil/solicitud aún: mostrar en Afines Bolsa de diseño
    if (product === 'plot-design' && f.sectores.length === 0 && productSectors.includes('diseno')) {
      f.sectores.push('diseno')
    }
  }
}

export async function loadWorkPoolAdminDashboard(product?: WorkPoolProduct): Promise<{
  success: boolean
  data?: WorkPoolAdminDashboard
  error?: string
}> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  const productSectors = product ? sectorsForProduct(product) : null

  const [jobsRes, profilesRes, resumenRes] = await Promise.all([
    listWorkPoolJobs({}),
    listWorkPoolProfiles(),
    getResumenPlot()
  ])

  if (!jobsRes.success) return { success: false, error: jobsRes.error }
  let jobs = jobsRes.data ?? []
  let profiles = profilesRes.data ?? []
  let resumen = resumenRes.data ?? []

  if (productSectors) {
    jobs = jobs.filter((j) => productSectors.includes(j.sector))
    profiles = profiles.filter((p) => productSectors.includes(p.sector))
    resumen = resumen.filter((r) => productSectors.includes(r.sector as WorkPoolSector))
  }

  const userIds = new Set<number>()
  for (const j of jobs) {
    if (j.id_usuario_asignado) userIds.add(j.id_usuario_asignado)
  }
  for (const p of profiles) userIds.add(p.id_usuario)

  const nombres = await fetchUsuarioNombres([...userIds])

  const freelancerMap = new Map<number, WorkPoolFreelancerResumen>()

  const ensureFreelancer = (idUsuario: number): WorkPoolFreelancerResumen => {
    let f = freelancerMap.get(idUsuario)
    if (!f) {
      f = {
        id_usuario: idUsuario,
        nombre: nombres.get(idUsuario) ?? `Operario #${idUsuario}`,
        foto_url: null,
        sectores: [],
        skills: [],
        zona_cobertura: null,
        perfil_aprobado: false,
        perfil_activo: false,
        trabajos_activos: 0,
        trabajos_aprobados: 0,
        pendientes_revision: 0,
        acreditado: 0,
        pagado: 0,
        saldo_pendiente: 0,
        ultimo_trabajo_at: null,
        valoracion_promedio: null,
        valoracion_count: 0,
        notas_admin: null
      }
      freelancerMap.set(idUsuario, f)
    }
    return f
  }

  for (const p of profiles) {
    const f = ensureFreelancer(p.id_usuario)
    if (!f.sectores.includes(p.sector)) f.sectores.push(p.sector)
    f.skills = [...new Set([...f.skills, ...p.skills])]
    f.zona_cobertura = p.zona_cobertura ?? f.zona_cobertura
    f.perfil_aprobado = f.perfil_aprobado || p.aprobado
    f.perfil_activo = f.perfil_activo || p.activo
    if (p.notas_admin && !f.notas_admin) f.notas_admin = p.notas_admin
  }

  if (product && productSectors) {
    await mergeOperariosExternosAfines(product, productSectors, ensureFreelancer, nombres)
  }

  const activosEstados = new Set(['asignado', 'en_curso', 'cambios'])
  let pendientesRevision = 0
  let disponiblesBolsa = 0
  let aprobadosMes = 0

  for (const j of jobs) {
    if (j.estado === 'disponible') disponiblesBolsa += 1
    if (j.estado === 'entregado' || j.estado === 'en_revision') pendientesRevision += 1
    if (j.estado === 'aprobado' && isCurrentMonth(j.aprobado_at)) aprobadosMes += 1

    if (!j.id_usuario_asignado) continue
    const f = ensureFreelancer(j.id_usuario_asignado)
    if (!f.sectores.includes(j.sector)) f.sectores.push(j.sector)
    if (activosEstados.has(j.estado)) f.trabajos_activos += 1
    if (j.estado === 'aprobado') f.trabajos_aprobados += 1
    if (j.estado === 'entregado' || j.estado === 'en_revision') f.pendientes_revision += 1

    const refDate = j.aprobado_at ?? j.entregado_at ?? j.tomado_at ?? j.created_at
    if (refDate && (!f.ultimo_trabajo_at || refDate > f.ultimo_trabajo_at)) {
      f.ultimo_trabajo_at = refDate
    }
  }

  // Nombres reales: RPC + legajo + solicitud (después de armar todo el mapa)
  const nombresFinal = await fetchUsuarioNombres([...freelancerMap.keys()])
  applyNombresToFreelancers(freelancerMap, nombresFinal)
  await applyFotosToFreelancers(freelancerMap)
  const inactiveIds = await pruneInactiveFreelancers(freelancerMap)
  await applyValoracionesClienteToFreelancers(freelancerMap, jobs)

  const saldoResults = await Promise.all(
    [...freelancerMap.keys()].map(async (id) => {
      const res = await getSaldoOperario(id)
      return { id, saldo: res.data }
    })
  )
  for (const { id, saldo } of saldoResults) {
    const f = freelancerMap.get(id)
    if (!f || !saldo) continue
    f.acreditado = saldo.acreditado
    f.pagado = saldo.pagado
    f.saldo_pendiente = saldo.saldo_pendiente
  }

  const freelancers = dedupeFreelancersByIdentity(
    [...freelancerMap.values()].filter((f) =>
      f.sectores.some((s) => !productSectors || productSectors.includes(s))
    )
  ).sort(compareFreelancersByValoracion)

  const nombrePorId = new Map<number, string>()
  for (const f of freelancers) nombrePorId.set(f.id_usuario, f.nombre)
  for (const [id, nom] of nombresFinal) {
    if (inactiveIds.has(id)) continue
    if (!nombrePorId.has(id) || nombrePorId.get(id)?.startsWith('Operario #')) {
      nombrePorId.set(id, nom)
    }
  }
  // Assignees de jobs que no estén en freelancers (p. ej. staff) — solo activos
  const assigneeIds = [
    ...new Set(
      jobs
        .map((j) => j.id_usuario_asignado)
        .filter(
          (id): id is number =>
            id != null && id > 0 && !nombrePorId.has(id) && !inactiveIds.has(id)
        )
    )
  ]
  if (assigneeIds.length > 0) {
    const extra = await fetchUsuarioNombres(assigneeIds)
    for (const [id, nom] of extra) {
      if (inactiveIds.has(id)) continue
      nombrePorId.set(id, nom)
    }
  }

  const dadosDeBaja = await loadDadosDeBajaForProduct(product)
  for (const b of dadosDeBaja) {
    if (!freelancerMap.has(b.id_usuario)) continue
    freelancerMap.delete(b.id_usuario)
    inactiveIds.add(b.id_usuario)
  }
  const freelancersSinBaja = freelancers.filter((f) => !inactiveIds.has(f.id_usuario))

  // KPIs operativos desde jobs (misma fuente que la UI); deuda financiera desde ledger/resumen.
  const jobsAbiertos = jobs.filter((j) => j.estado !== 'aprobado' && j.estado !== 'cancelado')
  const deudaTotal = resumen.reduce((s, r) => s + Number(r.deuda_operarios ?? 0), 0)
  const trabajosAbiertos = jobsAbiertos.length
  const operariosActivos = freelancersSinBaja.filter(
    (f) => f.trabajos_activos > 0 || (f.perfil_activo && f.perfil_aprobado)
  ).length

  let trabajosEntrantes = 0
  const sectorEntrantes = productSectors?.[0] ?? ('diseno' as WorkPoolSector)
  const tabEntrantes = await listOrdenesTableroPorSector(sectorEntrantes, 40)
  if (tabEntrantes.success) trabajosEntrantes += tabEntrantes.data?.length ?? 0
  if (product === 'plot-design' && supabase) {
    const [{ data: briefs }, { data: pedidos }] = await Promise.all([
      supabase.rpc('listar_briefs_pendientes'),
      supabase
        .from('pedidos_clientes')
        .select('id, id_op_asociada, numero_op, estado')
        .in('estado', ['pendiente', 'en_revision', 'aprobado'])
        .limit(80)
    ])
    if (Array.isArray(briefs)) trabajosEntrantes += briefs.length
    if (Array.isArray(pedidos)) {
      trabajosEntrantes += pedidos.filter(
        (p) =>
          !(p as { id_op_asociada?: number | null }).id_op_asociada &&
          !(p as { numero_op?: string | null }).numero_op &&
          !['convertido_completo', 'cancelado', 'rechazado'].includes(
            String((p as { estado?: string }).estado ?? '')
          )
      ).length
    }
  }

  // Resumen por sector: unir métricas de jobs con deuda del ledger (sin duplicar sectores).
  const sectorKeys = new Set<string>([
    ...resumen.map((r) => String(r.sector)),
    ...jobs.map((j) => j.sector),
    ...(productSectors ?? [])
  ])
  const resumenUnificado = [...sectorKeys]
    .filter((s) => !productSectors || productSectors.includes(s as WorkPoolSector))
    .map((sector) => {
      const fromLedger = resumen.find((r) => String(r.sector) === sector)
      const sectorJobs = jobs.filter((j) => j.sector === sector)
      return {
        sector,
        trabajos_abiertos: sectorJobs.filter((j) => j.estado !== 'aprobado' && j.estado !== 'cancelado')
          .length,
        trabajos_aprobados: sectorJobs.filter((j) => j.estado === 'aprobado').length,
        deuda_operarios: Number(fromLedger?.deuda_operarios ?? 0)
      }
    })
    .sort((a, b) => a.sector.localeCompare(b.sector))

  const jobsActivosSolo = jobs.filter(
    (j) => !j.id_usuario_asignado || !inactiveIds.has(j.id_usuario_asignado)
  )

  return {
    success: true,
    data: {
      kpis: {
        deuda_total: deudaTotal,
        trabajos_abiertos: trabajosAbiertos,
        pendientes_revision: pendientesRevision,
        operarios_activos: operariosActivos,
        disponibles_bolsa: disponiblesBolsa,
        aprobados_mes: aprobadosMes,
        acreditado_total: freelancersSinBaja.reduce((s, f) => s + f.acreditado, 0),
        pagado_total: freelancersSinBaja.reduce((s, f) => s + f.pagado, 0),
        trabajos_entrantes: trabajosEntrantes
      },
      resumen_sectores: resumenUnificado,
      freelancers: freelancersSinBaja,
      dados_de_baja: dadosDeBaja,
      pendientes_revision: jobsActivosSolo.filter(
        (j) => j.estado === 'entregado' || j.estado === 'en_revision'
      ),
      publicados_bolsa: jobs
        .filter((j) => j.estado === 'disponible')
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))),
      jobs_recientes: jobs.slice(0, 40),
      avances_por_operario: buildAvancesPorOperario(jobsActivosSolo, nombrePorId)
    }
  }
}

function mapSolicitud(row: Record<string, unknown>): WorkPoolSolicitud {
  return {
    id: Number(row.id),
    tipo: row.tipo as WorkPoolSolicitud['tipo'],
    rubro: (row.rubro as WorkPoolSolicitud['rubro']) ?? null,
    nivel: (row.nivel as WorkPoolSolicitud['nivel']) ?? null,
    nombre_completo: String(row.nombre_completo ?? ''),
    email: String(row.email ?? ''),
    telefono: (row.telefono as string) ?? null,
    documento: (row.documento as string) ?? null,
    titulo_texto: (row.titulo_texto as string) ?? null,
    experiencia: (row.experiencia as string) ?? null,
    referencias: (row.referencias as string) ?? null,
    portfolio_url: (row.portfolio_url as string) ?? null,
    portfolio_archivo_url: (row.portfolio_archivo_url as string) ?? null,
    portfolio_archivo_nombre: (row.portfolio_archivo_nombre as string) ?? null,
    cv_url: (row.cv_url as string) ?? null,
    cv_nombre: (row.cv_nombre as string) ?? null,
    titulo_url: (row.titulo_url as string) ?? null,
    titulo_nombre: (row.titulo_nombre as string) ?? null,
    titulo_universitario_url: (row.titulo_universitario_url as string) ?? null,
    titulo_universitario_nombre: (row.titulo_universitario_nombre as string) ?? null,
    libreta_url: (row.libreta_url as string) ?? null,
    libreta_nombre: (row.libreta_nombre as string) ?? null,
    mensaje: (row.mensaje as string) ?? null,
    skills: Array.isArray(row.skills) ? (row.skills as string[]) : [],
    zona_cobertura: (row.zona_cobertura as string) ?? null,
    estado: row.estado as WorkPoolSolicitud['estado'],
    id_usuario_creado: row.id_usuario_creado != null ? Number(row.id_usuario_creado) : null,
    revisado_por: row.revisado_por != null ? Number(row.revisado_por) : null,
    notas_admin: (row.notas_admin as string) ?? null,
    origen: row.origen === 'rrhh' ? 'rrhh' : 'formulario',
    id_rrhh_postulacion: row.id_rrhh_postulacion != null ? Number(row.id_rrhh_postulacion) : null,
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? '')
  }
}

export async function enviarSolicitudOperarioExterno(input: {
  rubro: WorkPoolSolicitudRubro
  nivel: WorkPoolSolicitudNivel
  nombre_completo: string
  email: string
  experiencia: string
  telefono?: string
  documento?: string
  titulo_texto?: string
  referencias?: string
  portfolio_url?: string
  mensaje?: string
  skills?: string[]
  zona_cobertura?: string
  cv_url: string
  cv_nombre: string
  titulo_url?: string
  titulo_nombre?: string
  titulo_universitario_url?: string
  titulo_universitario_nombre?: string
  libreta_url?: string
  libreta_nombre?: string
  portfolio_archivo_url?: string
  portfolio_archivo_nombre?: string
}): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { error } = await supabase.rpc('work_pool_enviar_solicitud', {
    p_rubro: input.rubro,
    p_nivel: input.nivel,
    p_nombre_completo: input.nombre_completo,
    p_email: input.email,
    p_experiencia: input.experiencia,
    p_telefono: input.telefono ?? null,
    p_documento: input.documento ?? null,
    p_titulo_texto: input.titulo_texto ?? null,
    p_referencias: input.referencias ?? null,
    p_portfolio_url: input.portfolio_url ?? null,
    p_mensaje: input.mensaje ?? null,
    p_skills: input.skills ?? [],
    p_zona_cobertura: input.zona_cobertura ?? null,
    p_cv_url: input.cv_url,
    p_cv_nombre: input.cv_nombre,
    p_titulo_url: input.titulo_url ?? null,
    p_titulo_nombre: input.titulo_nombre ?? null,
    p_titulo_universitario_url: input.titulo_universitario_url ?? null,
    p_titulo_universitario_nombre: input.titulo_universitario_nombre ?? null,
    p_libreta_url: input.libreta_url ?? null,
    p_libreta_nombre: input.libreta_nombre ?? null,
    p_portfolio_archivo_url: input.portfolio_archivo_url ?? null,
    p_portfolio_archivo_nombre: input.portfolio_archivo_nombre ?? null
  })
  return error ? { success: false, error: error.message } : { success: true }
}

export async function listarSolicitudesOperario(
  estado?: WorkPoolSolicitud['estado'],
  product?: WorkPoolProduct
): Promise<{ success: boolean; data?: WorkPoolSolicitud[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  let q = supabase.from('work_pool_solicitudes').select('*').order('created_at', { ascending: false })
  if (estado) q = q.eq('estado', estado)
  const { data, error } = await q
  if (error) return { success: false, error: error.message }
  let rows = (data ?? []).map((r) => mapSolicitud(r as Record<string, unknown>))
  if (product === 'plot-design') {
    rows = rows.filter((s) => s.rubro === 'diseno' || s.tipo === 'diseno')
  } else if (product === 'bolsa-plot') {
    rows = rows.filter((s) => s.rubro !== 'diseno' && s.tipo !== 'diseno')
  }
  return { success: true, data: rows }
}

/** Espeja una postulación RRHH de diseño a la bolsa Bolsa de diseño (Afines). */
export async function importarPostulacionRrhhAWorkPool(
  idRrhh: number,
  notify = true
): Promise<{ success: boolean; data?: { id_solicitud: number }; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('work_pool_mirror_rrhh_postulacion', {
    p_id_rrhh: idRrhh,
    p_notify: notify
  })
  if (error) return { success: false, error: error.message }
  const id = typeof data === 'number' ? data : Number(data)
  if (!Number.isFinite(id) || id <= 0) return { success: false, error: 'No se creó la solicitud' }
  return { success: true, data: { id_solicitud: id } }
}

export async function aprobarSolicitudOperario(input: {
  id_solicitud: number
  id_admin: number
  usuario_login: string
  password: string
  notas_admin?: string
}): Promise<{ success: boolean; data?: { id_usuario: number; nombre: string; rol: string }; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('work_pool_aprobar_solicitud', {
    p_id_solicitud: input.id_solicitud,
    p_id_admin: input.id_admin,
    p_usuario_login: input.usuario_login,
    p_password: input.password,
    p_notas_admin: input.notas_admin ?? null
  })
  if (error) return { success: false, error: error.message }
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return { success: false, error: 'No se creó el usuario' }
  return {
    success: true,
    data: {
      id_usuario: Number((row as { id_usuario: number }).id_usuario),
      nombre: String((row as { nombre: string }).nombre),
      rol: String((row as { rol: string }).rol)
    }
  }
}

/** Si el login ya existe (mismo email o misma identidad local), agrega 2, 3… */
export async function sugerirLoginPlotPhiDisponible(
  loginBase: string
): Promise<{ success: boolean; data?: string; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const base = loginBase.trim().toLowerCase()
  if (!base) return { success: false, error: 'Login vacío' }

  const at = base.lastIndexOf('@')
  const local = at > 0 ? base.slice(0, at) : base
  const domain = at > 0 ? base.slice(at) : '@rubiamotors.com'

  const { data: existentes, error: listErr } = await supabase
    .from('usuarios')
    .select('nombre, activo')
    .or(`rol.eq.operario-diseno,rol.eq.operario-bolsa,rol.eq.operario,nombre.ilike.%@rubiamotors.com`)
    .limit(500)

  if (listErr) return { success: false, error: listErr.message }

  const tomadas = new Set<string>()
  for (const row of existentes ?? []) {
    if ((row as { activo?: boolean }).activo === false) continue
    const nom = String((row as { nombre?: string }).nombre ?? '').trim().toLowerCase()
    if (!nom) continue
    tomadas.add(nom)
    const idn = loginPlotPhiIdentidad(nom)
    if (idn) tomadas.add(idn)
  }

  for (let i = 0; i < 40; i++) {
    const candidateLocal = i === 0 ? local : `${local}${i + 1}`
    const candidate = `${candidateLocal}${domain}`
    const idn = loginPlotPhiIdentidad(candidate)
    if (tomadas.has(candidate) || tomadas.has(idn)) continue
    // Doble check exacto por si el filtro de roles dejó afuera un staff con mismo login
    const { data, error } = await supabase
      .from('usuarios')
      .select('id')
      .ilike('nombre', candidate)
      .eq('activo', true)
      .limit(1)
    if (error) return { success: false, error: error.message }
    if (data && data.length > 0) continue
    return { success: true, data: candidate }
  }

  return { success: true, data: `${local}${Date.now().toString().slice(-4)}${domain}` }
}

/** Genera una contraseña que no coincida con la de otro operario externo. */
export async function sugerirPasswordPlotPhiDisponible(
  exceptIdUsuario?: number
): Promise<{ success: boolean; data?: string; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }

  for (let i = 0; i < 12; i++) {
    const candidate = generarPasswordPlotPhi()
    const { data, error } = await supabase.rpc('work_pool_password_en_uso', {
      p_password: candidate,
      p_except_id: exceptIdUsuario ?? null
    })
    if (error) {
      // Si el RPC no está, devolvemos la generada (alta entropía).
      return { success: true, data: candidate }
    }
    if (!data) return { success: true, data: candidate }
  }

  return { success: true, data: generarPasswordPlotPhi() }
}

export async function obtenerLoginUsuarioWorkPool(
  idUsuario: number
): Promise<{ success: boolean; data?: string; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase
    .from('usuarios')
    .select('nombre')
    .eq('id', idUsuario)
    .maybeSingle()
  if (error) return { success: false, error: error.message }
  const nombre = String((data as { nombre?: string } | null)?.nombre ?? '').trim()
  return { success: true, data: nombre || undefined }
}

export async function regenerarCredencialesWorkPool(input: {
  id_usuario: number
  nuevo_login?: string
  nueva_password?: string
}): Promise<{ success: boolean; data?: { id_usuario: number; nombre: string }; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('work_pool_regenerar_credenciales', {
    p_id_usuario: input.id_usuario,
    p_nuevo_login: input.nuevo_login ?? null,
    p_nueva_password: input.nueva_password ?? null
  })
  if (error) return { success: false, error: error.message }
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return { success: false, error: 'No se actualizaron las credenciales' }
  return {
    success: true,
    data: {
      id_usuario: Number((row as { id_usuario: number }).id_usuario),
      nombre: String((row as { nombre: string }).nombre)
    }
  }
}

export async function rechazarSolicitudOperario(
  idSolicitud: number,
  idAdmin: number,
  notas?: string
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { error } = await supabase.rpc('work_pool_rechazar_solicitud', {
    p_id_solicitud: idSolicitud,
    p_id_admin: idAdmin,
    p_notas_admin: notas ?? null
  })
  return error ? { success: false, error: error.message } : { success: true }
}

function mapPedidoChat(row: Record<string, unknown>): WorkPoolPedidoChat {
  return {
    id_pedido: Number(row.id_pedido),
    numero_pedido: String(row.numero_pedido ?? ''),
    titulo_trabajo: String(row.titulo_trabajo ?? ''),
    id_job: Number(row.id_job),
    mensajes_no_leidos: Number(row.mensajes_no_leidos ?? 0),
    ultimo_mensaje_at: (row.ultimo_mensaje_at as string) ?? null
  }
}

async function listarPedidosChatOperarioFallback(
  idUsuario: number,
  product: WorkPoolProduct
): Promise<WorkPoolPedidoChat[]> {
  const jobsRes = await listWorkPoolJobsForOperario(idUsuario, product)
  const pedidoJobs = (jobsRes.data ?? []).filter(
    (j) =>
      j.id_pedido_cliente != null &&
      !['disponible', 'cancelado'].includes(j.estado)
  )

  const items: WorkPoolPedidoChat[] = []
  for (const job of pedidoJobs) {
    let noLeidos = 0
    let ultimo: string | null = null
    if (supabase && job.id_pedido_cliente) {
      const { data: msgs } = await supabase
        .from('mensajes_pedidos_clientes')
        .select('leido, es_del_cliente, fecha_creacion')
        .eq('id_pedido_cliente', job.id_pedido_cliente)
        .order('fecha_creacion', { ascending: false })
        .limit(50)
      if (msgs?.length) {
        ultimo = String((msgs[0] as { fecha_creacion: string }).fecha_creacion)
        noLeidos = msgs.filter(
          (m) =>
            (m as { es_del_cliente: boolean }).es_del_cliente &&
            !(m as { leido: boolean }).leido
        ).length
      }
    }
    items.push({
      id_pedido: job.id_pedido_cliente!,
      numero_pedido: job.numero_pedido || `Pedido #${job.id_pedido_cliente}`,
      titulo_trabajo: job.titulo,
      id_job: job.id,
      mensajes_no_leidos: noLeidos,
      ultimo_mensaje_at: ultimo
    })
  }
  items.sort((a, b) =>
    String(b.ultimo_mensaje_at ?? '').localeCompare(String(a.ultimo_mensaje_at ?? ''))
  )
  return items
}

export async function listarPedidosChatOperario(
  idUsuario: number,
  product: WorkPoolProduct = 'plot-design'
): Promise<{ success: boolean; data?: WorkPoolPedidoChat[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('listar_pedidos_chat_operario', {
    p_id_usuario: idUsuario
  })
  if (!error) {
    return {
      success: true,
      data: (data ?? []).map((r: Record<string, unknown>) => mapPedidoChat(r))
    }
  }
  try {
    const fallback = await listarPedidosChatOperarioFallback(idUsuario, product)
    return { success: true, data: fallback }
  } catch (e) {
    return {
      success: false,
      error: error.message || (e instanceof Error ? e.message : 'Error al listar pedidos')
    }
  }
}

async function operarioTienePedidoAsignado(
  idPedido: number,
  idUsuario: number,
  product: WorkPoolProduct
): Promise<boolean> {
  const jobs = await listWorkPoolJobsForOperario(idUsuario, product)
  return (jobs.data ?? []).some(
    (j) => j.id_pedido_cliente === idPedido && !['disponible', 'cancelado'].includes(j.estado)
  )
}

export async function obtenerMensajesPedidoOperario(
  idPedido: number,
  idUsuario: number,
  product: WorkPoolProduct = 'plot-design'
): Promise<{ success: boolean; data?: MensajePedidoClienteRecord[]; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('obtener_mensajes_pedido_operario', {
    p_id_pedido: idPedido,
    p_id_usuario: idUsuario
  })
  if (!error) {
    return { success: true, data: (data ?? []) as MensajePedidoClienteRecord[] }
  }

  const allowed = await operarioTienePedidoAsignado(idPedido, idUsuario, product)
  if (!allowed) return { success: false, error: 'No tenés un trabajo asignado para este pedido' }

  const { data: rows, error: qErr } = await supabase
    .from('mensajes_pedidos_clientes')
    .select('id, id_pedido_cliente, id_cliente, id_usuario, mensaje, es_del_cliente, leido, fecha_creacion')
    .eq('id_pedido_cliente', idPedido)
    .order('fecha_creacion', { ascending: true })

  if (qErr) return { success: false, error: qErr.message }

  const usuarioIds = [
    ...new Set(
      (rows ?? [])
        .map((r) => (r as { id_usuario: number | null }).id_usuario)
        .filter((id): id is number => id != null)
    )
  ]
  const nombres: Record<number, string> = {}
  if (usuarioIds.length) {
    const { data: users } = await supabase.from('usuarios').select('id, nombre').in('id', usuarioIds)
    for (const u of users ?? []) {
      nombres[Number((u as { id: number }).id)] = String((u as { nombre: string }).nombre)
    }
  }

  const mapped = (rows ?? []).map((r) => {
    const row = r as MensajePedidoClienteRecord & { id_usuario?: number | null }
    return {
      ...row,
      nombre_usuario: row.id_usuario ? nombres[row.id_usuario] ?? null : null
    }
  })
  return { success: true, data: mapped }
}

export async function crearMensajePedidoOperario(
  idPedido: number,
  idUsuario: number,
  mensaje: string,
  product: WorkPoolProduct = 'plot-design'
): Promise<{ success: boolean; data?: MensajePedidoClienteRecord; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('crear_mensaje_pedido_operario_externo', {
    p_id_pedido: idPedido,
    p_id_usuario: idUsuario,
    p_mensaje: mensaje
  })
  if (!error) {
    const row = Array.isArray(data) ? data[0] : data
    if (!row) return { success: false, error: 'No se creó el mensaje' }
    return { success: true, data: row as MensajePedidoClienteRecord }
  }

  const jobsRes = await listWorkPoolJobsForOperario(idUsuario, product)
  const job = (jobsRes.data ?? []).find(
    (j) => j.id_pedido_cliente === idPedido && !['disponible', 'cancelado'].includes(j.estado)
  )
  if (!job) return { success: false, error: 'No tenés un trabajo asignado para este pedido' }

  const { data: pedidoRow, error: pedErr } = await supabase
    .from('pedidos_clientes')
    .select('id_cliente')
    .eq('id', idPedido)
    .maybeSingle()
  if (pedErr || !pedidoRow) return { success: false, error: 'Pedido no encontrado' }

  const { data: inserted, error: insErr } = await supabase
    .from('mensajes_pedidos_clientes')
    .insert({
      id_pedido_cliente: idPedido,
      id_cliente: (pedidoRow as { id_cliente: number }).id_cliente,
      id_usuario: idUsuario,
      mensaje: mensaje.trim(),
      es_del_cliente: false,
      leido: false
    })
    .select('id, id_pedido_cliente, id_cliente, id_usuario, mensaje, es_del_cliente, leido, fecha_creacion')
    .single()

  if (insErr) return { success: false, error: insErr.message }
  const { data: userRow } = await supabase.from('usuarios').select('nombre').eq('id', idUsuario).maybeSingle()
  return {
    success: true,
    data: {
      ...(inserted as MensajePedidoClienteRecord),
      nombre_usuario: (userRow as { nombre?: string } | null)?.nombre ?? null
    }
  }
}

export async function marcarMensajesPedidoLeidosOperario(
  idPedido: number,
  idUsuario: number,
  product: WorkPoolProduct = 'plot-design'
): Promise<{ success: boolean; data?: number; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('marcar_mensajes_pedido_leidos_operario', {
    p_id_pedido: idPedido,
    p_id_usuario: idUsuario
  })
  if (!error) return { success: true, data: Number(data ?? 0) }

  const allowed = await operarioTienePedidoAsignado(idPedido, idUsuario, product)
  if (!allowed) return { success: false, error: 'No tenés un trabajo asignado para este pedido' }

  const { data: rows, error: updErr } = await supabase
    .from('mensajes_pedidos_clientes')
    .update({ leido: true })
    .eq('id_pedido_cliente', idPedido)
    .eq('es_del_cliente', true)
    .eq('leido', false)
    .select('id')

  if (updErr) return { success: false, error: updErr.message }
  return { success: true, data: rows?.length ?? 0 }
}

export async function contarMensajesOperarioNoLeidos(
  idUsuario: number,
  product: WorkPoolProduct = 'plot-design'
): Promise<{ success: boolean; data?: number; error?: string }> {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' }
  const { data, error } = await supabase.rpc('contar_mensajes_operario_no_leidos', {
    p_id_usuario: idUsuario
  })
  if (!error) return { success: true, data: Number(data ?? 0) }

  const chats = await listarPedidosChatOperarioFallback(idUsuario, product)
  const total = chats.reduce((n, c) => n + c.mensajes_no_leidos, 0)
  return { success: true, data: total }
}
