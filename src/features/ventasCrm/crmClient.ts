import { getStaffAuthToken } from '../../services/staffSession'
import { plotLabFetch } from '../../utils/plotLabApiOrigin'

/** Cliente de /api/ventas/crm: bandeja de RubiaAI, metas y ficha 360 (todo pasa por el servidor con sesión staff). */

export type TipoTareaVentas =
  | 'seguimiento_presupuesto'
  | 'convertir_aceptado'
  | 'retiro_pendiente'
  | 'cobranza'
  | 'entrega_en_riesgo'
  | 'reactivar_cliente'

export type TareaVentas = {
  id: number
  clave: string
  tipo: TipoTareaVentas
  prioridad: number
  id_vendedor: number | null
  vendedor_nombre: string | null
  id_cliente: number | null
  cliente_nombre: string | null
  telefono: string | null
  ref_tipo: 'presupuesto' | 'op' | 'venta' | 'cliente' | null
  ref_id: number | null
  ref_numero: string | null
  monto: number | null
  titulo: string
  motivo: string | null
  accion_sugerida: string | null
  mensaje_whatsapp: string | null
  estado: 'pendiente' | 'hecha' | 'descartada' | 'pospuesta' | 'resuelta_sola'
  posponer_hasta: string | null
  creada_at: string
  redactada_at: string | null
  metadata: Record<string, unknown>
}

export type BandejaRespuesta = {
  tareas: TareaVentas[]
  hechas_hoy: number
  ultima_actualizacion: string | null
  puede_ver_todas: boolean
}

export type GeneracionRespuesta = {
  ok: boolean
  omitido?: boolean
  mensaje?: string
  nuevas?: number
  resueltas_solas?: number
  redactadas?: number
  total_pendientes?: number
}

export type MetaVentas = { periodo: string; id_vendedor: number | null; monto_meta: number }

export type Ficha360 = {
  cliente: { id: number | null; nombre: string; empresa?: string | null; dni_cuit?: string | null; telefono?: string | null; email?: string | null; direccion?: string | null; alta?: string | null }
  resumen: {
    compras_365_dias: number
    cantidad_ventas: number
    ticket_promedio: number
    cantidad_op: number
    deuda: number
    primera_compra: string | null
    ultima_compra: string | null
    dias_sin_comprar: number | null
    compra_cada_dias: number | null
    proxima_compra_estimada: string | null
    conversion_presupuestos_pct: number | null
  }
  advertencias: string[]
  cuenta_corriente: { estado?: string; saldo_actual?: number; limite_credito?: number; score?: number; score_nivel?: string; ultimo_pago_at?: string } | null
  productos: Array<{ descripcion: string; veces: number; total: number; ultima: string }>
  ventas: Array<Record<string, unknown>>
  presupuestos: Array<Record<string, unknown>>
  ops: Array<Record<string, unknown>>
  tareas: Array<{ id: number; tipo: string; titulo: string; estado: string; prioridad: number }>
  actividades?: ActividadVentas[]
}

export type TipoActividad = 'whatsapp' | 'llamada' | 'nota' | 'visita' | 'email' | 'tarea' | 'presupuesto' | 'campana'
export type ActividadVentas = {
  id: number
  tipo: TipoActividad
  descripcion: string
  ref_tipo: string | null
  ref_id: number | null
  ref_numero: string | null
  usuario_nombre: string | null
  created_at: string
}
export type ResumenClienteIA = { resumen: string; ofrecer: string; cuidado: string }

export type CriteriosSegmento = {
  producto?: string
  dias_sin_comprar_min?: number | ''
  dias_sin_comprar_max?: number | ''
  compras_min?: number | ''
  monto_min_12m?: number | ''
  excluir_contactados_dias?: number | ''
}
export type MiembroSegmento = {
  id_cliente: number | null
  nombre: string
  telefono: string
  compras: number
  ultima_compra: string
  dias_sin_comprar: number
  total_12m: number
  productos: string[]
}
export type CampanaVentas = {
  id: number
  nombre: string
  objetivo: string | null
  creada_por_nombre: string | null
  created_at: string
  total: number
  enviados: number
  descartados: number
}
export type DestinatarioCampana = {
  id: number
  id_cliente: number | null
  cliente_nombre: string
  telefono: string | null
  contexto: string | null
  mensaje: string | null
  estado: 'pendiente' | 'enviado' | 'descartado'
  enviado_at: string | null
}

