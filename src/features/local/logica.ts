import { enAlgunaArea, limitadoPorArea, type Quien } from '../concesionaria/areas'
import type { MedioPago, OrdenTaller } from '../concesionaria/tipos'

/**
 * Local de Equipamiento: artículos, presupuestos, pedidos a proveedores y caja propios. Las ventas son las de toda la app
 * (tabla ventas, origen 'equipamiento'); acá se leen junto con los presupuestos como una sola lista. La usan la pantalla, la demostración y el servidor (copia idéntica en api/_lib/local). El stock lo mueve la base
 * (supabase/011_local.sql) en la misma operación que guarda la venta o el pedido; acá está la misma cuenta para la demostración.
 */

export type Articulo = {
  id: string; codigo: string; nombre: string; categoria: string | null; marca: string | null; descripcion: string | null
  /** servicio: colocación o mano de obra, sin stock. */
  tipo: 'producto' | 'servicio'
  precio: number | null
  /** Último costo de compra. Solo lo ve quien puede ver costos. */
  costo: number | null
  stock: number; stock_minimo: number; fotos: string[]; publicado: boolean; activo: boolean; creado_en: string; version: number
}
export type ItemVenta = { id: string; articulo_id: string | null; descripcion: string; cantidad: number; precio: number }
/** Un monto negativo es una devolución. */
/** 'otro': el medio «Otro» de la venta. No es efectivo de la caja. */
export type MedioLocal = MedioPago | 'otro'
export type Cobro = { id: string; fecha: string; medio: MedioLocal; monto: number; nota: string; quien: string }
export type EstadoVenta = 'presupuesto' | 'confirmada' | 'anulada'
/** Un presupuesto del local (venta_id null) o una venta de la app. */
export type VentaLocal = {
  id: string; numero: string; estado: EstadoVenta; origen: 'local' | 'web'
  /** Número interno en la tabla ventas. */
  venta_id: number | null
  /** Condición de venta elegida: Efectivo, Cuenta Corriente, Pago mixto… */
  condicion: string | null
  /** Pagada del todo, aunque la plata haya entrado por Cuenta corriente y no por la caja del local. */
  pagada: boolean
  /** Cliente del catálogo general, que se comparte con el resto de la empresa. */
  cliente_id: number | null
  cliente_nombre: string; cliente_dni: string | null; cliente_telefono: string | null; cliente_email: string | null
  items: ItemVenta[]; descuento: number; pagos: Cobro[]
  /** Colocación en la que se usan los artículos. */
  orden_id: string | null; orden_numero: string | null
  vendedor: string | null; notas: string | null; factura_id: number | null
  /** Día en que se confirmó. */
  fecha: string | null
  creado_en: string; version: number
}
export type EstadoCompra = 'borrador' | 'pedido' | 'recibido' | 'cancelado'
export type ItemCompra = { id: string; articulo_id: string; descripcion: string; cantidad: number; costo: number }
export type CompraLocal = {
  id: string; numero: string; estado: EstadoCompra; proveedor_id: number | null; proveedor_nombre: string; items: ItemCompra[]
  notas: string | null; fecha_pedido: string | null; fecha_recibido: string | null; creado_en: string; version: number
}
export type TipoCaja = 'apertura' | 'ingreso' | 'gasto' | 'retiro' | 'cierre'
export type MovimientoCaja = { id: string; fecha: string; tipo: TipoCaja; medio: MedioLocal; monto: number; concepto: string; quien: string; creado_en: string }
export type MovimientoStock = { id: string; articulo_id: string; cantidad: number; stock: number; motivo: string; creado_en: string }

export type ColeccionesLocal = { articulos: Articulo; ventas: VentaLocal; compras: CompraLocal; caja: MovimientoCaja }
export type ColeccionLocal = keyof ColeccionesLocal
export type ContextoLocal = Quien & { quien: string; ahora?: Date }

