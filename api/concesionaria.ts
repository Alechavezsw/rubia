import type { VercelRequest, VercelResponse } from '@vercel/node'
import { leerAreas } from './_lib/areasUsuario'
import { getAgentSupabase } from './_lib/claude/supabase'
import { areasOrdenDe, limitadoPorArea, type AreaId, type Quien } from './_lib/concesionaria/areas'
import { resolverPaso } from './_lib/concesionaria/logica'
import { pasarOrden } from './_lib/concesionaria/taller'
import { prepararGuardado, puedeBorrar, puedeEscribir, puedeLeer, puedeVerCostos, puedeVerOrden, sinCostos } from './_lib/concesionaria/permisos'
import type { Coleccion, EstadoOperacion, EstadoOrden, Operacion, OrdenTaller, Vehiculo } from './_lib/concesionaria/tipos'
import { beginCorsRequest } from './_lib/security'
import { requireStaffSession } from './_lib/staffAuth'

/**
 * Datos de la concesionaria para el equipo (JWT de staff). Las tablas rm_* no tienen políticas públicas:
 * solo las toca este endpoint con service role, después de validar rol, áreas, columnas y versión.
 * - GET  ?col=vehiculos
 * - POST { accion: guardar, col, fila } | { accion: borrar, col, id } | { accion: avanzar, id, destino } | { accion: foto, dato }
 *        | { accion: pasar, id, destino } (estado de una orden de taller)
 */

const TABLAS: Record<Coleccion, string> = {
  vehiculos: 'rm_vehiculos',
  operaciones: 'rm_operaciones',
  tramites: 'rm_tramites',
  tasaciones: 'rm_tasaciones',
  consultas: 'rm_consultas',
  agenda: 'rm_agenda',
  ordenes: 'rm_ordenes_taller'
}
const PAGINA = 1000
const BUCKET = 'vehiculos'

class Rechazo extends Error {
  constructor(mensaje: string, readonly codigo = 400) {
    super(mensaje)
  }
}
const CAMBIADO = () => new Rechazo('Otra persona lo cambió recién. Volvé a abrirlo.', 409)
/** Corta si Supabase devolvió error; el detalle queda en el log, no en la respuesta. */
function revisar(error: { message: string; code?: string } | null) {
  if (!error) return
  if (error.code === '23505') throw new Rechazo('Esa unidad ya tiene una operación en curso.', 409)
  if (error.code === '23503') throw new Rechazo('Tiene registros relacionados: no se puede borrar.', 409)
  throw new Error(error.message)
}

async function unaFila<T>(col: Coleccion, id: unknown): Promise<T> {
  if (typeof id !== 'string' || !id) throw new Rechazo('Falta el registro.')
  const { data, error } = await getAgentSupabase().from(TABLAS[col]).select('*').eq('id', id).maybeSingle()
  revisar(error)
  if (!data) throw new Rechazo('Ese registro ya no existe.', 404)
  return data as T
}

type Contexto = Quien & { quien: string; areas: AreaId[] }

async function listar(col: Coleccion, ctx: Contexto) {
  const filas: unknown[] = []
  for (let desde = 0; ; desde += PAGINA) {
    let pedido = getAgentSupabase().from(TABLAS[col]).select('*')
    if (col === 'ordenes' && limitadoPorArea(ctx)) pedido = pedido.in('area', areasOrdenDe(ctx))
    const { data, error } = await pedido
      .order('creado_en', { ascending: false })
      .order('id')
      .range(desde, desde + PAGINA - 1)
    revisar(error)
    filas.push(...(data || []))
    if ((data || []).length < PAGINA) return filas
  }
}

