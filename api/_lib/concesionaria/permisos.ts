import { AREA_INICIAL, AREAS_ORDEN, areasOrdenDe, enAlgunaArea, esAreaOrden, ETIQUETA_AREA, limitadoPorArea, type AreaId, type Quien } from './areas'
import { cuenta, formatoMonto } from './logica'
import type { Coleccion, Colecciones, NovedadOrden, Operacion, OrdenTaller, Vehiculo } from './tipos'

/** Quién puede qué. Lo aplica el servidor; la pantalla lo usa para no ofrecer lo que no se puede. */

const VENTAS = ['mostrador', 'presupuestos', 'asesor-tecnico', 'caja', 'administracion', 'gerencia']
const EXTERNOS = ['operario-diseno', 'operario-bolsa']
/** Taller: recepción (ventas y caja) y los que trabajan en el auto. */
const TALLER = [...VENTAS, 'instalaciones', 'metalurgica', 'compras']

const LEEN: Record<Coleccion, string[] | 'todos'> = {
  vehiculos: 'todos',
  agenda: 'todos',
  operaciones: [...VENTAS, 'instalaciones'],
  tramites: [...VENTAS, 'instalaciones'],
  tasaciones: VENTAS,
  consultas: VENTAS,
  ordenes: TALLER
}
const ESCRIBEN: Record<Coleccion, string[] | 'todos'> = {
  vehiculos: [...VENTAS, 'compras', 'diseno', 'metalurgica'],
  agenda: 'todos',
  operaciones: VENTAS,
  tramites: ['instalaciones', 'administracion', 'gerencia', 'presupuestos'],
  tasaciones: VENTAS,
  consultas: VENTAS,
  ordenes: TALLER
}

/** Áreas que usan cada dato. Se suma al rol: a quien tiene áreas asignadas, lo de otras áreas no se le muestra. */
const AREAS_DE: Record<Coleccion, readonly AreaId[]> = {
  // El stock también lo usan las órdenes de reacondicionamiento.
  vehiculos: ['ventas', 'marketing', 'documentacion', ...AREAS_ORDEN],
  agenda: ['ventas', 'documentacion'],
  operaciones: ['ventas', 'documentacion'],
  tramites: ['ventas', 'documentacion'],
  tasaciones: ['ventas'],
  consultas: ['ventas', 'marketing'],
  ordenes: AREAS_ORDEN
}

function tiene(lista: string[] | 'todos', col: Coleccion, q: Quien): boolean {
  if (EXTERNOS.includes(q.rol) || !enAlgunaArea(q, AREAS_DE[col])) return false
  // Tener asignada un área del taller o Equipamiento alcanza para trabajar con sus órdenes.
  return lista === 'todos' || lista.includes(q.rol) || (col === 'ordenes' && limitadoPorArea(q))
}
export const puedeLeer = (col: Coleccion, q: Quien): boolean => tiene(LEEN[col], col, q)
export const puedeEscribir = (col: Coleccion, q: Quien): boolean => tiene(ESCRIBEN[col], col, q)
export const puedeVerOrden = (o: Pick<OrdenTaller, 'area'>, q: Quien): boolean => puedeLeer('ordenes', q) && areasOrdenDe(q).includes(o.area)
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
  agenda: ['tipo', 'estado', 'fecha', 'hora', 'vehiculo_id', 'vehiculo_desc', 'cliente', 'telefono', 'responsable', 'notas'],
  ordenes: [
    'area', 'estado', 'tipo', 'vehiculo_id', 'marca', 'modelo', 'anio', 'dominio', 'km', 'cliente_nombre', 'cliente_telefono', 'cliente_email',
    'motivo', 'diagnostico', 'mecanico', 'fecha_turno', 'fecha_prometida', 'recepcion', 'fotos', 'moneda', 'items', 'pagos', 'notas'
  ]
}