export const MEDIOS: Record<MedioLocal, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta', cheque: 'Cheque', mercadopago: 'Mercado Pago', otro: 'Otro' }
export const ETIQUETA_VENTA: Record<EstadoVenta, string> = { presupuesto: 'Presupuesto', confirmada: 'Vendida', anulada: 'Anulada' }
export const ETIQUETA_COMPRA: Record<EstadoCompra, string> = { borrador: 'Borrador', pedido: 'Pedido', recibido: 'Recibido', cancelado: 'Cancelado' }
export const ETIQUETA_CAJA: Record<TipoCaja, string> = { apertura: 'Apertura', ingreso: 'Ingreso', gasto: 'Gasto', retiro: 'Retiro', cierre: 'Cierre' }
export const CONSUMIDOR_FINAL = 'Consumidor final'
export const CUENTA_CORRIENTE = 'Cuenta Corriente'
const CONDICIONES = ['Efectivo', 'Transferencia', 'Tarjeta', 'Cheque', CUENTA_CORRIENTE, 'Mercado Pago', 'Pago mixto', 'Otro']

// ---------- Permisos ----------
const VENDEN = ['mostrador', 'presupuestos', 'asesor-tecnico', 'caja', 'compras', 'administracion', 'gerencia']
const EXTERNOS = ['operario-diseno', 'operario-bolsa']
const esDelLocal = (q: Quien) => limitadoPorArea(q) && enAlgunaArea(q, ['equipamiento'])
/** Vender, ver el stock y usar la caja del local. */
export const puedeLocal = (q: Quien): boolean =>
  !EXTERNOS.includes(q.rol) && enAlgunaArea(q, ['equipamiento']) && (VENDEN.includes(q.rol) || esDelLocal(q))
/** Costos y pedidos a proveedores: administración, compras y quien tiene asignado el local. */
export const puedeCostos = (q: Quien): boolean => puedeLocal(q) && (['administracion', 'gerencia', 'compras'].includes(q.rol) || esDelLocal(q))
export const puedeBorrarLocal = (q: Quien): boolean => q.rol === 'administracion' || q.rol === 'gerencia'
export const sinCosto = (a: Articulo): Articulo => ({ ...a, costo: null })

