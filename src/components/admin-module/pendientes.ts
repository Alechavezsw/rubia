import { alertasVehiculo, DIAS_STOCK_QUIETO, diasEnStock, hoy, nombreVehiculo } from '../../features/concesionaria/logica'
import { ordenActiva, ordenAtrasada } from '../../features/concesionaria/taller'
import type { Colecciones } from '../../features/concesionaria/tipos'
import type { VentaLocal } from '../../features/local/logica'

export type DatosInicio = { [C in keyof Colecciones]: Colecciones[C][] } & { ventasLocal?: VentaLocal[] }
export type KpisTablero = { fichasActivas: number; urgentes: number; atrasadas: number; pedidosPendientes: number }
export type Pendiente = { id: string; cantidad: number; texto: string; detalle: string; ruta: string; urgente: boolean }

const dia = (f: string | null) => f?.slice(0, 10) ?? ''

/** Lo que espera una acción de alguien, con lo vencido primero. Solo aparece lo que tiene al menos un caso. */
export function pendientesInicio(d: DatosInicio, k: KpisTablero | undefined, hoyISO = hoy()): Pendiente[] {
  const out: Pendiente[] = []
  const agregar = <T extends { id: string }>(
    id: string, filas: T[], uno: string, varios: string, detalle: (x: T) => string, ruta: string, urgente = false, conFicha = true
  ) => {
    if (!filas.length) return
    const resto = filas.length - 1
    out.push({
      id, cantidad: filas.length, urgente, texto: filas.length === 1 ? uno : varios,
      detalle: detalle(filas[0]) + (resto ? ` y ${resto} más` : ''),
      ruta: conFicha && !resto ? `${ruta}?id=${encodeURIComponent(filas[0].id)}` : ruta
    })
  }
  /** Taller y Equipamiento tienen cada uno su tablero. */
  const ordenes = (id: string, filtro: (o: DatosInicio['ordenes'][number]) => boolean, uno: (donde: string) => string, varios: (donde: string) => string, urgente = false) => {
    const detalle = (o: DatosInicio['ordenes'][number]) => `${auto(o)}, de ${o.cliente_nombre || 'stock'}`
    const filas = d.ordenes.filter(filtro)
    agregar(id, filas.filter((o) => o.area !== 'equipamiento'), uno('taller'), varios('taller'), detalle, '/taller', urgente)
    agregar(`${id}-equipamiento`, filas.filter((o) => o.area === 'equipamiento'), uno('equipamiento'), varios('equipamiento'), detalle, '/equipamiento/colocaciones', urgente)
  }
  const auto = (o: { marca: string; modelo: string }) => `${o.marca} ${o.modelo}`.trim()

  agregar('reservas', d.operaciones.filter((o) => o.estado === 'reservada' && !!o.reserva_vence && dia(o.reserva_vence) < hoyISO),
    'reserva vencida', 'reservas vencidas', (o) => `${o.cliente_nombre}, ${o.vehiculo_desc}`, '/operaciones', true)
  const en = (donde: string) => (donde === 'taller' ? 'el taller' : donde)
  ordenes('ordenes', (o) => ordenAtrasada(o, hoyISO), (x) => `auto atrasado en ${en(x)}`, (x) => `autos atrasados en ${en(x)}`, true)
  agregar('tramites', d.tramites.filter((t) => t.estado !== 'listo' && (t.estado === 'observado' || (!!t.vence && dia(t.vence) < hoyISO))),
    'trámite vencido u observado', 'trámites vencidos u observados', (t) => t.vehiculo_desc, '/gestoria', true)
  agregar('citas', d.agenda.filter((e) => e.estado === 'pendiente' && dia(e.fecha) < hoyISO),
    'cita pasada sin cerrar', 'citas pasadas sin cerrar', (e) => e.cliente, '/agenda', true, false)
  if (k?.atrasadas) out.push({ id: 'fichas', cantidad: k.atrasadas, urgente: true, texto: k.atrasadas === 1 ? 'ficha atrasada' : 'fichas atrasadas', detalle: 'En el tablero de preparación', ruta: '/tablero' })
  agregar('consultas', d.consultas.filter((c) => c.estado === 'nueva'),
    'consulta sin responder', 'consultas sin responder', (c) => (c.vehiculo_desc ? `${c.nombre}, por ${c.vehiculo_desc}` : c.nombre), '/consultas')
  agregar('pedidos-web', (d.ventasLocal ?? []).filter((v) => v.origen === 'web' && v.estado === 'presupuesto'),
    'pedido de la tienda web', 'pedidos de la tienda web', (v) => v.cliente_nombre, '/equipamiento/ventas')
  agregar('seguimiento', d.consultas.filter((c) => (c.estado === 'contactada' || c.estado === 'interesado') && !!c.proximo_contacto && dia(c.proximo_contacto) <= hoyISO),
    'interesado para volver a llamar', 'interesados para volver a llamar', (c) => c.nombre, '/consultas')
  agregar('tasaciones', d.tasaciones.filter((t) => t.estado === 'nueva'),
    'usado para tasar', 'usados para tasar', (t) => `${auto(t)}, de ${t.nombre}`, '/tasaciones')
  ordenes('turnos', (o) => o.estado === 'turno', (x) => `turno de ${x} para confirmar`, (x) => `turnos de ${x} para confirmar`)
  ordenes('listos', (o) => o.estado === 'listo', (x) => `auto de ${x} listo para entregar`, (x) => `autos de ${x} listos para entregar`)
  if (k?.urgentes) out.push({ id: 'urgentes', cantidad: k.urgentes, urgente: false, texto: k.urgentes === 1 ? 'ficha con prioridad alta' : 'fichas con prioridad alta', detalle: 'En el tablero de preparación', ruta: '/tablero' })
  if (k?.pedidosPendientes) out.push({ id: 'pedidos', cantidad: k.pedidosPendientes, urgente: false, texto: k.pedidosPendientes === 1 ? 'pedido de compra pendiente' : 'pedidos de compra pendientes', detalle: 'En Compras', ruta: '/compras/pedidos' })
  const enVenta = d.vehiculos.filter((v) => v.estado !== 'vendido' && v.estado !== 'baja')
  agregar('quietos', enVenta.filter((v) => (diasEnStock(v, hoyISO) ?? 0) >= DIAS_STOCK_QUIETO),
    `auto con más de ${DIAS_STOCK_QUIETO} días en el salón`, `autos con más de ${DIAS_STOCK_QUIETO} días en el salón`, nombreVehiculo, '/vehiculos')
  agregar('revisar', enVenta.filter((v) => alertasVehiculo(v, hoyISO).length > 0),
    'auto con precio, km o fotos para revisar', 'autos con precio, km o fotos para revisar', nombreVehiculo, '/vehiculos')
  return out
}

