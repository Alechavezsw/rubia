import { AREA_INICIAL, type AreaOrden } from './areas'
import { diasEntre, hoy } from './logica'
import type { EstadoOrden, ItemOrden, NovedadOrden, OrdenPublica, OrdenTaller, Recepcion } from './tipos'

/**
 * Lógica del taller. La usan la pantalla, la web pública y el servidor (copia idéntica en api/_lib/concesionaria).
 * Sin dependencias del navegador.
 */

export const ETIQUETA_ORDEN: Record<EstadoOrden, string> = {
  turno: 'Turno',
  recibido: 'Recibido',
  diagnostico: 'Diagnóstico',
  presupuesto: 'Espera aprobación',
  reparacion: 'En reparación',
  repuestos: 'Esperando repuestos',
  control: 'Control final',
  listo: 'Listo para retirar',
  entregado: 'Entregado',
  cancelado: 'Cancelado'
}

/** Lo que lee el cliente en la página de seguimiento. */
export const TEXTO_CLIENTE: Record<EstadoOrden, string> = {
  turno: 'Tenés turno. Te esperamos con el vehículo.',
  recibido: 'Recibimos tu vehículo y está en la fila del taller.',
  diagnostico: 'Un técnico está revisando tu vehículo.',
  presupuesto: 'El presupuesto está listo. Revisalo y aprobá lo que quieras hacer.',
  reparacion: 'Estamos trabajando en tu vehículo.',
  repuestos: 'Estamos esperando repuestos para seguir.',
  control: 'Terminamos el trabajo y lo estamos probando.',
  listo: 'Tu vehículo está listo. Podés pasar a retirarlo.',
  entregado: 'Vehículo entregado. ¡Gracias por elegirnos!',
  cancelado: 'La orden fue cancelada.'
}

/** El recorrido que ve el cliente, de izquierda a derecha. */
export const PASOS_ORDEN: EstadoOrden[] = ['recibido', 'diagnostico', 'presupuesto', 'reparacion', 'control', 'listo', 'entregado']
/** Columnas del tablero del taller. */
export const COLUMNAS_TALLER: EstadoOrden[] = ['turno', 'recibido', 'diagnostico', 'presupuesto', 'reparacion', 'repuestos', 'control', 'listo']

const SIGUIENTES: Record<EstadoOrden, EstadoOrden[]> = {
  turno: ['recibido', 'cancelado'],
  recibido: ['diagnostico', 'cancelado'],
  diagnostico: ['presupuesto', 'reparacion', 'cancelado'],
  presupuesto: ['reparacion', 'diagnostico', 'cancelado'],
  reparacion: ['control', 'repuestos', 'cancelado'],
  repuestos: ['reparacion', 'cancelado'],
  control: ['listo', 'reparacion'],
  listo: ['entregado', 'reparacion'],
  entregado: [],
  cancelado: []
}
export const proximosEstadosOrden = (e: EstadoOrden): EstadoOrden[] => SIGUIENTES[e]

export const ordenActiva = (e: EstadoOrden): boolean => e !== 'entregado' && e !== 'cancelado'

/** Posición en el recorrido del cliente. Repuestos cuenta como reparación; turno, antes de empezar. */
export function pasoOrden(e: EstadoOrden): number {
  if (e === 'repuestos') return PASOS_ORDEN.indexOf('reparacion')
  return PASOS_ORDEN.indexOf(e)
}

export type CuentaOrden = { manoObra: number; repuestos: number; total: number; pendiente: number; cobrado: number; saldo: number }
const subtotal = (i: Pick<ItemOrden, 'cantidad' | 'precio'>) => Math.round((Number(i.cantidad) || 0) * (Number(i.precio) || 0) * 100) / 100

/** El total cuenta lo aprobado y lo que el cliente todavía no rechazó. pendiente = lo que espera su respuesta. */
export function cuentaOrden(o: Pick<OrdenTaller, 'items' | 'pagos'>): CuentaOrden {
  const vivos = o.items.filter((i) => i.aprobado !== false)
  const manoObra = vivos.filter((i) => i.tipo === 'mano_obra').reduce((s, i) => s + subtotal(i), 0)
  const repuestos = vivos.filter((i) => i.tipo === 'repuesto').reduce((s, i) => s + subtotal(i), 0)
  const pendiente = o.items.filter((i) => i.aprobado === null).reduce((s, i) => s + subtotal(i), 0)
  const cobrado = (o.pagos ?? []).reduce((s, p) => s + (Number(p.monto) || 0), 0)
  const total = manoObra + repuestos
  return { manoObra, repuestos, total, pendiente, cobrado, saldo: Math.round((total - cobrado) * 100) / 100 }
}
export { subtotal as subtotalItem }