const OBLIGATORIOS: Record<Coleccion, Array<[string, string]>> = {
  vehiculos: [['marca', 'la marca'], ['modelo', 'el modelo']],
  operaciones: [['vehiculo_id', 'el vehículo'], ['cliente_nombre', 'el nombre del cliente']],
  tramites: [['vehiculo_desc', 'el vehículo']],
  tasaciones: [['nombre', 'el nombre'], ['telefono', 'el teléfono'], ['marca', 'la marca'], ['modelo', 'el modelo']],
  consultas: [['nombre', 'el nombre'], ['telefono', 'el teléfono']],
  agenda: [['fecha', 'la fecha'], ['cliente', 'el cliente']],
  ordenes: [['marca', 'la marca'], ['modelo', 'el modelo'], ['cliente_nombre', 'el cliente'], ['motivo', 'qué hay que hacer']]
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
  ctx: Quien & { quien: string; ahora?: Date }
): Partial<Colecciones[C]> {
  if (!puedeEscribir(col, ctx)) throw new Error('Tu usuario no puede modificar esto.')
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
  if (col === 'ordenes') prepararOrden(anterior as OrdenTaller | null, nuevo as Partial<OrdenTaller> & { novedad?: unknown }, out, ctx)
  return out as Partial<Colecciones[C]>
}

/**
 * Taller: el estado cambia solo con pasarOrden (deja la novedad para el cliente). Al crear, empieza como turno o recibido.
 * `novedad` no es columna: es un mensaje que se suma al historial, público o interno.
 */
function prepararOrden(
  anterior: OrdenTaller | null,
  nuevo: Partial<OrdenTaller> & { novedad?: unknown },
  out: Record<string, unknown>,
  ctx: Quien & { quien: string; ahora?: Date }
) {
  if (anterior && !puedeVerOrden(anterior, ctx)) throw new Error('Esa orden es de otra área.')
  if ('area' in out && !esAreaOrden(out.area)) throw new Error('Elegí el área.')
  const fecha = (ctx.ahora ?? new Date()).toISOString()
  const historial: NovedadOrden[] = [...(anterior?.historial ?? [])]
  if (anterior) {
    delete out.estado
    if (out.area === anterior.area) delete out.area
    if (!['turno', 'recibido', 'diagnostico', 'presupuesto', 'reparacion', 'repuestos', 'control', 'listo'].includes(anterior.estado))
      for (const k of Object.keys(out)) if (!['notas', 'fotos'].includes(k)) delete out[k]
    if (anterior.estado !== 'presupuesto' && anterior.estado !== 'diagnostico' && out.items) {
      // Lo que el cliente ya aprobó o rechazó no cambia de respuesta por una edición.
      const previos = new Map(anterior.items.map((i) => [i.id, i.aprobado]))
      out.items = (out.items as OrdenTaller['items']).map((i) => (previos.has(i.id) ? { ...i, aprobado: previos.get(i.id)! } : i))
    }
    if (out.pagos) {
      const suma = (p: OrdenTaller['pagos']) => (p ?? []).reduce((s, x) => s + (Number(x.monto) || 0), 0)
      const antes = suma(anterior.pagos)
      const ahora = suma(out.pagos as OrdenTaller['pagos'])
      if (antes !== ahora) historial.push({ fecha, quien: ctx.quien, texto: `Cobrado: ${formatoMonto(antes, anterior.moneda)} → ${formatoMonto(ahora, anterior.moneda)}`, publico: false })
    }
    if (out.area)
      historial.push({ fecha, quien: ctx.quien, texto: `Pasó de ${ETIQUETA_AREA[anterior.area]} a ${ETIQUETA_AREA[out.area as OrdenTaller['area']]}.`, publico: false })
  } else {
    const area = (out.area ??= AREA_INICIAL) as OrdenTaller['area']
    // Abrir una orden es en un área propia; después se puede pasar a cualquiera.
    if (!puedeVerOrden({ area }, ctx)) throw new Error(`No tenés asignada el área ${ETIQUETA_AREA[area]}.`)
    out.estado = out.estado === 'turno' ? 'turno' : 'recibido'
    historial.push({ fecha, quien: ctx.quien, texto: out.estado === 'turno' ? 'Turno agendado.' : 'Recibimos tu vehículo y está en la fila del taller.', publico: true })
  }
  const n = nuevo.novedad as { texto?: unknown; publico?: unknown } | undefined
  if (n && typeof n.texto === 'string' && n.texto.trim())
    historial.push({ fecha, quien: ctx.quien, texto: n.texto.trim().slice(0, 1000), publico: n.publico === true })
  if (historial.length !== (anterior?.historial ?? []).length) out.historial = historial
}
