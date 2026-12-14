import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getAgentSupabase } from '../_lib/claude/supabase'
import { CATALOGO_CONFIG, GRUPOS_CONFIG, ITEM_POR_CLAVE, normalizarValor } from '../_lib/configuracion/catalogo'
import { invalidarConfiguraciones } from '../_lib/configuracion'
import { beginCorsRequest } from '../_lib/security'
import { requireStaffSession } from '../_lib/staffAuth'
import type { StaffJwtPayload } from '../_lib/staffJwt'

/**
 * Administración → Configuraciones.
 * GET  → catálogo con el valor actual de cada ajuste (cualquier usuario del equipo: la app los necesita).
 *        Para administradores además: historial de cambios y estado de las variables del servidor.
 * PUT  { cambios: { [clave]: valor | null } } → guarda (null = volver al valor por defecto). Solo administración/gerencia.
 */

const ADMIN = new Set(['gerencia', 'administracion'])
const esAdmin = (u: StaffJwtPayload) => ADMIN.has(String(u.rol || ''))

type Fila = { clave: string; valor: unknown; actualizado_por_nombre: string | null; actualizado_at: string }

/**
 * Variables del servidor que se muestran (solo lectura). Los secretos nunca se devuelven:
 * solo se informa si están cargados.
 */
const VARIABLES: Array<{ nombre: string; grupo: string; descripcion: string; secreto: boolean }> = [
  { nombre: 'SUPABASE_SERVICE_ROLE_KEY', grupo: 'Base de datos', descripcion: 'Acceso del servidor a la base (agentes, bandeja, configuraciones).', secreto: true },
  { nombre: 'PLOT_LAB_STAFF_JWT_SECRET', grupo: 'Seguridad', descripcion: 'Firma de las sesiones del equipo.', secreto: true },
  { nombre: 'CRON_SECRET', grupo: 'Seguridad', descripcion: 'Protege las tareas automáticas (resumen diario, bandeja, vencimientos).', secreto: true },
  { nombre: 'PLOT_LAB_ALLOWED_ORIGINS', grupo: 'Seguridad', descripcion: 'Dominios desde los que se permite usar la API.', secreto: false },
  { nombre: 'ANTHROPIC_API_KEY', grupo: 'Inteligencia artificial', descripcion: 'Clave de Claude (RubiaAI).', secreto: true },
  { nombre: 'ANTHROPIC_MODEL', grupo: 'Inteligencia artificial', descripcion: 'Modelo de los agentes si no se eligió uno en Configuraciones → PlotAI.', secreto: false },
  { nombre: 'ANTHROPIC_MODEL_PUBLICO', grupo: 'Inteligencia artificial', descripcion: 'Modelo del chat para clientes.', secreto: false },
  { nombre: 'GEMINI_API_KEY', grupo: 'Inteligencia artificial', descripcion: 'Clave de Gemini (imágenes, voz, reconocimiento facial).', secreto: true },
  { nombre: 'ELEVENLABS_API_KEY', grupo: 'Inteligencia artificial', descripcion: 'Voz de PlotAI.', secreto: true },
  { nombre: 'AFIP_CERT', grupo: 'AFIP / ARCA', descripcion: 'Certificado de facturación electrónica.', secreto: true },
  { nombre: 'AFIP_KEY', grupo: 'AFIP / ARCA', descripcion: 'Clave privada del certificado.', secreto: true },
  { nombre: 'AFIP_PRODUCTION', grupo: 'AFIP / ARCA', descripcion: 'true = factura en producción; vacío = homologación.', secreto: false },
  { nombre: 'MERCADOPAGO_ACCESS_TOKEN', grupo: 'Mercado Pago', descripcion: 'Cobros con QR y tótem.', secreto: true },
  { nombre: 'MERCADOPAGO_SANDBOX', grupo: 'Mercado Pago', descripcion: 'Modo de prueba de Mercado Pago.', secreto: false },
  { nombre: 'TELEGRAM_BOT_TOKEN', grupo: 'Telegram', descripcion: 'Bot de avisos y RubiaAI por Telegram.', secreto: true },
  { nombre: 'TELEGRAM_RESUMEN_CHAT_IDS', grupo: 'Telegram', descripcion: 'Chats que reciben el resumen diario.', secreto: false },
  { nombre: 'TELEGRAM_COMPROMISOS_CHAT_IDS', grupo: 'Telegram', descripcion: 'Chats que reciben los avisos de vencimientos.', secreto: false },
  { nombre: 'TELEGRAM_DT_REMINDER_CHAT_IDS', grupo: 'Telegram', descripcion: 'Chats que reciben los recordatorios de agenda.', secreto: false },
  { nombre: 'RESEND_API_KEY', grupo: 'Email', descripcion: 'Envío de emails.', secreto: true },
  { nombre: 'EMAIL_FROM', grupo: 'Email', descripcion: 'Remitente de los emails.', secreto: false },
  { nombre: 'PLOT_LAB_PUBLIC_URL', grupo: 'General', descripcion: 'Dirección pública de la app.', secreto: false },
  { nombre: 'RELOJ_TABLET_API_KEY', grupo: 'Reloj de asistencia', descripcion: 'Clave de las tablets de fichaje.', secreto: true }
]

