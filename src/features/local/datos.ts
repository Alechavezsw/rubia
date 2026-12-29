import { useCallback, useEffect, useState } from 'react'
import { avisar, EVENTO, MODO_DEMO, pedir, useSesion, type Sesion } from '../concesionaria/almacen'
import type { AreaId } from '../concesionaria/areas'
import { nuevoId } from '../concesionaria/logica'
import {
  anularVenta, aPublicoArticulo, articuloVacio, CAJA_CERRADA, cambiosDeStock, cobrarVenta, compraVacia, diaArgentina, itemsPedidoWeb, MEDIOS, pasarCompra,
  prepararArticulo, prepararCaja, prepararCompra, prepararPresupuesto, prepararVentaApp, puedeBorrarLocal, puedeCostos, puedeLocal, repartirCobro, sinCosto, ventaVacia, visibleEnTienda,
  type Articulo, type ArticuloPublico, type CobroNuevo, type ColeccionesLocal, type ColeccionLocal, type CompraLocal, type EstadoCompra, type ItemApp, type MovimientoCaja,
  type MovimientoStock, type VentaApp, type VentaLocal
} from './logica'

/** Datos del local: con Supabase pasan por /api/local; sin él, la demostración los guarda en este navegador. */
const API = '/api/local'
const API_PUBLICA = '/api/concesionaria-publico'
const CLAVE = (c: string) => `rubia:demo:local-${c}`

// ---------- Demostración ----------
const leerD = <T,>(c: string): T[] => JSON.parse(localStorage.getItem(CLAVE(c)) ?? '[]')
function escribirD(c: string, filas: unknown[]) {
  try {
    localStorage.setItem(CLAVE(c), JSON.stringify(filas))
  } catch {
    throw new Error('El navegador no tiene más lugar para la demostración. Con la base conectada este límite no existe.')
  }
}
const nueva = () => ({ id: nuevoId(), creado_en: new Date().toISOString(), version: 1 })
function numero(prefijo: string, usados: string[]) {
  const n = Math.max(0, ...usados.map((x) => (x.startsWith(prefijo) ? Number(x.slice(prefijo.length)) || 0 : 0)))
  return `${prefijo}${String(n + 1).padStart(4, '0')}`
}
/** Lo que en la base hacen los triggers: cambia el stock, no lo deja negativo y anota el movimiento. */
function moverStock(cambios: Map<string, number>, motivo: string, costos = new Map<string, number>()) {
  const movimientos: MovimientoStock[] = []
  const articulos = leerD<Articulo>('articulos').map((a) => {
    const n = cambios.get(a.id)
    if (!n || a.tipo !== 'producto') return a
    const stock = a.stock + n
    if (stock < 0) throw new Error('No alcanza el stock de alguno de los artículos.')
    movimientos.push({ id: nuevoId(), articulo_id: a.id, cantidad: n, stock, motivo, creado_en: new Date().toISOString() })
    return { ...a, stock, costo: costos.get(a.id) || a.costo, version: costos.size ? a.version + 1 : a.version }
  })
  if (!movimientos.length) return
  escribirD('articulos', articulos)
  escribirD('movimientos', [...movimientos, ...leerD('movimientos')])
}
function buscarD<T extends { id: string; version: number }>(col: ColeccionLocal, id: string | undefined, version?: number): T {
  const a = leerD<T>(col).find((x) => x.id === id)
  if (!a) throw new Error('Ese registro ya no existe.')
  if (version !== undefined && a.version !== version) throw new Error('Otra persona lo cambió recién. Volvé a abrirlo.')
  return a
}
function ponerD<T extends { id: string; version: number }>(col: ColeccionLocal, fila: T, anterior: T | null): T {
  const out = anterior ? { ...fila, version: anterior.version + 1 } : fila
  const filas = leerD<T>(col)
  escribirD(col, anterior ? filas.map((x) => (x.id === out.id ? out : x)) : [out, ...filas])
  return out
}
function cajaAbiertaD(fecha: string) {
  if (leerD<MovimientoCaja>('caja').some((m) => m.fecha === fecha && m.tipo === 'cierre')) throw new Error(CAJA_CERRADA)
}
function ventaD(v: VentaLocal, anterior: VentaLocal | null): VentaLocal {
  if (v.pagos.length !== (anterior?.pagos.length ?? 0)) cajaAbiertaD(diaArgentina())
  moverStock(cambiosDeStock(anterior, v), `${v.estado === 'anulada' ? 'Anulación' : 'Venta'} ${v.numero}`)
  return ponerD('ventas', v, anterior)
}
const nuevaVentaD = (datos: Partial<VentaLocal>): VentaLocal => ({ ...ventaVacia(), ...nueva(), numero: numero('PR-', leerD<VentaLocal>('ventas').map((x) => x.numero)), ...datos })