async function llamar<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStaffAuthToken()
  const resp = await plotLabFetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers || {}) }
  })
  const raw = await resp.text()
  let json: unknown = null
  try {
    json = raw ? JSON.parse(raw) : null
  } catch {
    /* respuesta no JSON */
  }
  if (!resp.ok) throw new Error((json as { error?: string } | null)?.error || raw.slice(0, 200) || `Error ${resp.status}`)
  // Un 200 sin JSON es que el servidor no atendió la ruta (por ejemplo, devolvió una página).
  if (json == null || typeof json !== 'object') throw new Error('El servidor del CRM no respondió. Probá de nuevo en un momento.')
  return json as T
}

export const crmClient = {
  bandeja: (todas = false) => llamar<BandejaRespuesta>(`/api/ventas/crm?recurso=bandeja${todas ? '&todas=1' : ''}`),
  generar: (forzar = false) =>
    llamar<GeneracionRespuesta>('/api/ventas/crm?recurso=bandeja', { method: 'POST', body: JSON.stringify({ accion: 'generar', forzar }) }),
  resolver: (id: number, estado: 'hecha' | 'descartada' | 'pospuesta' | 'pendiente', opts?: { dias?: number; nota?: string; whatsapp?: boolean }) =>
    llamar<{ ok: boolean; tarea: TareaVentas }>('/api/ventas/crm?recurso=bandeja', {
      method: 'POST',
      body: JSON.stringify({ accion: 'resolver', id, estado, ...opts })
    }),
  redactar: (id: number) =>
    llamar<{ ok: boolean; tarea: TareaVentas }>('/api/ventas/crm?recurso=bandeja', { method: 'POST', body: JSON.stringify({ accion: 'redactar', id }) }),
  metas: (periodo: string) => llamar<{ periodo: string; metas: MetaVentas[]; puede_editar: boolean }>(`/api/ventas/crm?recurso=metas&periodo=${periodo}`),
  guardarMeta: (periodo: string, id_vendedor: number | null, monto_meta: number) =>
    llamar<{ ok: boolean }>('/api/ventas/crm?recurso=metas', { method: 'PUT', body: JSON.stringify({ periodo, id_vendedor, monto_meta }) }),
  actividad: (a: { tipo: TipoActividad; descripcion: string; id_cliente?: number | null; cliente_nombre?: string | null; ref_tipo?: string | null; ref_id?: number | null; ref_numero?: string | null }) =>
    llamar<{ ok: boolean; actividad: ActividadVentas }>('/api/ventas/crm?recurso=actividad', { method: 'POST', body: JSON.stringify(a) }),
  resumenCliente: (q: { id_cliente?: number | null; nombre?: string | null }) =>
    llamar<ResumenClienteIA>('/api/ventas/crm?recurso=resumen', { method: 'POST', body: JSON.stringify(q) }),
  segmento: (c: CriteriosSegmento) =>
    llamar<{ miembros: MiembroSegmento[]; total: number; excluidos_recientes: number }>('/api/ventas/crm?recurso=segmento', {
      method: 'POST',
      body: JSON.stringify(c)
    }),
  campanas: () => llamar<{ campanas: CampanaVentas[] }>('/api/ventas/crm?recurso=campanas'),
  destinatarios: (id: number) => llamar<{ destinatarios: DestinatarioCampana[] }>(`/api/ventas/crm?recurso=campanas&id=${id}`),
  crearCampana: (c: { nombre: string; objetivo: string; criterios: CriteriosSegmento; telefonos?: string[] }) =>
    llamar<{ ok: boolean; id: number; destinatarios: number; redactados: number }>('/api/ventas/crm?recurso=campanas', {
      method: 'POST',
      body: JSON.stringify({ accion: 'crear', ...c })
    }),
  marcarDestinatario: (id: number, estado: DestinatarioCampana['estado'], mensaje?: string) =>
    llamar<{ ok: boolean; destinatario: DestinatarioCampana }>('/api/ventas/crm?recurso=campanas', {
      method: 'POST',
      body: JSON.stringify({ accion: 'marcar', id, estado, mensaje })
    }),
  ficha: (q: { id_cliente?: number | null; nombre?: string | null }) =>
    llamar<Ficha360>(
      `/api/ventas/crm?recurso=cliente&${q.id_cliente ? `id_cliente=${q.id_cliente}` : `nombre=${encodeURIComponent(q.nombre || '')}`}`
    )
}
