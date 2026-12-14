import type { VercelRequest, VercelResponse } from '@vercel/node'
import { cfgGuardadoSync, leerConfiguraciones } from '../configuracion'
import type { StaffJwtPayload } from '../staffJwt'
import { getAgentSupabase } from './supabase'

/**
 * Uso y costo de la IA (tabla ia_uso, patch 2026-12-09_ia_uso.sql).
 * Si la tabla todavía no existe, se registra en logs y no se bloquea a nadie.
 */

/** Quién origina el gasto. usuarioId null = público (portal clientes, CV, tótem). */
export type IaQuien = { usuarioId: number | null; nombre?: string | null; origen: string; ip?: string | null }

type Usage = {
  input_tokens?: number | null
  output_tokens?: number | null
  cache_read_input_tokens?: number | null
  cache_creation_input_tokens?: number | null
}

/** USD por millón de tokens: [input, output, cache read, cache write 5 min]. */
const PRECIOS: Record<string, [number, number, number, number]> = {
  'claude-opus-5-5': [4, 20, 0.2, 5],
  'claude-opus-5': [5, 25, 0.5, 6.25],
  'claude-opus-4-8': [5, 25, 0.5, 6.25],
  'claude-sonnet-5-5': [2, 10, 0.1, 2.5],
  'claude-sonnet-5': [2, 10, 0.2, 2.5],
  'claude-haiku-5-5': [0.1, 0.5, 0.01, 0.125],
  'claude-fable-5-2': [8, 40, 0.2, 10]
}

export function costoUsd(model: string, u: Usage): number {
  const key = Object.keys(PRECIOS).find((k) => model.startsWith(k)) || 'claude-opus-5-5'
  const [pin, pout, pread, pwrite] = PRECIOS[key]
  const c =
    ((u.input_tokens || 0) * pin +
      (u.output_tokens || 0) * pout +
      (u.cache_read_input_tokens || 0) * pread +
      (u.cache_creation_input_tokens || 0) * pwrite) /
    1_000_000
  return Math.round(c * 1_000_000) / 1_000_000
}

function tablaFaltante(code?: string): boolean {
  return code === '42P01' || code === 'PGRST205'
}

/** Registra una llamada. Nunca lanza: el registro no debe romper la respuesta al usuario. */
export async function registrarUsoIa(quien: IaQuien, agente: string | null, model: string, u: Usage): Promise<void> {
  const costo = costoUsd(model, u)
  try {
    const { error } = await getAgentSupabase().from('ia_uso').insert({
      usuario_id: quien.usuarioId,
      usuario_nombre: quien.nombre ?? null,
      origen: quien.origen,
      agente,
      modelo: model,
      input_tokens: u.input_tokens || 0,
      output_tokens: u.output_tokens || 0,
      cache_read_tokens: u.cache_read_input_tokens || 0,
      cache_write_tokens: u.cache_creation_input_tokens || 0,
      costo_usd: costo,
      ip: quien.ip ?? null
    })
    if (error) console.warn('[ia_uso]', tablaFaltante(error.code) ? 'falta aplicar 2026-12-09_ia_uso.sql' : error.message)
  } catch (e) {
    console.warn('[ia_uso] no registrado:', e instanceof Error ? e.message : e)
  }
}

function inicioDiaArgentina(): string {
  // Argentina es UTC-3 todo el año.
  const ahora = new Date(Date.now() - 3 * 3600_000)
  return new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate(), 3)).toISOString()
}

function limite(envName: string, def: number): number {
  const v = Number(process.env[envName])
  return Number.isFinite(v) && v > 0 ? v : def
}

/** Tope guardado en Administración → Configuraciones; si no hay, la variable de entorno; si no, el defecto. */
async function topeDe(clave: string, envName: string, def: number): Promise<number> {
  await leerConfiguraciones()
  const v = Number(cfgGuardadoSync(clave))
  return cfgGuardadoSync(clave) != null && Number.isFinite(v) && v >= 0 ? v : limite(envName, def)
}

/**
 * Tope diario en USD: por usuario staff (IA_LIMITE_DIARIO_USD, def. 5; gerencia x4)
 * y uno global para todo lo público (IA_LIMITE_DIARIO_PUBLICO_USD, def. 10).
 */
export async function presupuestoDisponible(quien: IaQuien, rol?: string): Promise<{ ok: boolean; gastado: number; limite: number }> {
  const publico = quien.usuarioId == null
  const tope = publico
    ? await topeDe('plotai.limite_publico_usd', 'IA_LIMITE_DIARIO_PUBLICO_USD', 10)
    : (await topeDe('plotai.limite_diario_usd', 'IA_LIMITE_DIARIO_USD', 5)) * (rol === 'gerencia' ? 4 : 1)
  try {
    let q = getAgentSupabase().from('ia_uso').select('costo_usd').gte('created_at', inicioDiaArgentina())
    q = publico ? q.is('usuario_id', null) : q.eq('usuario_id', quien.usuarioId as number)
    const { data, error } = await q.limit(20000)
    if (error) {
      if (!tablaFaltante(error.code)) console.warn('[ia_uso] presupuesto:', error.message)
      return { ok: true, gastado: 0, limite: tope }
    }
    const gastado = (data || []).reduce((a, r) => a + Number((r as { costo_usd: number }).costo_usd || 0), 0)
    return { ok: gastado < tope, gastado: Math.round(gastado * 100) / 100, limite: tope }
  } catch {
    return { ok: true, gastado: 0, limite: tope }
  }
}

export function clientIp(req: VercelRequest): string {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim()
}

const hits = new Map<string, number[]>()

/** Límite simple por IP y ruta (por instancia de función). Responde 429 y devuelve false si se pasa. */
export function rateLimitIp(req: VercelRequest, res: VercelResponse, ruta: string, porMinuto: number): boolean {
  const key = `${ruta}:${clientIp(req)}`
  const now = Date.now()
  const arr = (hits.get(key) || []).filter((t) => now - t < 60_000)
  arr.push(now)
  hits.set(key, arr)
  if (arr.length > porMinuto) {
    res.status(429).json({ success: false, error: 'Demasiadas consultas seguidas. Esperá un minuto.' })
    return false
  }
  return true
}

/** Corta con 429 si se agotó el tope diario. */
export async function exigirPresupuesto(res: VercelResponse, quien: IaQuien, rol?: string): Promise<boolean> {
  const p = await presupuestoDisponible(quien, rol)
  if (p.ok) return true
  res.status(429).json({
    success: false,
    error:
      quien.usuarioId == null
        ? 'El asistente llegó al límite de uso de hoy. Probá mañana o escribinos.'
        : `Llegaste al tope diario de IA (US$ ${p.gastado} de ${p.limite}). Se renueva a la medianoche.`
  })
  return false
}

export function quienStaff(user: StaffJwtPayload, origen: string): IaQuien {
  return { usuarioId: user.sub, nombre: user.nombre, origen }
}