/** Días que lleva el auto en el taller (desde que se abrió la orden). */
export const diasEnTaller = (o: Pick<OrdenTaller, 'creado_en' | 'estado'>, hoyISO = hoy()): number =>
  Math.max(0, diasEntre(o.creado_en.slice(0, 10), hoyISO))

export const ordenAtrasada = (o: Pick<OrdenTaller, 'estado' | 'fecha_prometida'>, hoyISO = hoy()): boolean =>
  !!o.fecha_prometida && o.fecha_prometida < hoyISO && ordenActiva(o.estado) && o.estado !== 'listo' && o.estado !== 'turno'

/** Por qué no se puede pasar a `destino`; null si se puede. */
export function impedimentoOrden(o: OrdenTaller, destino: EstadoOrden): string | null {
  if (!SIGUIENTES[o.estado].includes(destino)) return `No se pasa de ${ETIQUETA_ORDEN[o.estado].toLowerCase()} a ${ETIQUETA_ORDEN[destino].toLowerCase()}.`
  if (destino === 'presupuesto' && !o.items.length) return 'Cargá al menos un ítem en el presupuesto.'
  if (destino === 'reparacion' && o.estado === 'presupuesto' && o.items.some((i) => i.aprobado === null))
    return 'Faltan ítems sin respuesta del cliente: aprobalos o rechazalos.'
  if (destino === 'entregado' && o.tipo === 'cliente' && cuentaOrden(o).saldo > 0) return 'Queda saldo por cobrar.'
  return null
}

/**
 * Cambio de estado con su novedad para el cliente. Al pasar a reparación sin presupuesto,
 * lo que quedó cargado se da por aprobado (trabajo acordado en el salón).
 */
export function pasarOrden(o: OrdenTaller, destino: EstadoOrden, quien: string, ahora = new Date()): OrdenTaller {
  const motivo = impedimentoOrden(o, destino)
  if (motivo) throw new Error(motivo)
  const items = destino === 'reparacion' && o.estado !== 'presupuesto' ? o.items.map((i) => (i.aprobado === null ? { ...i, aprobado: true } : i)) : o.items
  const novedad: NovedadOrden = { fecha: ahora.toISOString(), quien, texto: TEXTO_CLIENTE[destino], publico: true }
  return {
    ...o,
    estado: destino,
    items,
    fecha_entrega: destino === 'entregado' ? hoy(ahora) : o.fecha_entrega,
    historial: [...(o.historial ?? []), novedad]
  }
}

/** Respuesta del cliente desde la web. Solo toca ítems sin respuesta; si no queda nada pendiente, pasa a reparación. */
export function responderPresupuesto(o: OrdenTaller, aprobados: string[], ahora = new Date()): OrdenTaller {
  if (o.estado !== 'presupuesto') throw new Error('Este presupuesto ya no espera respuesta.')
  const si = new Set(aprobados)
  const items = o.items.map((i) => (i.aprobado === null ? { ...i, aprobado: si.has(i.id) } : i))
  const elegidos = items.filter((i) => i.aprobado).length
  const texto = elegidos ? `Aprobaste ${elegidos} de ${items.length} ítems del presupuesto. Ya seguimos con el trabajo.` : 'Rechazaste el presupuesto. Te avisamos para que retires el vehículo.'
  return {
    ...o,
    items,
    estado: elegidos ? 'reparacion' : 'listo',
    historial: [...(o.historial ?? []), { fecha: ahora.toISOString(), quien: 'Cliente (web)', texto, publico: true }]
  }
}

/** Dominio a medias para la web: AB 123 CD → AB ••• CD. */
export function dominioOculto(d: string | null): string | null {
  const limpio = (d ?? '').replace(/\s+/g, '').toUpperCase()
  if (limpio.length < 5) return null
  return `${limpio.slice(0, 2)} ••• ${limpio.slice(-2)}`
}