// ---------- Operaciones ----------
/** Con la base pide al servidor; en la demostración hace la misma cuenta acá. */
async function hacer<T>(cuerpo: Record<string, unknown>, demo: () => T): Promise<T> {
  const out = MODO_DEMO ? demo() : (await pedir<{ fila: T }>(API, cuerpo)).fila
  avisar()
  return out
}
type Fila<T> = Partial<T> & { id?: string; version?: number }

export async function leerLocal<C extends ColeccionLocal>(col: C, s: Sesion): Promise<ColeccionesLocal[C][]> {
  if (!MODO_DEMO) return (await pedir<{ filas: ColeccionesLocal[C][] }>(`${API}?col=${col}`)).filas
  if (!puedeLocal(s) || (col === 'compras' && !puedeCostos(s))) throw new Error('Tu usuario no puede ver esto.')
  const filas = leerD<ColeccionesLocal[C]>(col)
  return col === 'articulos' && !puedeCostos(s) ? ((filas as Articulo[]).map(sinCosto) as ColeccionesLocal[C][]) : filas
}
export const leerMovimientos = async (id: string): Promise<MovimientoStock[]> =>
  MODO_DEMO ? leerD<MovimientoStock>('movimientos').filter((m) => m.articulo_id === id)
    : (await pedir<{ filas: MovimientoStock[] }>(`${API}?movimientos=${encodeURIComponent(id)}`)).filas

export const guardarArticulo = (fila: Fila<Articulo>, s: Sesion) =>
  hacer({ accion: 'guardar', col: 'articulos', fila }, () => {
    const a = fila.id ? buscarD<Articulo>('articulos', fila.id, fila.version) : null
    const datos = prepararArticulo(a, fila, s)
    const todos = leerD<Articulo>('articulos')
    if (datos.codigo && todos.some((x) => x.codigo === datos.codigo && x.id !== fila.id)) throw new Error('Ya hay un artículo con ese código.')
    if (a) return ponerD('articulos', { ...a, ...datos }, a)
    const stock = datos.stock ?? 0
    const out = ponerD<Articulo>('articulos', { ...articuloVacio(), ...nueva(), codigo: numero('EQ-', todos.map((x) => x.codigo)), ...datos, stock: 0 }, null)
    moverStock(new Map([[out.id, stock]]), 'Carga inicial')
    return { ...out, stock }
  })
export const guardarPresupuesto = (fila: Fila<VentaLocal>, s: Sesion) =>
  hacer({ accion: 'guardar', col: 'ventas', fila }, () => {
    const a = fila.id ? buscarD<VentaLocal>('ventas', fila.id, fila.version) : null
    const datos = prepararPresupuesto(a, fila, s)
    return ponerD('ventas', a ? { ...a, ...datos } : nuevaVentaD(datos), a)
  })