// ---------- Cuentas ----------
/** Día en Argentina: el servidor corre en otra zona horaria. */
export const diaArgentina = (d = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/San_Juan', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)

const centavos = (n: number): number => Math.round(n * 100) / 100
export function cuentaVenta(v: Pick<VentaLocal, 'items' | 'descuento' | 'pagos'> & { pagada?: boolean }) {
  const subtotal = centavos(v.items.reduce((s, i) => s + i.cantidad * i.precio, 0))
  const total = Math.max(0, centavos(subtotal - v.descuento))
  const cobrado = centavos(v.pagos.reduce((s, p) => s + p.monto, 0))
  return { subtotal, total, cobrado, saldo: v.pagada ? 0 : centavos(total - cobrado) }
}
export const totalCompra = (c: Pick<CompraLocal, 'items'>): number => c.items.reduce((s, i) => s + i.cantidad * i.costo, 0)
export const faltaStock = (a: Articulo): boolean => a.activo && a.tipo === 'producto' && a.stock <= a.stock_minimo
/** Lo que conviene pedir: hasta el doble del mínimo. */
export const cantidadAPedir = (a: Articulo): number => Math.max(1, a.stock_minimo * 2 - a.stock)

/** Cuánto cambia el stock de cada artículo al pasar de una versión de la venta a otra. */
export function cambiosDeStock(antes: Pick<VentaLocal, 'estado' | 'items'> | null, despues: Pick<VentaLocal, 'estado' | 'items'>): Map<string, number> {
  const out = new Map<string, number>()
  const sumar = (v: Pick<VentaLocal, 'estado' | 'items'> | null, signo: number) => {
    if (v?.estado === 'confirmada') for (const i of v.items) if (i.articulo_id) out.set(i.articulo_id, (out.get(i.articulo_id) ?? 0) + signo * i.cantidad)
  }
  sumar(antes, 1)
  sumar(despues, -1)
  for (const [id, n] of out) if (!n) out.delete(id)
  return out
}

/** La caja es por día: suma lo cobrado en ventas y colocaciones más los movimientos cargados a mano. */
export function resumenCaja(fecha: string, movimientos: MovimientoCaja[], ventas: VentaLocal[], ordenes: OrdenTaller[]) {
  const delDia = movimientos.filter((m) => m.fecha === fecha)
  const medios = Object.fromEntries(Object.keys(MEDIOS).map((m) => [m, 0])) as Record<MedioLocal, number>
  const cobros: Array<{ id: string; texto: string; medio: MedioLocal; monto: number }> = []
  for (const v of ventas) for (const p of v.pagos) if (p.fecha === fecha) cobros.push({ id: p.id, texto: `${v.numero} · ${v.cliente_nombre}`, medio: p.medio, monto: p.monto })
  // Las colocaciones en dólares se siguen desde la orden: no se mezclan con los pesos de la caja.
  for (const o of ordenes)
    if (o.area === 'equipamiento' && o.moneda === 'ARS') for (const p of o.pagos) if (p.fecha === fecha) cobros.push({ id: p.id, texto: `${o.numero} · ${o.cliente_nombre}`, medio: p.medio, monto: p.monto })
  for (const c of cobros) medios[c.medio] += c.monto
  for (const m of delDia) if (m.tipo !== 'cierre') medios[m.medio] += m.tipo === 'gasto' || m.tipo === 'retiro' ? -m.monto : m.monto
  const cierre = delDia.find((m) => m.tipo === 'cierre')
  return {
    apertura: delDia.find((m) => m.tipo === 'apertura'), cierre, cobros, movimientos: delDia, medios,
    cobrado: cobros.reduce((s, c) => s + c.monto, 0),
    diferencia: cierre ? cierre.monto - medios.efectivo : null
  }
}

// ---------- Validación ----------
const texto = (x: unknown, max = 200): string => (typeof x === 'string' ? x.trim().slice(0, max) : '')
const textoONull = (x: unknown, max?: number): string | null => texto(x, max) || null
function numero(x: unknown, nombre: string, min = 0): number {
  const n = typeof x === 'number' ? x : NaN
  if (!Number.isFinite(n) || n < min || n > 1e12) throw new Error(`Revisá ${nombre}.`)
  return n
}
function entero(x: unknown, nombre: string, min = 0): number {
  const n = numero(x, nombre, min)
  if (!Number.isInteger(n) || n > 1e6) throw new Error(`Revisá ${nombre}: va un número entero.`)
  return n
}
const lista = (x: unknown): Record<string, unknown>[] => {
  if (!Array.isArray(x) || x.length > 200) throw new Error('Revisá los artículos.')
  return x.map((i) => (i && typeof i === 'object' ? (i as Record<string, unknown>) : {}))
}
const idDe = (x: unknown): string | null => (typeof x === 'string' && /^[\w-]{1,60}$/.test(x) ? x : null)
const idNumerico = (x: unknown): number | null => (typeof x === 'number' && Number.isInteger(x) && x > 0 ? x : null)
const exigir = (puede: boolean) => {
  if (!puede) throw new Error('Tu usuario no puede hacer esto.')
}

export type FilaNueva<T> = Partial<T>

/** Stock y costo no se escriben desde la ficha: cambian con ventas, pedidos y ajustes. Solo se cargan al crear el artículo. */
export function prepararArticulo(anterior: Articulo | null, n: FilaNueva<Articulo>, q: ContextoLocal): Partial<Articulo> {
  exigir(puedeLocal(q))
  const nombre = texto(n.nombre)
  if (!nombre) throw new Error('Falta el nombre.')
  const tipo = n.tipo === 'servicio' ? 'servicio' : 'producto'
  if (anterior && anterior.tipo !== tipo) throw new Error('Un artículo no cambia de producto a servicio: creá uno nuevo.')
  const out: Partial<Articulo> = {
    nombre, tipo, categoria: textoONull(n.categoria, 60), marca: textoONull(n.marca, 60), descripcion: textoONull(n.descripcion, 2000),
    precio: n.precio == null ? null : numero(n.precio, 'el precio'), stock_minimo: entero(n.stock_minimo ?? 0, 'el stock mínimo'),
    fotos: Array.isArray(n.fotos) ? n.fotos.filter((f): f is string => typeof f === 'string' && /^(https:\/\/|data:image\/)/.test(f)).slice(0, 12) : [],
    publicado: n.publicado === true, activo: n.activo !== false
  }
  if (out.publicado && !out.precio) throw new Error('Para mostrarlo en la web ponele precio.')
  const codigo = textoONull(n.codigo, 40)
  if (codigo) out.codigo = codigo.toUpperCase()
  if (puedeCostos(q)) out.costo = n.costo == null ? null : numero(n.costo, 'el costo')
  if (!anterior) out.stock = tipo === 'servicio' ? 0 : entero(n.stock ?? 0, 'el stock')
  return out
}

/** Presupuesto. Una vez vendido se maneja como cualquier venta de la app. */
export function prepararPresupuesto(anterior: VentaLocal | null, n: FilaNueva<VentaLocal>, q: ContextoLocal): Partial<VentaLocal> {
  exigir(puedeLocal(q))
  if (anterior && anterior.estado !== 'presupuesto') throw new Error('Ese presupuesto ya se vendió.')
  const items = lista(n.items).map((i): ItemVenta => {
    const descripcion = texto(i.descripcion)
    if (!descripcion) throw new Error('Hay un renglón sin descripción.')
    return {
      id: idDe(i.id) ?? crypto.randomUUID(), articulo_id: idDe(i.articulo_id), descripcion,
      cantidad: entero(i.cantidad, `la cantidad de ${descripcion}`, 1), precio: numero(i.precio, `el precio de ${descripcion}`)
    }
  })
  if (!items.length) throw new Error('Agregá al menos un artículo.')
  const descuento = numero(n.descuento ?? 0, 'el descuento')
  if (descuento > cuentaVenta({ items, descuento: 0, pagos: [] }).subtotal) throw new Error('El descuento es mayor que el total.')
  return {
    cliente_id: idNumerico(n.cliente_id), cliente_nombre: texto(n.cliente_nombre, 120) || CONSUMIDOR_FINAL, cliente_dni: textoONull(n.cliente_dni, 20),
    cliente_telefono: textoONull(n.cliente_telefono, 40), cliente_email: textoONull(n.cliente_email, 120), notas: textoONull(n.notas, 2000),
    items, descuento, orden_id: idDe(n.orden_id), orden_numero: textoONull(n.orden_numero, 20), vendedor: anterior?.vendedor ?? q.quien
  }
}

// ---------- Venta: la misma ventana y la misma tabla que el resto de la app ----------
export type LineaPago = { metodo: string; monto: number }
/** Lo que arma la ventana de venta de la app. */
export type VentaApp = {
  cliente_nombre: string; cliente_telefono?: string | null; cliente_email?: string | null; cliente_dni_cuit?: string | null; cliente_empresa?: string | null
  cliente_direccion?: string | null; id_cliente?: number | null; valor_total: number; metodo_pago?: string | null; estado_pago?: string | null
  fecha_venta?: string | null; observaciones?: string | null; detalle_pago?: ({ lineas?: LineaPago[] } & object) | null
}
export type ItemApp = {
  id_articulo_local?: string | null; codigo_articulo?: string | null; descripcion: string; cantidad: number; precio_unitario: number
  /** En pesos, sobre todo el renglón. */
  descuento?: number | null
  observaciones?: string | null
}

/** Controla lo que manda la ventana y rehace el total: el servidor no confía en las cuentas del navegador. */
export function prepararVentaApp(v: Record<string, unknown>, renglones: unknown, cobrado: unknown, q: ContextoLocal) {
  exigir(puedeLocal(q))
  const items = lista(renglones).map((i): Required<ItemApp> => {
    const descripcion = texto(i.descripcion, 500)
    if (!descripcion) throw new Error('Hay un renglón sin descripción.')
    const cantidad = numero(i.cantidad, `la cantidad de ${descripcion}`, 0.001)
    const precio_unitario = numero(i.precio_unitario, `el precio de ${descripcion}`)
    const descuento = numero(i.descuento ?? 0, `el descuento de ${descripcion}`)
    if (descuento > centavos(cantidad * precio_unitario)) throw new Error(`El descuento de ${descripcion} es mayor que su precio.`)
    return { id_articulo_local: idDe(i.id_articulo_local), codigo_articulo: textoONull(i.codigo_articulo, 100), descripcion, cantidad, precio_unitario, descuento, observaciones: textoONull(i.observaciones, 500) }
  })
  if (!items.length) throw new Error('Agregá al menos un artículo.')
  const metodo_pago = texto(v.metodo_pago)
  if (!CONDICIONES.includes(metodo_pago)) throw new Error('Elegí la condición de venta.')
  const valor_total = centavos(items.reduce((s, i) => s + centavos(i.cantidad * i.precio_unitario - (i.descuento ?? 0)), 0))
  const parcial = v.estado_pago === 'Parcial' && metodo_pago !== CUENTA_CORRIENTE
  const monto = parcial ? numero(cobrado, 'el monto que se cobra ahora', 0.01) : null
  if (monto !== null && monto >= valor_total) throw new Error('El cobro parcial tiene que ser menor que el total.')
  const detalle = v.detalle_pago && typeof v.detalle_pago === 'object' && JSON.stringify(v.detalle_pago).length < 5000 ? (v.detalle_pago as VentaApp['detalle_pago']) : null
  return {
    items, cobrado: monto,
    venta: {
      cliente_nombre: texto(v.cliente_nombre, 200) || CONSUMIDOR_FINAL, cliente_telefono: textoONull(v.cliente_telefono, 50), cliente_email: textoONull(v.cliente_email, 200),
      cliente_dni_cuit: textoONull(v.cliente_dni_cuit, 50), cliente_empresa: textoONull(v.cliente_empresa, 200), cliente_direccion: textoONull(v.cliente_direccion, 500),
      id_cliente: idNumerico(v.id_cliente), valor_total, metodo_pago, estado_pago: parcial ? 'Parcial' : v.estado_pago === 'Pagado' && metodo_pago !== CUENTA_CORRIENTE ? 'Pagado' : 'Pendiente',
      fecha_venta: diaArgentina(q.ahora), observaciones: textoONull(v.observaciones, 5000), detalle_pago: detalle
    }
  }
}

const medioDe = (metodo: string): MedioLocal =>
  metodo === 'Depósito' ? 'transferencia' : ((Object.keys(MEDIOS) as MedioLocal[]).find((m) => MEDIOS[m] === metodo) ?? 'otro')
/** Reparte lo cobrado entre los medios. El pago mixto llena sus líneas en orden. La misma cuenta que hace la base. */
export function repartirCobro(metodo: string, monto: number, lineas: LineaPago[] = []): Array<{ medio: MedioLocal; monto: number }> {
  if (metodo === CUENTA_CORRIENTE) return []
  const out: Array<{ medio: MedioLocal; monto: number }> = []
  let resta = monto
  for (const l of metodo === 'Pago mixto' ? lineas : []) {
    const parte = centavos(Math.min(l.monto, resta))
    if (parte > 0) out.push({ medio: medioDe(l.metodo), monto: parte })
    resta = centavos(resta - Math.max(0, parte))
  }
  return resta > 0 ? [...out, { medio: medioDe(metodo), monto: resta }] : out
}

/** Una venta de la app como la muestra el local. Los montos de la base llegan como texto o número. */
export type FilaVentaApp = {
  id: number; numero_venta: string; estado_pago: string; metodo_pago: string | null; fecha_venta: string; created_at: string; id_cliente: number | null
  cliente_nombre: string; cliente_dni_cuit: string | null; cliente_telefono: string | null; cliente_email: string | null; nombre_vendedor: string | null; observaciones: string | null
  ventas_items: Array<{ id: number; id_articulo_local: string | null; descripcion: string; cantidad: number | string; precio_unitario: number | string; descuento: number | string | null }>
  rm_local_cobros: Array<{ id: number; fecha: string; medio: MedioLocal; monto: number | string; quien: string }>
  facturas_venta: Array<{ id: number; tipo_comprobante: string | null; estado: string | null }>
  rm_local_presupuestos: Array<{ origen: 'local' | 'web'; orden_id: string | null; orden_numero: string | null }>
}
export function aVentaLocal(f: FilaVentaApp): VentaLocal {
  const pre = f.rm_local_presupuestos[0]
  const porId = (a: { id: number }, b: { id: number }) => a.id - b.id
  return {
    id: String(f.id), venta_id: f.id, numero: f.numero_venta, estado: f.estado_pago === 'Cancelado' ? 'anulada' : 'confirmada', origen: pre?.origen ?? 'local',
    condicion: f.metodo_pago, pagada: f.estado_pago === 'Pagado',
    cliente_id: f.id_cliente, cliente_nombre: f.cliente_nombre, cliente_dni: f.cliente_dni_cuit, cliente_telefono: f.cliente_telefono, cliente_email: f.cliente_email,
    items: [...f.ventas_items].sort(porId).map((i) => ({ id: String(i.id), articulo_id: i.id_articulo_local, descripcion: i.descripcion, cantidad: Number(i.cantidad), precio: Number(i.precio_unitario) })),
    descuento: centavos(f.ventas_items.reduce((s, i) => s + Number(i.descuento ?? 0), 0)),
    pagos: [...f.rm_local_cobros].sort(porId).map((c) => ({ id: String(c.id), fecha: c.fecha, medio: c.medio, monto: Number(c.monto), nota: '', quien: c.quien })),
    orden_id: pre?.orden_id ?? null, orden_numero: pre?.orden_numero ?? null, vendedor: f.nombre_vendedor, notas: f.observaciones,
    factura_id: f.facturas_venta.filter((x) => x.tipo_comprobante?.startsWith('Factura') && x.estado !== 'Anulada').sort(porId).pop()?.id ?? null,
    fecha: f.fecha_venta, creado_en: f.created_at, version: 1
  }
}

// ---------- Cobrar y anular en la demostración. Con la base lo hacen las funciones de venta de la app. ----------
export type CobroNuevo = { medio: MedioLocal; monto: number; nota?: string }
function cobro(c: CobroNuevo, q: ContextoLocal): Cobro {
  if (!Object.hasOwn(MEDIOS, String(c?.medio))) throw new Error('Elegí el medio de pago.')
  return { id: crypto.randomUUID(), fecha: diaArgentina(q.ahora), medio: c.medio, monto: numero(c.monto, 'el monto', 0.01), nota: texto(c.nota), quien: q.quien }
}
function controlarCobro(v: VentaLocal): VentaLocal {
  if (cuentaVenta(v).saldo < 0) throw new Error('El cobro es mayor que lo que falta pagar.')
  return v
}

export function cobrarVenta(v: VentaLocal, c: CobroNuevo, q: ContextoLocal): VentaLocal {
  exigir(puedeLocal(q))
  if (v.estado !== 'confirmada') throw new Error('Solo se cobra una venta confirmada.')
  const out = controlarCobro({ ...v, pagos: [...v.pagos, cobro(c, q)] })
  return { ...out, pagada: cuentaVenta(out).saldo === 0 }
}

/** El stock vuelve y lo cobrado sale de la caja de hoy, por el mismo medio. Los cobros originales quedan como están. */
export function anularVenta(v: VentaLocal, q: ContextoLocal): VentaLocal {
  exigir(puedeLocal(q))
  if (v.estado !== 'confirmada') throw new Error('Solo se anula una venta confirmada.')
  const porMedio = new Map<MedioLocal, number>()
  for (const p of v.pagos) porMedio.set(p.medio, (porMedio.get(p.medio) ?? 0) + p.monto)
  const devoluciones = [...porMedio].filter(([, monto]) => monto > 0)
    .map(([medio, monto]): Cobro => ({ id: crypto.randomUUID(), fecha: diaArgentina(q.ahora), medio, monto: -monto, nota: 'Devolución por anulación', quien: q.quien }))
  return { ...v, estado: 'anulada', pagada: false, pagos: [...v.pagos, ...devoluciones] }
}

export function prepararCompra(anterior: CompraLocal | null, n: FilaNueva<CompraLocal>, q: ContextoLocal): Partial<CompraLocal> {
  exigir(puedeCostos(q))
  if (anterior && (anterior.estado === 'recibido' || anterior.estado === 'cancelado')) throw new Error('Ese pedido ya está cerrado.')
  const proveedor = texto(n.proveedor_nombre, 120)
  if (!proveedor) throw new Error('Falta el proveedor.')
  const items = lista(n.items).map((i): ItemCompra => {
    const descripcion = texto(i.descripcion)
    const articulo = idDe(i.articulo_id)
    if (!articulo) throw new Error('Cada renglón tiene que ser un artículo del stock.')
    return { id: idDe(i.id) ?? crypto.randomUUID(), articulo_id: articulo, descripcion, cantidad: entero(i.cantidad, `la cantidad de ${descripcion}`, 1), costo: numero(i.costo ?? 0, `el costo de ${descripcion}`) }
  })
  if (!items.length) throw new Error('Agregá al menos un artículo.')
  if (new Set(items.map((i) => i.articulo_id)).size !== items.length) throw new Error('Hay un artículo repetido.')
  return { proveedor_id: idNumerico(n.proveedor_id), proveedor_nombre: proveedor, items, notas: textoONull(n.notas, 2000) }
}

const PASOS_COMPRA: Record<EstadoCompra, EstadoCompra[]> = { borrador: ['pedido', 'cancelado'], pedido: ['recibido', 'cancelado'], recibido: [], cancelado: [] }
export const proximosCompra = (e: EstadoCompra): EstadoCompra[] => PASOS_COMPRA[e]
export function pasarCompra(c: CompraLocal, destino: EstadoCompra, q: ContextoLocal): CompraLocal {
  exigir(puedeCostos(q))
  if (!PASOS_COMPRA[c.estado].includes(destino)) throw new Error('Ese pedido ya cambió de estado.')
  const dia = diaArgentina(q.ahora)
  return { ...c, estado: destino, fecha_pedido: destino === 'pedido' ? dia : c.fecha_pedido, fecha_recibido: destino === 'recibido' ? dia : c.fecha_recibido }
}

export function prepararCaja(n: FilaNueva<MovimientoCaja>, q: ContextoLocal): Omit<MovimientoCaja, 'id' | 'creado_en'> {
  exigir(puedeLocal(q))
  const tipo = n.tipo as TipoCaja
  if (!Object.hasOwn(ETIQUETA_CAJA, String(tipo))) throw new Error('Elegí el tipo de movimiento.')
  // El fondo y el arqueo son siempre plata contada.
  const medio: MedioLocal = tipo === 'apertura' || tipo === 'cierre' ? 'efectivo' : (n.medio ?? 'efectivo')
  if (!Object.hasOwn(MEDIOS, String(medio))) throw new Error('Elegí el medio de pago.')
  const dia = diaArgentina(q.ahora)
  const fecha = typeof n.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(n.fecha) ? n.fecha : dia
  if (fecha > dia) throw new Error('La fecha no puede ser futura.')
  const concepto = texto(n.concepto) || (tipo === 'apertura' || tipo === 'cierre' ? ETIQUETA_CAJA[tipo] : '')
  if (!concepto) throw new Error('Falta el detalle.')
  return { fecha, tipo, medio, concepto, quien: q.quien, monto: numero(n.monto, 'el monto', tipo === 'apertura' || tipo === 'cierre' ? 0 : 0.01) }
}
export const CAJA_CERRADA = 'La caja de ese día ya está cerrada. Administración puede reabrirla.'

// ---------- Tienda web ----------
/** Lo único que sale a la web: sin costo ni cantidad en stock. */
export type ArticuloPublico = Pick<Articulo, 'id' | 'nombre' | 'categoria' | 'marca' | 'descripcion' | 'tipo' | 'precio' | 'fotos'> & { hay: boolean }
export const aPublicoArticulo = (a: Articulo): ArticuloPublico => ({
  id: a.id, nombre: a.nombre, categoria: a.categoria, marca: a.marca, descripcion: a.descripcion, tipo: a.tipo, precio: a.precio, fotos: a.fotos,
  hay: a.tipo === 'servicio' || a.stock > 0
})
export const visibleEnTienda = (a: Pick<Articulo, 'activo' | 'publicado' | 'precio'>): boolean => a.activo && a.publicado && !!a.precio

/** Pedido desde la web: entra como presupuesto, con los precios de la base y no los que mande el navegador. */
export function itemsPedidoWeb(pedidos: unknown, articulos: Articulo[]): ItemVenta[] {
  const cantidades = new Map<string, number>()
  for (const p of lista(pedidos).slice(0, 50)) {
    const id = idDe(p.id)
    if (id) cantidades.set(id, Math.min(99, (cantidades.get(id) ?? 0) + entero(p.cantidad, 'la cantidad', 1)))
  }
  const items = articulos.filter((a) => visibleEnTienda(a) && cantidades.has(a.id))
    .map((a): ItemVenta => ({ id: crypto.randomUUID(), articulo_id: a.id, descripcion: a.nombre, cantidad: cantidades.get(a.id)!, precio: a.precio! }))
  if (!items.length) throw new Error('Los artículos elegidos ya no están disponibles.')
  return items
}

// ---------- Vacíos ----------
export const articuloVacio = (): Omit<Articulo, 'id' | 'codigo' | 'creado_en' | 'version'> => ({
  nombre: '', categoria: null, marca: null, descripcion: null, tipo: 'producto', precio: null, costo: null, stock: 0, stock_minimo: 0, fotos: [], publicado: false, activo: true
})
export const ventaVacia = (): Omit<VentaLocal, 'id' | 'numero' | 'creado_en' | 'version'> => ({
  estado: 'presupuesto', origen: 'local', venta_id: null, condicion: null, pagada: false, cliente_id: null, cliente_nombre: '', cliente_dni: null, cliente_telefono: null, cliente_email: null,
  items: [], descuento: 0, pagos: [], orden_id: null, orden_numero: null, vendedor: null, notas: null, factura_id: null, fecha: null
})
export const compraVacia = (): Omit<CompraLocal, 'id' | 'numero' | 'creado_en' | 'version'> => ({
  estado: 'borrador', proveedor_id: null, proveedor_nombre: '', items: [], notas: null, fecha_pedido: null, fecha_recibido: null
})