async function guardar(col: Coleccion, fila: Record<string, unknown>, ctx: Contexto) {
  const sb = getAgentSupabase()
  const anterior = fila.id ? await unaFila<{ id: string; version: number }>(col, fila.id) : null
  let datos: Record<string, unknown>
  try {
    datos = prepararGuardado(col, anterior as never, fila as never, ctx) as Record<string, unknown>
  } catch (e) {
    throw new Rechazo((e as Error).message)
  }
  if (!anterior) {
    const { data, error } = await sb.from(TABLAS[col]).insert(datos).select('*').single()
    revisar(error)
    return data
  }
  const { data, error } = await sb
    .from(TABLAS[col])
    .update({ ...datos, version: anterior.version + 1 })
    .eq('id', anterior.id)
    .eq('version', Number(fila.version))
    .select('*')
    .maybeSingle()
  revisar(error)
  if (!data) throw CAMBIADO()
  return data
}

async function avanzar(id: unknown, destino: EstadoOperacion, quien: string): Promise<Operacion> {
  const sb = getAgentSupabase()
  const o = await unaFila<Operacion>('operaciones', id)
  const { data: v, error } = await sb.from(TABLAS.vehiculos).select('*').eq('id', o.vehiculo_id).maybeSingle()
  revisar(error)
  const vehiculo = (v as Vehiculo | null) ?? undefined
  let paso: ReturnType<typeof resolverPaso>
  try {
    paso = resolverPaso(o, vehiculo, destino, quien)
  } catch (e) {
    throw new Rechazo((e as Error).message, 409)
  }

  // Se deshace en orden inverso si algo falla a mitad de camino.
  const deshacer: Array<() => PromiseLike<unknown>> = []
  try {
    if (paso.vehiculo && vehiculo) {
      // Con el estado anterior en el filtro, dos vendedores no pueden reservar la misma unidad a la vez.
      const { data, error: e } = await sb
        .from(TABLAS.vehiculos)
        .update({ ...paso.vehiculo, version: vehiculo.version + 1 })
        .eq('id', vehiculo.id)
        .eq('estado', vehiculo.estado)
        .select('id')
      revisar(e)
      if (!data?.length) throw new Rechazo('La unidad acaba de cambiar de estado. Actualizá la pantalla.', 409)
      deshacer.push(() => sb.from(TABLAS.vehiculos).update({ estado: vehiculo.estado, fecha_venta: vehiculo.fecha_venta }).eq('id', vehiculo.id))
    }
    if (paso.tramite) {
      const { id: idTramite } = paso.tramite
      revisar((await sb.from(TABLAS.tramites).insert(paso.tramite)).error)
      deshacer.push(() => sb.from(TABLAS.tramites).delete().eq('id', idTramite))
    }
    if (paso.ingreso) {
      const { id: idIngreso } = paso.ingreso
      revisar((await sb.from(TABLAS.vehiculos).insert(paso.ingreso)).error)
      deshacer.push(() => sb.from(TABLAS.vehiculos).delete().eq('id', idIngreso))
    }
    const { estado, tramite_id, permuta_vehiculo_id, fecha_entrega, historial } = paso.operacion
    const { data, error: e } = await sb
      .from(TABLAS.operaciones)
      .update({ estado, tramite_id, permuta_vehiculo_id, fecha_entrega, historial, version: o.version + 1 })
      .eq('id', o.id)
      .eq('version', o.version)
      .select('*')
      .maybeSingle()
    revisar(e)
    if (!data) throw CAMBIADO()
    return data as Operacion
  } catch (e) {
    for (const f of deshacer.reverse()) await f()
    throw e
  }
}

/** Estado de una orden de taller: valida el paso y deja la novedad para el cliente. */
async function pasar(id: unknown, destino: EstadoOrden, ctx: Contexto): Promise<OrdenTaller> {
  const o = await unaFila<OrdenTaller>('ordenes', id)
  if (!puedeVerOrden(o, ctx)) throw new Rechazo('Esa orden es de otra área.', 403)
  let nueva: OrdenTaller
  try {
    nueva = pasarOrden(o, destino, ctx.quien)
  } catch (e) {
    throw new Rechazo((e as Error).message, 409)
  }
  const { estado, items, historial, fecha_entrega } = nueva
  const { data, error } = await getAgentSupabase()
    .from(TABLAS.ordenes)
    .update({ estado, items, historial, fecha_entrega, version: o.version + 1 })
    .eq('id', o.id)
    .eq('version', o.version)
    .select('*')
    .maybeSingle()
  revisar(error)
  if (!data) throw CAMBIADO()
  return data as OrdenTaller
}