export type VentaDelLocal = { venta: VentaApp; items: ItemApp[]; cobrado?: number; presupuesto_id?: string }
/** Guarda lo que arma la ventana de venta de la app. Devuelve lo mismo que `apiService.crearVentaConItems`. */
export const vender = (x: VentaDelLocal, s: Sesion) =>
  hacer<{ id: number; numero_venta: string }>({ accion: 'vender', ...x }, () => {
    const { venta, items, cobrado } = prepararVentaApp(x.venta, x.items, x.cobrado, s)
    const filas = leerD<VentaLocal>('ventas')
    const pre = x.presupuesto_id ? buscarD<VentaLocal>('ventas', x.presupuesto_id) : null
    if (pre && pre.estado !== 'presupuesto') throw new Error('Ese presupuesto ya se vendió o se borró.')
    const entra = venta.estado_pago === 'Pendiente' ? 0 : (cobrado ?? venta.valor_total)
    const venta_id = Math.max(0, ...filas.map((v) => v.venta_id ?? 0)) + 1
    const v: VentaLocal = {
      ...ventaVacia(), ...nueva(), numero: numero('VENT-', filas.map((f) => f.numero)), venta_id, estado: 'confirmada', origen: pre?.origen ?? 'local', condicion: venta.metodo_pago,
      pagada: venta.estado_pago === 'Pagado', cliente_id: venta.id_cliente, cliente_nombre: venta.cliente_nombre, cliente_dni: venta.cliente_dni_cuit, cliente_telefono: venta.cliente_telefono,
      cliente_email: venta.cliente_email, notas: venta.observaciones, vendedor: s.quien, fecha: venta.fecha_venta, orden_id: pre?.orden_id ?? null, orden_numero: pre?.orden_numero ?? null,
      items: items.map((i) => ({ id: nuevoId(), articulo_id: i.id_articulo_local, descripcion: i.descripcion, cantidad: i.cantidad, precio: i.precio_unitario })),
      descuento: items.reduce((t, i) => t + (i.descuento ?? 0), 0),
      pagos: repartirCobro(venta.metodo_pago, entra, venta.detalle_pago?.lineas).map((c) => ({ ...c, id: nuevoId(), fecha: venta.fecha_venta, nota: '', quien: s.quien }))
    }
    ventaD(v, null)
    if (pre) escribirD('ventas', leerD<VentaLocal>('ventas').filter((f) => f.id !== pre.id))
    return { id: venta_id, numero_venta: v.numero }
  })

const cambiarD = (id: string, f: (v: VentaLocal) => VentaLocal) => {
  const v = buscarD<VentaLocal>('ventas', id)
  ventaD(f(v), v)
}
/** Cobrar y anular pasan por las funciones de venta de la app: la base ajusta sola el stock y la caja del local. */
async function conApi(f: (api: typeof import('../../services/api').default) => Promise<{ success: boolean; error?: string }>) {
  const r = await f((await import('../../services/api')).default)
  if (!r.success) throw new Error(r.error || 'No se pudo completar. Probá de nuevo.')
}
export async function cobrar(v: VentaLocal, c: CobroNuevo, s: Sesion) {
  if (MODO_DEMO) cambiarD(v.id, (x) => cobrarVenta(x, c, s))
  else await conApi((api) => api.registrarCobroVenta({ id_venta: v.venta_id!, monto: c.monto, metodo_pago: MEDIOS[c.medio], usuario_nombre: s.quien, observaciones: 'Cobro en el local de equipamiento' }))
  avisar()
}
export async function anular(v: VentaLocal, motivo: string, s: Sesion) {
  if (MODO_DEMO) cambiarD(v.id, (x) => anularVenta(x, s))
  else await conApi((api) => api.anularVentaConMotivo(v.venta_id!, motivo))
  avisar()
}

export const guardarCompra = (fila: Fila<CompraLocal>, s: Sesion) =>
  hacer({ accion: 'guardar', col: 'compras', fila }, () => {
    const a = fila.id ? buscarD<CompraLocal>('compras', fila.id, fila.version) : null
    const datos = prepararCompra(a, fila, s)
    return ponerD<CompraLocal>('compras', a ? { ...a, ...datos } : { ...compraVacia(), ...nueva(), numero: numero('LP-', leerD<CompraLocal>('compras').map((x) => x.numero)), ...datos }, a)
  })
export const pasarPedido = (id: string, destino: EstadoCompra, s: Sesion) =>
  hacer({ accion: 'compra', id, destino }, () => {
    const c = buscarD<CompraLocal>('compras', id)
    const out = pasarCompra(c, destino, s)
    if (destino === 'recibido') moverStock(new Map(c.items.map((i) => [i.articulo_id, i.cantidad])), `Pedido ${c.numero}`, new Map(c.items.map((i) => [i.articulo_id, i.costo])))
    return ponerD('compras', out, c)
  })
