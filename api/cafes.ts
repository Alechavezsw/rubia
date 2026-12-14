import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAgentSupabase } from './_lib/claude/supabase'
import { beginCorsRequest } from './_lib/security'
import { requireStaffSession } from './_lib/staffAuth'

/**
 * Contador de cafés (/cafes). Sesión del equipo; la tabla solo la toca el servidor.
 * - GET  ?lunes=YYYY-MM-DD                       cafés de esa semana (lunes a sábado), por empleado y día
 * Los de clientes van con id_usuario 0 (NULL en la tabla) y a otro precio.
 * - POST { accion: sumar | deshacer, id_usuario, fecha }  devuelve cómo quedó ese día
 */

const TABLA = 'cafes_registros'
const PRECIO_CAFE = 8000
const PRECIO_CLIENTES = 2000
const ID_CLIENTES = 0
const PAGINA = 1000
const ROLES_EXTERNOS = new Set(['operario-diseno', 'operario-bolsa'])

type Fila = { id_usuario: number | null; fecha: string; precio: number | string }
type Celda = { id_usuario: number; fecha: string; cantidad: number; monto: number }

/** Fecha de hoy en Argentina (el servidor corre en UTC). */
const hoyArgentina = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())

/** Día de la semana (0 = domingo) de una fecha YYYY-MM-DD válida; null si no lo es. */
function diaSemana(v: unknown): number | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const d = new Date(`${v}T00:00:00Z`)
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : d.getUTCDay()
}

function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

function agrupar(filas: Fila[]): Celda[] {
  const celdas = new Map<string, Celda>()
  for (const f of filas) {
    const id = f.id_usuario ?? ID_CLIENTES
    const k = `${id}|${f.fecha}`
    const c = celdas.get(k) ?? { id_usuario: id, fecha: f.fecha, cantidad: 0, monto: 0 }
    c.cantidad += 1
    c.monto += Number(f.precio)
    celdas.set(k, c)
  }
  return [...celdas.values()]
}

async function leerSemana(sb: SupabaseClient, lunes: string): Promise<Celda[]> {
  const filas: Fila[] = []
  // PostgREST corta en 1000 filas por consulta.
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await sb
      .from(TABLA)
      .select('id_usuario,fecha,precio')
      .gte('fecha', lunes)
      .lte('fecha', sumarDias(lunes, 5))
      .order('id')
      .range(desde, desde + PAGINA - 1)
    if (error) throw new Error(error.message)
    filas.push(...((data || []) as Fila[]))
    if ((data || []).length < PAGINA) return agrupar(filas)
  }
}

async function leerDia(sb: SupabaseClient, idUsuario: number, fecha: string): Promise<Celda> {
  const consulta = sb.from(TABLA).select('id_usuario,fecha,precio').eq('fecha', fecha)
  const { data, error } = await (idUsuario === ID_CLIENTES ? consulta.is('id_usuario', null) : consulta.eq('id_usuario', idUsuario))
  if (error) throw new Error(error.message)
  return agrupar((data || []) as Fila[])[0] ?? { id_usuario: idUsuario, fecha, cantidad: 0, monto: 0 }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res, 'GET, POST, OPTIONS')) return
  const user = requireStaffSession(req, res, { permiteSoloCafes: true })
  if (!user) return
  if (ROLES_EXTERNOS.has(user.rol)) {
    res.status(403).json({ error: 'Esta página es solo para el equipo de Rubia Motors.' })
    return
  }
  res.setHeader('Cache-Control', 'no-store')

  try {
    const sb = getAgentSupabase()

    if (req.method === 'GET') {
      const lunes = req.query.lunes
      if (diaSemana(lunes) !== 1) {
        res.status(400).json({ error: 'La semana tiene que empezar un lunes.' })
        return
      }
      res.status(200).json({ precio: PRECIO_CAFE, precioClientes: PRECIO_CLIENTES, celdas: await leerSemana(sb, lunes as string) })
      return
    }

    if (req.method === 'POST') {
      const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as Record<string, unknown>
      const idUsuario = typeof body.id_usuario === 'number' ? body.id_usuario : NaN
      const dia = diaSemana(body.fecha)
      if (!Number.isInteger(idUsuario) || idUsuario < 0 || dia === null || dia === 0) {
        res.status(400).json({ error: 'Empleado o día inválido.' })
        return
      }
      const fecha = body.fecha as string
      const esCliente = idUsuario === ID_CLIENTES
      if (fecha > hoyArgentina()) {
        res.status(400).json({ error: 'Ese día todavía no llegó.' })
        return
      }

      if (body.accion === 'sumar') {
        const { error } = await sb.from(TABLA).insert({
          id_usuario: esCliente ? null : idUsuario,
          fecha,
          precio: esCliente ? PRECIO_CLIENTES : PRECIO_CAFE,
          registrado_por: user.sub
        })
        if (error) throw new Error(error.message)
      } else if (body.accion === 'deshacer') {
        const delDia = sb.from(TABLA).select('id').eq('fecha', fecha)
        const { data, error } = await (esCliente ? delDia.is('id_usuario', null) : delDia.eq('id_usuario', idUsuario))
          .order('id', { ascending: false })
          .limit(1)
        if (error) throw new Error(error.message)
        if (data?.length) {
          const { error: errBorrar } = await sb.from(TABLA).delete().eq('id', data[0].id)
          if (errBorrar) throw new Error(errBorrar.message)
        }
      } else {
        res.status(400).json({ error: 'Acción desconocida.' })
        return
      }
      res.status(200).json({ celda: await leerDia(sb, idUsuario, fecha) })
      return
    }

    res.status(405).json({ error: 'Method not allowed' })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[cafes]', msg)
    const faltaTabla = /cafes_registros/.test(msg) && /does not exist|schema cache/i.test(msg)
    res.status(500).json({ error: faltaTabla ? 'Falta aplicar supabase/patches/2026-12-14_cafes.sql' : 'No se pudo guardar o leer. Probá de nuevo.' })
  }
}
