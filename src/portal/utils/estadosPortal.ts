import type { EstadoPresupuestoCliente, PedidoClienteRecord } from '../../types/api'

/** Estado del pedido web, en palabras del cliente. */
export const ESTADO_PEDIDO: Record<PedidoClienteRecord['estado'], { texto: string; color: string }> = {
  pendiente: { texto: 'Recibido', color: '#ffd23f' },
  en_revision: { texto: 'Lo estamos mirando', color: '#00a6e0' },
  aprobado: { texto: 'Aprobado', color: '#b8f15a' },
  rechazado: { texto: 'No se pudo', color: '#ff2d87' },
  convertido_parcial: { texto: 'En producción', color: '#ff5a1f' },
  convertido_completo: { texto: 'En producción', color: '#ff5a1f' },
  cancelado: { texto: 'Cancelado', color: '#b3ab9c' }
}

/** Sector de la OP → qué le pasa al trabajo, dicho simple. */
const TEXTO_ESTADO_OP: Record<string, string> = {
  Pendiente: 'Recibimos tu pedido',
  'Asesor Técnico': 'Revisando tu pedido',
  Presupuestos: 'Preparando tu presupuesto',
  'Finalizado Asesor Presupuestos': 'Tu presupuesto está listo',
  Claude: 'Recibimos tu pedido',
  'Ingreso y Peritaje': 'Diseñando tu trabajo',
  'Peritaje en Proceso': 'Diseñando tu trabajo',
  'En Espera': 'En la fila de producción',
  'Taller Mecánico': 'Imprimiendo tu trabajo',
  'Chapa y Pintura': 'En el taller de impresión',
  'Estética y Lavado': 'En el taller gráfico',
  Gestoría: 'Instalando tu trabajo',
  'Fotos y Publicación': 'Fabricando estructuras',
  'Finalizado en Taller': 'Listo en el taller',
  'Listo para la Venta': 'Listo en el taller',
  'Almacén de Entrega': 'Listo para retirar',
  'Entrega al Cliente': 'Listo para retirar',
  'Entrega al cliente': 'Listo para retirar',
  Mostrador: 'Listo para retirar',
  Caja: 'Listo para retirar',
  'Entregado o Instalado': 'Entregado'
}

const OP_LISTA = new Set([
  'Almacén de Entrega',
  'Entrega al Cliente',
  'Entrega al cliente',
  'Mostrador',
  'Caja',
  'Finalizado en Taller',
  'Listo para la Venta'
])

export function textoEstadoOp(estadoOp: string | null | undefined): string {
  if (!estadoOp) return 'En producción'
  return TEXTO_ESTADO_OP[estadoOp] || estadoOp
}

export const PASOS_SEGUIMIENTO = ['Recibido', 'Revisión', 'Aprobado', 'Producción', 'Listo'] as const

/**
 * En qué paso va un pedido (0 a 4), o null si ya terminó o no sigue
 * (entregado, rechazado o cancelado).
 */
export function pasoSeguimiento(p: PedidoClienteRecord): number | null {
  if (p.estado === 'rechazado' || p.estado === 'cancelado') return null
  if (p.estado_op === 'Entregado o Instalado') return null
  if (p.estado_op && OP_LISTA.has(p.estado_op)) return 4
  if (p.estado === 'convertido_parcial' || p.estado === 'convertido_completo' || p.id_op_asociada) return 3
  if (p.estado === 'aprobado') return 2
  if (p.estado === 'en_revision') return 1
  return 0
}

/** Texto del momento del pedido para el seguimiento. */
export function textoSeguimiento(p: PedidoClienteRecord): string {
  const paso = pasoSeguimiento(p)
  if (paso === 4) return 'Listo para retirar'
  if (paso === 3) return textoEstadoOp(p.estado_op)
  if (paso === 2) return 'Aprobado: lo pasamos a producción'
  if (paso === 1) return 'Lo estamos revisando'
  return 'Recibimos tu pedido'
}

export const PASOS_PRESUPUESTO = ['Armado', 'Enviado', 'Respuesta', 'Pedido'] as const

/** Estado del presupuesto, en palabras del cliente. `paso` es el índice en PASOS_PRESUPUESTO. */
export const ESTADO_PRESUPUESTO: Record<
  EstadoPresupuestoCliente,
  { texto: string; filtro: string; detalle: string; color: string; paso: number | null }
> = {
  borrador: {
    texto: 'Borrador',
    filtro: 'Borradores',
    detalle: 'Todavía no lo mandaste. Revisalo y envialo cuando quieras.',
    color: '#ffd23f',
    paso: 0
  },
  enviado: {
    texto: 'Enviado',
    filtro: 'Enviados',
    detalle: 'Ya lo tenemos. Te avisamos apenas haya respuesta.',
    color: '#22c3ff',
    paso: 1
  },
  aceptado: {
    texto: 'Aceptado',
    filtro: 'Aceptados',
    detalle: 'Aceptamos tu presupuesto. El próximo paso es pasarlo a pedido.',
    color: '#b8f15a',
    paso: 2
  },
  convertido: {
    texto: 'Ya es pedido',
    filtro: 'Ya son pedido',
    detalle: 'Este presupuesto ya es un pedido. Seguilo desde ahí.',
    color: '#ff8a55',
    paso: 3
  },
  rechazado: {
    texto: 'No se pudo',
    filtro: 'No se pudieron',
    detalle: 'Esta vez no pudimos tomarlo. Podés armar otro con algún cambio.',
    color: '#ff6fab',
    paso: null
  },
  cancelado: {
    texto: 'Cancelado',
    filtro: 'Cancelados',
    detalle: 'Este presupuesto quedó cancelado.',
    color: '#c9c1b2',
    paso: null
  }
}