export const ajustarStock = (a: Articulo, stock: number, motivo: string, s: Sesion) =>
  hacer({ accion: 'stock', id: a.id, desde: a.stock, stock, motivo }, () => {
    if (!motivo.trim()) throw new Error('Contá por qué cambia el stock.')
    if (buscarD<Articulo>('articulos', a.id).stock !== a.stock) throw new Error('El stock cambió recién. Volvé a abrirlo.')
    moverStock(new Map([[a.id, stock - a.stock]]), `${motivo.trim()} (${s.quien})`)
    return { ...a, stock }
  })
export const anotarCaja = (fila: Partial<MovimientoCaja>, s: Sesion) =>
  hacer({ accion: 'caja', fila }, () => {
    const m = prepararCaja(fila, s)
    cajaAbiertaD(m.fecha)
    const filas = leerD<MovimientoCaja>('caja')
    if (m.tipo === 'apertura' && filas.some((x) => x.fecha === m.fecha && x.tipo === 'apertura')) throw new Error('La caja de ese día ya tiene ese movimiento.')
    const out: MovimientoCaja = { ...m, id: nuevoId(), creado_en: new Date().toISOString() }
    escribirD('caja', [out, ...filas])
    return out
  })
export const borrarLocal = (col: 'ventas' | 'compras' | 'caja', id: string, s: Sesion) =>
  hacer<unknown>({ accion: 'borrar', col, id }, () => {
    if (!puedeBorrarLocal(s)) throw new Error('Solo administración o gerencia pueden borrar.')
    const filas = leerD<{ id: string; estado?: string; tipo?: string; fecha?: string }>(col)
    const f = filas.find((x) => x.id === id)
    if (!f || (col === 'ventas' && f.estado !== 'presupuesto') || (col === 'compras' && f.estado !== 'borrador' && f.estado !== 'cancelado')) throw new Error('Ya no se puede borrar.')
    if (col === 'caja' && f.tipo !== 'cierre') cajaAbiertaD(f.fecha!)
    escribirD(col, filas.filter((x) => x.id !== id))
  })

export function useLocal<C extends ColeccionLocal>(col: C, activo = true) {
  const { rol, quien, areas } = useSesion()
  const clave = areas?.join() ?? ''
  const [estado, setEstado] = useState<{ filas: ColeccionesLocal[C][]; cargando: boolean; error: string }>({ filas: [], cargando: activo, error: '' })
  const recargar = useCallback(async () => {
    if (!activo) return
    try {
      setEstado({ filas: await leerLocal(col, { rol, quien, areas: clave ? (clave.split(',') as AreaId[]) : undefined }), cargando: false, error: '' })
    } catch (e) {
      setEstado((x) => ({ ...x, cargando: false, error: (e as Error).message }))
    }
  }, [col, rol, quien, clave, activo])
  useEffect(() => {
    void recargar()
    const alVolver = () => document.visibilityState === 'visible' && void recargar()
    window.addEventListener(EVENTO, recargar)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener(EVENTO, recargar)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [recargar])
  return estado
}

// ---------- Tienda web ----------
export const leerTienda = async (): Promise<ArticuloPublico[]> =>
  MODO_DEMO ? leerD<Articulo>('articulos').filter(visibleEnTienda).map(aPublicoArticulo) : (await pedir<{ articulos: ArticuloPublico[] }>(`${API_PUBLICA}?tienda=1`)).articulos

export type PedidoTienda = { nombre: string; telefono: string; email: string; mensaje: string; sitio: string; items: Array<{ id: string; cantidad: number }> }
/** Deja el pedido como presupuesto del local y devuelve su número. */
export async function enviarPedidoTienda(p: PedidoTienda): Promise<string> {
  if (!MODO_DEMO) return (await pedir<{ numero?: string }>(API_PUBLICA, { tipo: 'pedido_local', ...p })).numero ?? ''
  const v = nuevaVentaD({ origen: 'web', cliente_nombre: p.nombre, cliente_telefono: p.telefono, cliente_email: p.email || null, notas: p.mensaje || null, items: itemsPedidoWeb(p.items, leerD('articulos')) })
  ponerD('ventas', v, null)
  avisar()
  return v.numero
}
