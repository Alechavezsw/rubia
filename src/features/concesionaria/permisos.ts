import { cuenta, formatoMonto } from './logica'
import type { Coleccion, Colecciones, Operacion, Vehiculo } from './tipos'

/** Quién puede qué. Lo aplica el servidor; la pantalla lo usa para no ofrecer lo que no se puede. */

const VENTAS = ['mostrador', 'presupuestos', 'asesor-tecnico', 'caja', 'administracion', 'gerencia']
const EXTERNOS = ['operario-diseno', 'operario-bolsa']

const LEEN: Record<Coleccion, string[] | 'todos'> = {
  vehiculos: 'todos',
  agenda: 'todos',
  operaciones: [...VENTAS, 'instalaciones'],
  tramites: [...VENTAS, 'instalaciones'],
  tasaciones: VENTAS,
  consultas: VENTAS
}
const ESCRIBEN: Record<Coleccion, string[] | 'todos'> = {
  vehiculos: [...VENTAS, 'compras', 'diseno', 'metalurgica'],
  agenda: 'todos',
  operaciones: VENTAS,
  tramites: ['instalaciones', 'administracion', 'gerencia', 'presupuestos'],
  tasaciones: VENTAS,
  consultas: VENTAS
}

const tiene = (lista: string[] | 'todos', rol: string) => !EXTERNOS.includes(rol) && (lista === 'todos' || lista.includes(rol))
export const puedeLeer = (col: Coleccion, rol: string): boolean => tiene(LEEN[col], rol)
export const puedeEscribir = (col: Coleccion, rol: string): boolean => tiene(ESCRIBEN[col], rol)
export const puedeBorrar = (rol: string): boolean => rol === 'gerencia' || rol === 'administracion'
export const puedeVerCostos = puedeBorrar

const CAMPOS_COSTO = ['costo_compra', 'gastos', 'comision_pct', 'consignante_nombre', 'consignante_telefono'] as const

export function sinCostos(v: Vehiculo): Vehiculo {
  return { ...v, costo_compra: null, gastos: [], comision_pct: null, consignante_nombre: null, consignante_telefono: null }
}

const COLUMNAS: { [C in Coleccion]: ReadonlyArray<keyof Colecciones[C]> } = {
  vehiculos: [
    'condicion', 'origen', 'estado', 'publicado', 'destacado', 'marca', 'modelo', 'anio', 'dominio', 'km', 'tipo', 'color',
    'combustible', 'transmision', 'motor_nro', 'chasis_nro', 'moneda', 'precio', 'costo_compra', 'gastos', 'consignante_nombre',
    'consignante_telefono', 'comision_pct', 'fotos', 'descripcion', 'notas', 'fecha_ingreso'
  ],
  operaciones: [
    'vehiculo_id', 'vehiculo_desc', 'cliente_nombre', 'cliente_dni', 'cliente_telefono', 'cliente_email', 'vendedor', 'moneda',
    'precio', 'descuento', 'gastos_transferencia', 'permuta', 'financiado', 'cuotas', 'tna', 'entidad', 'pagos', 'reserva_vence',
    'foto_entrega', 'publicar_entrega', 'notas'
  ],
  tramites: ['tipo', 'estado', 'operacion_id', 'vehiculo_desc', 'dominio', 'titular', 'items', 'turno_fecha', 'vence', 'costo', 'notas'],
  tasaciones: [
    'estado', 'origen', 'nombre', 'telefono', 'email', 'direccion', 'marca', 'modelo', 'anio', 'km', 'dominio', 'moneda',
    'precio_pretendido', 'valor_toma', 'inspeccion', 'notas', 'vehiculo_id'
  ],
  consultas: [
    'estado', 'canal', 'nombre', 'telefono', 'email', 'mensaje', 'vehiculo_id', 'vehiculo_desc', 'vendedor', 'proximo_contacto', 'notas'
  ],
  agenda: ['tipo', 'estado', 'fecha', 'hora', 'vehiculo_id', 'vehiculo_desc', 'cliente', 'telefono', 'responsable', 'notas']
}

const OBLIGATORIOS: Record<Coleccion, Array<[string, string]>> = {
  vehiculos: [['marca', 'la marca'], ['modelo', 'el modelo']],
  operaciones: [['vehiculo_id', 'el vehículo'], ['cliente_nombre', 'el nombre del cliente']],
  tramites: [['vehiculo_desc', 'el vehículo']],
  tasaciones: [['nombre', 'el nombre'], ['telefono', 'el teléfono'], ['marca', 'la marca'], ['modelo', 'el modelo']],
  consultas: [['nombre', 'el nombre'], ['telefono', 'el teléfono']],
  agenda: [['fecha', 'la fecha'], ['cliente', 'el cliente']]
}

const ESTADOS_MANUALES = ['preparacion', 'disponible', 'baja']

/**
 * Deja solo lo que se puede guardar, según el rol y lo que ya había. Lanza con el motivo si no se puede.
 * Los pasos de una operación no pasan por acá: van por resolverPaso.
 */
export function prepararGuardado<C extends Coleccion>(
  col: C,
  anterior: Colecciones[C] | null,
  nuevo: Partial<Colecciones[C]>,
  ctx: { rol: string; quien: string; ahora?: Date }
): Partial<Colecciones[C]> {
  if (!puedeEscribir(col, ctx.rol)) throw new Error('Tu usuario no puede modificar esto.')
  const out: Record<string, unknown> = {}
  for (const k of COLUMNAS[col]) if (k in nuevo) out[k as string] = nuevo[k]

  for (const [campo, nombre] of OBLIGATORIOS[col]) {
    if (campo in out || !anterior) if (!String(out[campo] ?? '').trim()) throw new Error(`Falta ${nombre}.`)
  }
  for (const [k, x] of Object.entries(out)) {
    if (typeof x === 'number' && (!Number.isFinite(x) || x < 0)) throw new Error(`Valor inválido en ${k.replace(/_/g, ' ')}.`)
  }

  if (col === 'vehiculos') {
    if (!puedeVerCostos(ctx.rol)) for (const k of CAMPOS_COSTO) delete out[k]
    const previo = (anterior as Vehiculo | null)?.estado
    if (previo === 'reservado' || previo === 'vendido') delete out.estado
    else if ('estado' in out && !ESTADOS_MANUALES.includes(String(out.estado)))
      throw new Error('Las unidades se reservan y venden desde Operaciones.')
  }

  if (col === 'operaciones' && anterior) {
    const o = anterior as Operacion
    if (o.estado !== 'presupuesto') {
      delete out.vehiculo_id
      delete out.vehiculo_desc
    }
    if (o.estado === 'entregada' || o.estado === 'caida') {
      for (const k of Object.keys(out)) if (!['foto_entrega', 'publicar_entrega', 'notas'].includes(k)) delete out[k]
    } else if (out.pagos) {
      const antes = cuenta(o).cobrado
      const ahora = cuenta({ ...o, pagos: out.pagos as Operacion['pagos'] }).cobrado
      if (antes !== ahora)
        out.historial = [
          ...(o.historial ?? []),
          {
            fecha: (ctx.ahora ?? new Date()).toISOString(),
            quien: ctx.quien,
            texto: `Cobrado: ${formatoMonto(antes, o.moneda)} → ${formatoMonto(ahora, o.moneda)}`
          }
        ]
    }
  }
  return out as Partial<Colecciones[C]>
}
