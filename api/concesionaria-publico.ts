import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getAgentSupabase } from './_lib/claude/supabase'
import { aPublicoOrden, CODIGO_VALIDO, responderPresupuesto } from './_lib/concesionaria/taller'
import type { OrdenTaller } from './_lib/concesionaria/tipos'
import { aPublicoArticulo, itemsPedidoWeb, visibleEnTienda, type Articulo } from './_lib/local/logica'
import { beginCorsRequest } from './_lib/security'

/**
 * Web pública (/web). Sin sesión:
 * - GET  vehículos publicados y entregas con foto. Solo columnas públicas: nunca dominio, costos ni dueño.
 * - POST { tipo: consulta | tasacion, ... } deja un registro para que lo atienda el equipo.
 * Taller:
 * - GET  ?taller=CODIGO  la orden como la ve el cliente (sin teléfono, notas ni novedades internas).
 * - POST { tipo: aprobar, codigo, aprobados: [ids] }  respuesta del cliente al presupuesto.
 * - POST { tipo: turno_taller, ... }  pide turno; devuelve el código de seguimiento.
 * Tienda del local de Equipamiento:
 * - GET  ?tienda=1  artículos publicados, sin costo ni cantidad en stock.
 * - POST { tipo: pedido_local, items: [{ id, cantidad }], ... }  entra como presupuesto; los precios salen de la base.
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
    if (req.method === 'GET' && req.query.taller !== undefined) {
      const codigo = String(req.query.taller).toLowerCase()
      res.setHeader('Cache-Control', 'no-store')
      if (!CODIGO_VALIDO.test(codigo)) return res.status(404).json({ error: 'No encontramos ese código.' })
      const { data, error } = await sb.from('rm_ordenes_taller').select('*').eq('codigo', codigo).maybeSingle()
      if (error) throw new Error(error.message)
      if (!data) return res.status(404).json({ error: 'No encontramos ese código.' })
      return res.status(200).json({ orden: aPublicoOrden(data as OrdenTaller) })
    }
    if (req.method === 'GET' && req.query.tienda !== undefined) {
      const { data, error } = await sb.from('rm_local_articulos').select('*').eq('publicado', true).eq('activo', true).order('nombre').limit(1000)
      if (error) throw new Error(error.message)
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
      return res.status(200).json({ articulos: (data as Articulo[]).filter(visibleEnTienda).map(aPublicoArticulo) })
    }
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
    if (b.tipo === 'aprobar') {
      const codigo = String(b.codigo ?? '').toLowerCase()
      const aprobados = Array.isArray(b.aprobados) ? b.aprobados.filter((x): x is string => typeof x === 'string').slice(0, 200) : []
      if (!CODIGO_VALIDO.test(codigo)) return res.status(404).json({ error: 'No encontramos ese código.' })
      const { data, error } = await sb.from('rm_ordenes_taller').select('*').eq('codigo', codigo).maybeSingle()
      if (error) throw new Error(error.message)
      if (!data) return res.status(404).json({ error: 'No encontramos ese código.' })
      const o = data as OrdenTaller
      let nueva: OrdenTaller
      try {
        nueva = responderPresupuesto(o, aprobados)
      } catch (e) {
        return res.status(409).json({ error: (e as Error).message })
      }
      const { data: guardada, error: e2 } = await sb
        .from('rm_ordenes_taller')
        .update({ estado: nueva.estado, items: nueva.items, historial: nueva.historial, version: o.version + 1 })
        .eq('id', o.id)
        .eq('version', o.version)
        .select('*')
        .maybeSingle()
      if (e2) throw new Error(e2.message)
      if (!guardada) return res.status(409).json({ error: 'La orden cambió recién. Actualizá la página.' })
      return res.status(200).json({ orden: aPublicoOrden(guardada as OrdenTaller) })
    }
    // Campo oculto del formulario: una persona nunca lo completa.
    if (b.sitio) return res.status(200).json({ ok: true })
    const nombre = texto(b.nombre, 80)
    const telefono = texto(b.telefono, 30)
    const email = texto(b.email, 120) || null
    if (nombre.length < 2) return res.status(400).json({ error: 'Escribí tu nombre.' })
    if (telefono.replace(/\D/g, '').length < 8) return res.status(400).json({ error: 'Revisá el teléfono: faltan números.' })

    const esTasacion = b.tipo === 'tasacion'
    const esTurno = b.tipo === 'turno_taller'
    const esPedido = b.tipo === 'pedido_local'
    const tabla = esPedido ? 'rm_local_presupuestos' : esTurno ? 'rm_ordenes_taller' : esTasacion ? 'rm_tasaciones' : 'rm_consultas'
    const columnaTelefono = esTurno || esPedido ? 'cliente_telefono' : 'telefono'
    const haceUnaHora = new Date(Date.now() - 3_600_000).toISOString()
    const { count, error: eCuenta } = await sb.from(tabla).select('id', { count: 'exact', head: true }).eq(columnaTelefono, telefono).gte('creado_en', haceUnaHora)
    if (eCuenta) throw new Error(eCuenta.message)
    if ((count ?? 0) >= MAX_POR_HORA) return res.status(429).json({ error: 'Ya recibimos tus mensajes. Te contactamos a la brevedad.' })

    if (esPedido) {
      const ids = (Array.isArray(b.items) ? b.items : []).map((i) => (i as { id?: unknown } | null)?.id).filter((x): x is string => typeof x === 'string' && /^[\w-]{1,60}$/.test(x)).slice(0, 50)
      const { data: articulos, error: eArt } = ids.length ? await sb.from('rm_local_articulos').select('*').in('id', ids) : { data: [], error: null }
      if (eArt) throw new Error(eArt.message)
      let items
      try {
        items = itemsPedidoWeb(b.items, articulos as Articulo[])
      } catch (e) {
        return res.status(400).json({ error: (e as Error).message })
      }
      const { data, error } = await sb.from('rm_local_presupuestos')
        .insert({ origen: 'web', cliente_nombre: nombre, cliente_telefono: telefono, cliente_email: email, notas: texto(b.mensaje, 1500) || null, items })
        .select('numero').single()
      if (error) throw new Error(error.message)
      return res.status(200).json({ ok: true, numero: data.numero })
    }

    let fila: Record<string, unknown>
    if (esTurno) {
      const marca = texto(b.marca, 40).toUpperCase()
      const modelo = texto(b.modelo, 80).toUpperCase()
      const motivo = texto(b.motivo, 1500)
      if (!marca || !modelo) return res.status(400).json({ error: 'Completá marca y modelo.' })
      if (motivo.length < 3) return res.status(400).json({ error: 'Contanos qué necesita tu vehículo.' })
      const fecha = typeof b.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) && b.fecha >= new Date().toISOString().slice(0, 10) ? b.fecha : null
      const { data, error } = await sb
        .from('rm_ordenes_taller')
        .insert({
          estado: 'turno', tipo: 'cliente', marca, modelo, anio: entero(b.anio, 2100), km: entero(b.km, 5_000_000),
          dominio: texto(b.dominio, 12).toUpperCase() || null, cliente_nombre: nombre, cliente_telefono: telefono, cliente_email: email,
          motivo, fecha_turno: fecha,
          historial: [{ fecha: new Date().toISOString(), quien: 'Cliente (web)', texto: 'Pediste turno desde la web. Te confirmamos el día por WhatsApp.', publico: true }]
        })
        .select('codigo')
        .single()
      if (error) throw new Error(error.message)
      return res.status(200).json({ ok: true, codigo: data.codigo })
    }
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
