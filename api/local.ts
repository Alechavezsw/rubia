import type { VercelRequest, VercelResponse } from '@vercel/node'
import { leerAreas } from './_lib/areasUsuario'
import { getAgentSupabase } from './_lib/claude/supabase'
import {
  aVentaLocal, CAJA_CERRADA, pasarCompra, prepararArticulo, prepararCaja, prepararCompra, prepararPresupuesto, prepararVentaApp, puedeBorrarLocal, puedeCostos,
  puedeLocal, sinCosto, ventaVacia,
  type Articulo, type ColeccionLocal, type CompraLocal, type ContextoLocal, type EstadoCompra, type FilaVentaApp, type VentaLocal
} from './_lib/local/logica'
import { beginCorsRequest } from './_lib/security'
import { requireStaffSession } from './_lib/staffAuth'

/**
 * Local de Equipamiento, para el equipo (JWT de staff). Las tablas rm_local_* solo las toca este endpoint.
 * - GET  ?col=articulos | ventas | compras | caja, o ?movimientos=ID_ARTICULO
 * - POST { accion: guardar, col, fila } | vender { venta, items, cobrado, presupuesto_id } | compra { id, destino } | stock { id, stock, motivo }
 *        | caja { fila } | borrar { col, id }
 * La columna «ventas» junta los presupuestos sin vender con las ventas de la app que son del local. Cobrar, anular y facturar es lo de siempre (apiService).
 */
const TABLAS: Record<ColeccionLocal, string> = {
  articulos: 'rm_local_articulos', ventas: 'rm_local_presupuestos', compras: 'rm_local_compras', caja: 'rm_local_caja'
}
const PAGINA = 1000

class Rechazo extends Error {
  constructor(mensaje: string, readonly codigo = 400) {
    super(mensaje)
  }
}
/** Las reglas compartidas avisan con Error: acá pasan a ser una respuesta para la persona. */
function regla<T>(f: () => T): T {
  try {
    return f()
  } catch (e) {
    throw new Rechazo((e as Error).message)
  }
}
function revisar(error: { message: string; code?: string } | null) {
  if (!error) return
  // Avisos escritos para la persona en las funciones de la base.
  if (error.code === 'P0001') throw new Rechazo(error.message, 409)
  if (error.code === '23514' && error.message.includes('rm_local_stock_no_negativo')) throw new Rechazo('No alcanza el stock de alguno de los artículos.', 409)
  if (error.code === '23505')
    throw new Rechazo(error.message.includes('rm_local_caja_unica') ? 'La caja de ese día ya tiene ese movimiento.' : 'Ya hay un artículo con ese código.', 409)
  if (error.code === '23503') throw new Rechazo('Tiene registros relacionados.', 409)
  throw new Error(error.message)
}

async function unaFila<T>(col: ColeccionLocal, id: unknown): Promise<T> {
  if (typeof id !== 'string' || !id) throw new Rechazo('Falta el registro.')
  const { data, error } = await getAgentSupabase().from(TABLAS[col]).select('*').eq('id', id).maybeSingle()
  revisar(error)
  if (!data) throw new Rechazo('Ese registro ya no existe.', 404)
  return data as T
}

async function paginar(pagina: (desde: number, hasta: number) => PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>) {
  const filas: unknown[] = []
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await pagina(desde, desde + PAGINA - 1)
    revisar(error)
    filas.push(...(data || []))
    if ((data || []).length < PAGINA) return filas
  }
}
const presupuesto = (fila: object): VentaLocal => ({ ...ventaVacia(), ...fila }) as VentaLocal
const COLUMNAS_VENTA =
  'id,numero_venta,estado_pago,metodo_pago,fecha_venta,created_at,id_cliente,cliente_nombre,cliente_dni_cuit,cliente_telefono,cliente_email,nombre_vendedor,observaciones,' +
  'ventas_items(id,id_articulo_local,descripcion,cantidad,precio_unitario,descuento),rm_local_cobros(id,fecha,medio,monto,quien),' +
  'facturas_venta(id,tipo_comprobante,estado),rm_local_presupuestos(origen,orden_id,orden_numero)'