async function subirFoto(dato: unknown): Promise<string> {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(typeof dato === 'string' ? dato : '')
  if (!m) throw new Rechazo('La foto no es válida.')
  const bytes = Buffer.from(m[1], 'base64')
  if (bytes.length > 3_000_000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Rechazo('La foto no es válida o pesa demasiado.')
  const sb = getAgentSupabase()
  const ruta = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.jpg`
  const { error } = await sb.storage.from(BUCKET).upload(ruta, bytes, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error(error.message)
  return sb.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res)) return
  const sesion = requireStaffSession(req, res)
  if (!sesion) return
  try {
    const ctx: Contexto = { rol: sesion.rol, quien: sesion.nombre, areas: await leerAreas(sesion.sub) }
    const cuerpo = (req.body ?? {}) as Record<string, unknown>
    const col = (req.method === 'GET' ? req.query.col : cuerpo.col) as Coleccion
    const conocida = Object.hasOwn(TABLAS, String(col))

    if (req.method === 'GET') {
      if (!conocida || !puedeLeer(col, ctx)) throw new Rechazo('Tu usuario no puede ver esto.', 403)
      const filas = await listar(col, ctx)
      return res.status(200).json({ filas: col === 'vehiculos' && !puedeVerCostos(ctx.rol) ? (filas as Vehiculo[]).map(sinCostos) : filas })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' })

    switch (cuerpo.accion) {
      case 'guardar': {
        if (!conocida || !cuerpo.fila || typeof cuerpo.fila !== 'object') throw new Rechazo('Pedido inválido.')
        const fila = await guardar(col, cuerpo.fila as Record<string, unknown>, ctx)
        return res.status(200).json({ fila: col === 'vehiculos' && !puedeVerCostos(ctx.rol) ? sinCostos(fila as Vehiculo) : fila })
      }
      case 'avanzar':
        if (!puedeEscribir('operaciones', ctx)) throw new Rechazo('Tu usuario no puede modificar esto.', 403)
        return res.status(200).json({ fila: await avanzar(cuerpo.id, cuerpo.destino as EstadoOperacion, ctx.quien) })
      case 'pasar':
        if (!puedeEscribir('ordenes', ctx)) throw new Rechazo('Tu usuario no puede modificar esto.', 403)
        return res.status(200).json({ fila: await pasar(cuerpo.id, cuerpo.destino as EstadoOrden, ctx) })
      case 'foto':
        if (!puedeEscribir('vehiculos', ctx) && !puedeEscribir('ordenes', ctx)) throw new Rechazo('Tu usuario no puede modificar esto.', 403)
        return res.status(200).json({ url: await subirFoto(cuerpo.dato) })
      case 'borrar': {
        if (!conocida || !puedeBorrar(ctx.rol)) throw new Rechazo('Solo administración o gerencia pueden borrar.', 403)
        if (col === 'operaciones' && (await unaFila<Operacion>('operaciones', cuerpo.id)).estado !== 'presupuesto')
          throw new Rechazo('Una operación con movimientos no se borra: marcala como caída.', 409)
        if (col === 'ordenes' && !['turno', 'recibido'].includes((await unaFila<OrdenTaller>('ordenes', cuerpo.id)).estado))
          throw new Rechazo('Una orden con trabajo hecho no se borra: cancelala.', 409)
        revisar((await getAgentSupabase().from(TABLAS[col]).delete().eq('id', String(cuerpo.id))).error)
        return res.status(200).json({ ok: true })
      }
      default:
        throw new Rechazo('Acción desconocida.')
    }
  } catch (e) {
    if (e instanceof Rechazo) return res.status(e.codigo).json({ error: e.message })
    console.error('[concesionaria]', (e as Error).message)
    return res.status(500).json({ error: 'No se pudo completar. Probá de nuevo.' })
  }
}