export function aPublicoOrden(o: OrdenTaller): OrdenPublica {
  return {
    numero: o.numero,
    estado: o.estado,
    vehiculo: [o.marca, o.modelo, o.anio].filter(Boolean).join(' '),
    dominio: dominioOculto(o.dominio),
    cliente: o.cliente_nombre.split(' ')[0] ?? '',
    motivo: o.motivo,
    diagnostico: o.diagnostico,
    fecha_prometida: o.fecha_prometida,
    moneda: o.moneda,
    items: o.items,
    cobrado: cuentaOrden(o).cobrado,
    fotos: o.fotos,
    novedades: (o.historial ?? []).filter((h) => h.publico).map((h) => ({ fecha: h.fecha, texto: h.texto })).reverse(),
    creado_en: o.creado_en
  }
}

/** Código de seguimiento: 12 letras y números en minúscula, sin vocales para no formar palabras. */
export const CODIGO_VALIDO = /^[0-9a-z]{12}$/
export function nuevoCodigo(azar: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const letras = '23456789bcdfghjkmnpqrstvwxz'
  return [...azar(12)].map((b) => letras[b % letras.length]).join('')
}

/** Siguiente número: OT-0001. */
export function siguienteNumeroOrden(existentes: Array<{ numero: string }>): string {
  const max = existentes.reduce((m, o) => Math.max(m, Number(/^OT-(\d+)$/.exec(o.numero)?.[1] ?? 0)), 0)
  return `OT-${String(max + 1).padStart(4, '0')}`
}

export const recepcionVacia = (): Recepcion => ({ combustible: null, danios: '', objetos: '' })

export const ordenVacia = (): Omit<OrdenTaller, 'id' | 'numero' | 'codigo' | 'creado_en' | 'version'> => ({
  area: AREA_INICIAL, estado: 'recibido', tipo: 'cliente', vehiculo_id: null, marca: '', modelo: '', anio: null, dominio: null, km: null,
  cliente_nombre: '', cliente_telefono: null, cliente_email: null, motivo: '', diagnostico: null, mecanico: null,
  fecha_turno: null, fecha_prometida: null, recepcion: recepcionVacia(), fotos: [], moneda: 'ARS', items: [], pagos: [],
  historial: [], notas: null, fecha_entrega: null
})

type Trabajo = Pick<ItemOrden, 'tipo' | 'descripcion'>
const manoObra = (...x: string[]): Trabajo[] => x.map((descripcion) => ({ tipo: 'mano_obra', descripcion }))
/** Trabajos frecuentes de cada área para cargar el presupuesto con un toque. */
const MECANICA: Trabajo[] = [
  { tipo: 'mano_obra', descripcion: 'Service completo (aceite y filtros)' },
  { tipo: 'mano_obra', descripcion: 'Cambio de pastillas de freno' },
  { tipo: 'mano_obra', descripcion: 'Alineación y balanceo' },
  { tipo: 'mano_obra', descripcion: 'Escaneo computarizado' },
  { tipo: 'mano_obra', descripcion: 'Distribución completa' },
  { tipo: 'mano_obra', descripcion: 'Carga de aire acondicionado' },
  { tipo: 'repuesto', descripcion: 'Aceite de motor' },
  { tipo: 'repuesto', descripcion: 'Filtro de aceite' },
  { tipo: 'repuesto', descripcion: 'Filtro de aire' },
  { tipo: 'repuesto', descripcion: 'Pastillas de freno' }
]
export const TRABAJOS_FRECUENTES: Record<AreaOrden, Trabajo[]> = {
  mecanica: MECANICA,
  'chapa-pintura': manoObra('Pintura de un paño', 'Reparación de paragolpes', 'Desabolladura', 'Cambio de óptica', 'Preparación y pintura completa'),
  lavadero: manoObra('Lavado exterior', 'Lavado completo', 'Lavado de motor', 'Limpieza de tapizados'),
  detailing: manoObra('Pulido', 'Tratamiento cerámico', 'Encerado', 'Restauración de ópticas', 'Limpieza profunda de interior'),
  equipamiento: manoObra('Polarizado', 'Colocación de alarma', 'Instalación de audio', 'Sensores de estacionamiento', 'Cámara de retroceso', 'Colocación de enganche')
}

export const ETIQUETA_COMBUSTIBLE = ['Reserva', '1/4', '1/2', '3/4', 'Lleno'] as const