async function listar(col: ColeccionLocal) {
  const sb = getAgentSupabase()
  if (col !== 'ventas') return paginar((a, b) => sb.from(TABLAS[col]).select('*').order('creado_en', { ascending: false }).order('id').range(a, b))
  const [abiertos, ventas] = await Promise.all([
    paginar((a, b) => sb.from(TABLAS.ventas).select('*').is('venta_id', null).order('creado_en', { ascending: false }).order('id').range(a, b)),
    paginar((a, b) => sb.from('ventas').select(COLUMNAS_VENTA).eq('origen', 'equipamiento').order('id', { ascending: false }).range(a, b))
  ])
  return [...(abiertos as object[]).map(presupuesto), ...(ventas as FilaVentaApp[]).map(aVentaLocal)]
    .sort((a, b) => Date.parse(b.creado_en) - Date.parse(a.creado_en))
}

/** Alta, o cambio solo si nadie lo tocó desde la versión indicada. */
async function escribir<T>(col: ColeccionLocal, datos: object, anterior: { id: string; version: number } | null): Promise<T> {
  const tabla = getAgentSupabase().from(TABLAS[col])
  const { data, error } = anterior
    ? await tabla.update({ ...datos, version: anterior.version + 1 }).eq('id', anterior.id).eq('version', anterior.version).select('*').maybeSingle()
    : await tabla.insert(datos).select('*').single()
  revisar(error)
  if (!data) throw new Rechazo('Otra persona lo cambió recién. Volvé a abrirlo.', 409)
  return data as T
}

async function anteriorDe<T extends { id: string; version: number }>(col: ColeccionLocal, fila: Record<string, unknown>): Promise<T | null> {
  if (!fila.id) return null
  const a = await unaFila<T>(col, fila.id)
  if (a.version !== fila.version) throw new Rechazo('Otra persona lo cambió recién. Volvé a abrirlo.', 409)
  return a
}

async function exigirCajaAbierta(fecha: string) {
  const { data, error } = await getAgentSupabase().from(TABLAS.caja).select('id').eq('fecha', fecha).eq('tipo', 'cierre').limit(1)
  revisar(error)
  if (data?.length) throw new Rechazo(CAJA_CERRADA, 409)
}

async function guardar(col: ColeccionLocal, fila: Record<string, unknown>, ctx: ContextoLocal) {
  if (col === 'articulos') {
    const a = await anteriorDe<Articulo>(col, fila)
    return escribir<Articulo>(col, regla(() => prepararArticulo(a, fila, ctx)), a)
  }
  if (col === 'ventas') {
    const a = await anteriorDe<VentaLocal>(col, fila)
    const previo = a && { ...a, estado: a.venta_id ? ('confirmada' as const) : ('presupuesto' as const) }
    return presupuesto(await escribir<object>(col, regla(() => prepararPresupuesto(previo, fila, ctx)), a))
  }
  if (col === 'compras') {
    const a = await anteriorDe<CompraLocal>(col, fila)
    return escribir<CompraLocal>(col, regla(() => prepararCompra(a, fila, ctx)), a)
  }
  throw new Rechazo('Pedido inválido.')
}

/** La misma venta que hace el resto de la app, en una sola operación de la base con el stock, la caja y el presupuesto del local. */
async function vender(cuerpo: Record<string, unknown>, ctx: ContextoLocal, usuario: number) {
  const { venta, items, cobrado } = regla(() => prepararVentaApp((cuerpo.venta ?? {}) as Record<string, unknown>, cuerpo.items, cuerpo.cobrado, ctx))
  const { data, error } = await getAgentSupabase().rpc('rm_local_vender', {
    p_actor: usuario, p_venta: { ...venta, id_vendedor: usuario, nombre_vendedor: ctx.quien }, p_items: items, p_cobrado: cobrado,
    p_presupuesto: typeof cuerpo.presupuesto_id === 'string' ? cuerpo.presupuesto_id : null
  })
  revisar(error)
  const { id, numero_venta } = (data as { data: { id: number; numero_venta: string } }).data
  return { id, numero_venta }
}

async function ajustarStock(cuerpo: Record<string, unknown>, ctx: ContextoLocal) {
  const a = await unaFila<Articulo>('articulos', cuerpo.id)
  const { stock, desde } = cuerpo
  if (a.tipo !== 'producto') throw new Rechazo('Un servicio no tiene stock.')
  if (typeof stock !== 'number' || !Number.isInteger(stock) || stock < 0 || stock > 1e6) throw new Rechazo('Revisá la cantidad.')
  const motivo = typeof cuerpo.motivo === 'string' ? cuerpo.motivo.trim().slice(0, 120) : ''
  if (!motivo) throw new Rechazo('Contá por qué cambia el stock.')
  // Se compara con lo que la persona vio: si en el medio hubo una venta, el conteo hay que rehacerlo.
  const { data, error } = await getAgentSupabase().from(TABLAS.articulos)
    .update({ stock, stock_motivo: `${motivo} (${ctx.quien})` }).eq('id', a.id).eq('stock', Number(desde)).select('*').maybeSingle()
  revisar(error)
  if (!data) throw new Rechazo('El stock cambió recién. Volvé a abrirlo.', 409)
  return data as Articulo
}

