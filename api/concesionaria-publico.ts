import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getAgentSupabase } from './_lib/claude/supabase'
import { beginCorsRequest } from './_lib/security'

/**
 * Web pública (/web). Sin sesión:
 * - GET  vehículos publicados y entregas con foto. Solo columnas públicas: nunca dominio, costos ni dueño.
 * - POST { tipo: consulta | tasacion, ... } deja un registro para que lo atienda el equipo.
 */

const COLUMNAS =
  'id,condicion,estado,destacado,marca,modelo,anio,km,tipo,color,combustible,transmision,moneda,precio,fotos,descripcion'
const MAX_POR_HORA = 5

const texto = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const entero = (v: unknown, max: number): number | null => {
  const n = Number(v)
  return v !== null && v !== '' && Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n) : null
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res)) return
  try {
    const sb = getAgentSupabase()
    if (req.method === 'GET') {
      const [v, e] = await Promise.all([
        sb.from('rm_vehiculos').select(COLUMNAS).eq('publicado', true).in('estado', ['disponible', 'reservado']).order('creado_en', { ascending: false }).limit(1000),
        sb.from('rm_operaciones').select('id,vehiculo_desc,foto_entrega,fecha_entrega').eq('estado', 'entregada').eq('publicar_entrega', true).not('foto_entrega', 'is', null).order('fecha_entrega', { ascending: false }).limit(60)
      ])
      if (v.error || e.error) throw new Error((v.error || e.error)!.message)
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
      return res.status(200).json({
        vehiculos: v.data,
        entregas: (e.data || []).map((x) => ({ id: x.id, vehiculo: x.vehiculo_desc, foto: x.foto_entrega, fecha: x.fecha_entrega }))
      })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' })

    const b = (req.body ?? {}) as Record<string, unknown>
    // Campo oculto del formulario: una persona nunca lo completa.
    if (b.sitio) return res.status(200).json({ ok: true })
    const nombre = texto(b.nombre, 80)
    const telefono = texto(b.telefono, 30)
    const email = texto(b.email, 120) || null
    if (nombre.length < 2) return res.status(400).json({ error: 'Escribí tu nombre.' })
    if (telefono.replace(/\D/g, '').length < 8) return res.status(400).json({ error: 'Revisá el teléfono: faltan números.' })

    const esTasacion = b.tipo === 'tasacion'
    const tabla = esTasacion ? 'rm_tasaciones' : 'rm_consultas'
    const haceUnaHora = new Date(Date.now() - 3_600_000).toISOString()
    const { count, error: eCuenta } = await sb.from(tabla).select('id', { count: 'exact', head: true }).eq('telefono', telefono).gte('creado_en', haceUnaHora)
    if (eCuenta) throw new Error(eCuenta.message)
    if ((count ?? 0) >= MAX_POR_HORA) return res.status(429).json({ error: 'Ya recibimos tus mensajes. Te contactamos a la brevedad.' })

    let fila: Record<string, unknown>
    if (esTasacion) {
      const marca = texto(b.marca, 40).toUpperCase()
      const modelo = texto(b.modelo, 80).toUpperCase()
      if (!marca || !modelo) return res.status(400).json({ error: 'Completá marca y modelo.' })
      fila = {
        origen: 'web', nombre, telefono, email, direccion: texto(b.direccion, 160) || null, marca, modelo,
        anio: entero(b.anio, 2100), km: entero(b.km, 5_000_000), moneda: b.moneda === 'USD' ? 'USD' : 'ARS',
        precio_pretendido: entero(b.precio_pretendido, 1e13), notas: texto(b.notas, 1500) || null
      }
    } else {
      fila = { canal: 'web', nombre, telefono, email, mensaje: texto(b.mensaje, 1500) || null }
      if (typeof b.vehiculo_id === 'string' && /^[\w-]{1,60}$/.test(b.vehiculo_id)) {
        // La descripción sale de la base, no de lo que mande el navegador.
        const { data } = await sb.from('rm_vehiculos').select('id,marca,modelo,anio').eq('id', b.vehiculo_id).eq('publicado', true).maybeSingle()
        if (data) Object.assign(fila, { vehiculo_id: data.id, vehiculo_desc: [data.marca, data.modelo, data.anio].filter(Boolean).join(' ') })
      }
    }
    const { error } = await sb.from(tabla).insert(fila)
    if (error) throw new Error(error.message)
    return res.status(200).json({ ok: true })
  } catch (e) {
    console.error('[concesionaria-publico]', (e as Error).message)
    return res.status(500).json({ error: 'No se pudo completar. Escribinos por WhatsApp.' })
  }
}