/** Lo que resta de la agenda desde hoy, en orden. */
export const proximasCitas = (agenda: DatosInicio['agenda'], hoyISO = hoy()): DatosInicio['agenda'] =>
  agenda
    .filter((e) => e.estado === 'pendiente' && dia(e.fecha) >= hoyISO)
    .sort((a, b) => `${dia(a.fecha)} ${a.hora}`.localeCompare(`${dia(b.fecha)} ${b.hora}`))

/** Cuenta autos, no órdenes: una unidad del stock puede tener una por área. */
export const enTaller = (ordenes: DatosInicio['ordenes']): number =>
  new Set(ordenes.filter((o) => o.area !== 'equipamiento' && ordenActiva(o.estado) && o.estado !== 'turno').map((o) => o.vehiculo_id ?? o.id)).size

export type Aviso = { cantidad: number; urgente: boolean }
/** Son para mejorar cuando haya tiempo: sumados taparían lo que espera una respuesta. */
const SIN_APURO = ['quietos', 'revisar']

/** Lo pendiente de cada pantalla, para mostrarlo al lado de su módulo. */
export function avisosPorRuta(pendientes: Pendiente[]): Map<string, Aviso> {
  const out = new Map<string, Aviso>()
  for (const p of pendientes) {
    if (SIN_APURO.includes(p.id)) continue
    // El local tiene varias secciones y un solo módulo en el menú.
    const ruta = p.ruta.split('?')[0].replace(/^(\/equipamiento)\/.*/, '$1')
    const a = out.get(ruta)
    out.set(ruta, { cantidad: (a?.cantidad ?? 0) + p.cantidad, urgente: p.urgente || !!a?.urgente })
  }
  return out
}