async function borrar(col: ColeccionLocal, id: unknown, ctx: ContextoLocal) {
  if (!puedeBorrarLocal(ctx)) throw new Rechazo('Solo administración o gerencia pueden borrar.', 403)
  if (col === 'articulos') throw new Rechazo('Un artículo no se borra: desactivalo.')
  // El estado va en el filtro: si se confirmó recién, no se borra.
  let pedido = getAgentSupabase().from(TABLAS[col]).delete().eq('id', String(id))
  if (col === 'ventas') pedido = pedido.is('venta_id', null)
  if (col === 'compras') pedido = pedido.in('estado', ['borrador', 'cancelado'])
  if (col === 'caja') {
    const m = await unaFila<{ tipo: string; fecha: string }>('caja', id)
    if (m.tipo !== 'cierre') await exigirCajaAbierta(m.fecha)
  }
  const { data, error } = await pedido.select('id')
  revisar(error)
  if (!data?.length) throw new Rechazo('Ya no se puede borrar.', 409)
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (beginCorsRequest(req, res)) return
  const sesion = requireStaffSession(req, res)
  if (!sesion) return
  try {
    const ctx: ContextoLocal = { rol: sesion.rol, quien: sesion.nombre, areas: await leerAreas(sesion.sub) }
    if (!puedeLocal(ctx)) throw new Rechazo('Tu usuario no puede ver esto.', 403)
    const visible = (a: Articulo) => (puedeCostos(ctx) ? a : sinCosto(a))
    const cuerpo = (req.body ?? {}) as Record<string, unknown>
    const col = (req.method === 'GET' ? req.query.col : cuerpo.col) as ColeccionLocal
    const conocida = Object.hasOwn(TABLAS, String(col))

    if (req.method === 'GET') {
      if (req.query.movimientos !== undefined) {
        const { data, error } = await getAgentSupabase().from('rm_local_movimientos').select('*').eq('articulo_id', String(req.query.movimientos)).order('id', { ascending: false }).limit(100)
        revisar(error)
        return res.status(200).json({ filas: (data || []).map((m) => ({ ...m, id: String(m.id) })) })
      }
      if (!conocida || (col === 'compras' && !puedeCostos(ctx))) throw new Rechazo('Tu usuario no puede ver esto.', 403)
      const filas = await listar(col)
      return res.status(200).json({ filas: col === 'articulos' ? (filas as Articulo[]).map(visible) : filas })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' })

    const fila = cuerpo.fila && typeof cuerpo.fila === 'object' ? (cuerpo.fila as Record<string, unknown>) : null
    switch (cuerpo.accion) {
      case 'guardar': {
        if (!conocida || !fila) throw new Rechazo('Pedido inválido.')
        const guardada = await guardar(col, fila, ctx)
        return res.status(200).json({ fila: col === 'articulos' ? visible(guardada as Articulo) : guardada })
      }
      case 'vender':
        return res.status(200).json({ fila: await vender(cuerpo, ctx, Number(sesion.sub)) })
      case 'compra': {
        const c = await unaFila<CompraLocal>('compras', cuerpo.id)
        const { estado, fecha_pedido, fecha_recibido } = regla(() => pasarCompra(c, cuerpo.destino as EstadoCompra, ctx))
        return res.status(200).json({ fila: await escribir<CompraLocal>('compras', { estado, fecha_pedido, fecha_recibido }, c) })
      }
      case 'stock':
        return res.status(200).json({ fila: visible(await ajustarStock(cuerpo, ctx)) })
      case 'caja': {
        const m = regla(() => prepararCaja(fila ?? {}, ctx))
        await exigirCajaAbierta(m.fecha)
        return res.status(200).json({ fila: await escribir('caja', m, null) })
      }
      case 'borrar':
        if (!conocida) throw new Rechazo('Pedido inválido.')
        await borrar(col, cuerpo.id, ctx)
        return res.status(200).json({ ok: true })
      default:
        throw new Rechazo('Acción desconocida.')
    }
  } catch (e) {
    if (e instanceof Rechazo) return res.status(e.codigo).json({ error: e.message })
    console.error('[local]', (e as Error).message)
    return res.status(500).json({ error: 'No se pudo completar. Probá de nuevo.' })
  }
}