function body(req: VercelRequest): Record<string, unknown> {
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body)
    } catch {
      return {}
    }
  }
  return (req.body || {}) as Record<string, unknown>
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res, 'GET, PUT, OPTIONS')) return
  // Datos públicos de la empresa (horario, contacto) para pantallas sin sesión del equipo: tótem, chat web.
  if (req.method === 'GET' && String(req.query.publico || '') === '1') {
    const valores: Record<string, unknown> = {}
    const { data } = await getAgentSupabase().from('configuracion_sistema').select('clave,valor').like('clave', 'empresa.%')
    for (const i of CATALOGO_CONFIG) if (i.grupo === 'empresa') valores[i.clave] = i.defecto
    for (const r of (data || []) as Array<{ clave: string; valor: unknown }>) if (ITEM_POR_CLAVE.get(r.clave)?.grupo === 'empresa') valores[r.clave] = r.valor
    res.setHeader('Cache-Control', 'public, max-age=300')
    res.status(200).json({ valores })
    return
  }
  const user = requireStaffSession(req, res)
  if (!user) return
  try {
    if (req.method === 'GET') return await listar(res, user)
    if (req.method === 'PUT') return await guardar(req, res, user)
    res.status(405).json({ error: 'Method not allowed' })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[admin/configuracion]', msg)
    const faltaTabla = /configuracion_sistema/.test(msg) && /does not exist|schema cache/i.test(msg)
    res.status(500).json({ error: faltaTabla ? 'Falta aplicar supabase/patches/2026-12-11_configuracion_sistema.sql' : msg })
  }
}

async function listar(res: VercelResponse, user: StaffJwtPayload) {
  const sb = getAgentSupabase()
  const admin = esAdmin(user)
  const { data, error } = await sb.from('configuracion_sistema').select('clave,valor,actualizado_por_nombre,actualizado_at')
  if (error) throw new Error(error.message)
  const guardados = new Map(((data || []) as Fila[]).map((f) => [f.clave, f]))

  const items = CATALOGO_CONFIG.map((i) => {
    const g = guardados.get(i.clave)
    return {
      ...i,
      valor: g ? g.valor : i.defecto,
      modificado: !!g,
      actualizado_por: g?.actualizado_por_nombre ?? null,
      actualizado_at: g?.actualizado_at ?? null
    }
  })

  let historial: unknown[] = []
  let variables: unknown[] = []
  if (admin) {
    const { data: h } = await sb
      .from('configuracion_sistema_historial')
      .select('id,clave,valor_anterior,valor_nuevo,usuario_nombre,created_at')
      .order('created_at', { ascending: false })
      .limit(50)
    historial = h || []
    variables = VARIABLES.map((v) => {
      const raw = (process.env[v.nombre] || '').trim()
      return { nombre: v.nombre, grupo: v.grupo, descripcion: v.descripcion, secreto: v.secreto, cargada: !!raw, valor: v.secreto || !raw ? null : raw.slice(0, 200) }
    })
  }

  res.status(200).json({ grupos: GRUPOS_CONFIG, items, puede_editar: admin, historial, variables })
}

async function guardar(req: VercelRequest, res: VercelResponse, user: StaffJwtPayload) {
  if (!esAdmin(user)) {
    res.status(403).json({ error: 'Solo administración o gerencia pueden cambiar las configuraciones.' })
    return
  }
  const cambios = (body(req).cambios || {}) as Record<string, unknown>
  const claves = Object.keys(cambios)
  if (!claves.length) {
    res.status(400).json({ error: 'No hay cambios.' })
    return
  }
  // Validar todo antes de escribir nada.
  const normalizados: Array<{ clave: string; valor: unknown | null }> = []
  for (const clave of claves) {
    const item = ITEM_POR_CLAVE.get(clave)
    if (!item) {
      res.status(400).json({ error: `Configuración desconocida: ${clave}` })
      return
    }
    try {
      normalizados.push({ clave, valor: cambios[clave] === null ? null : normalizarValor(item, cambios[clave]) })
    } catch (e) {
      res.status(400).json({ error: (e as Error).message })
      return
    }
  }
  // Valor anterior de cada clave, para el historial.
  const sb = getAgentSupabase()
  const { data: actuales } = await sb.from('configuracion_sistema').select('clave,valor').in('clave', claves)
  const anterior = new Map(((actuales || []) as Array<{ clave: string; valor: unknown }>).map((r) => [r.clave, r.valor]))

  const ahora = new Date().toISOString()
  for (const { clave, valor } of normalizados) {
    if (valor === null) {
      const { error } = await sb.from('configuracion_sistema').delete().eq('clave', clave)
      if (error) throw new Error(error.message)
    } else {
      const { error } = await sb
        .from('configuracion_sistema')
        .upsert({ clave, valor, actualizado_por: user.sub, actualizado_por_nombre: user.nombre ?? null, actualizado_at: ahora }, { onConflict: 'clave' })
      if (error) throw new Error(error.message)
    }
    await sb.from('configuracion_sistema_historial').insert({
      clave,
      valor_anterior: anterior.has(clave) ? anterior.get(clave) : ITEM_POR_CLAVE.get(clave)?.defecto ?? null,
      valor_nuevo: valor === null ? ITEM_POR_CLAVE.get(clave)?.defecto ?? null : valor,
      usuario_id: user.sub,
      usuario_nombre: user.nombre ?? null
    })
  }
  invalidarConfiguraciones()
  res.status(200).json({ ok: true, guardados: normalizados.length })
}
