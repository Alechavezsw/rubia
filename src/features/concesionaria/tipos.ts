import type { AreaOrden } from './areas'

/** Modelo de la concesionaria. Los nombres de campo son los de las tablas rm_* (supabase/001_concesionaria.sql). */

export type Moneda = 'ARS' | 'USD'
export type Condicion = 'usado' | '0km'
/** catalogo = modelo 0 km que se pide a terminal; no es una unidad física. */
export type Origen = 'propio' | 'consignacion' | 'catalogo'
export type EstadoVehiculo = 'preparacion' | 'disponible' | 'reservado' | 'vendido' | 'baja'

export type Gasto = { id: string; fecha: string; concepto: string; monto: number }

export type Vehiculo = {
  id: string
  condicion: Condicion
  origen: Origen
  estado: EstadoVehiculo
  publicado: boolean
  destacado: boolean
  marca: string
  modelo: string
  anio: number | null
  dominio: string | null
  km: number | null
  tipo: string | null
  color: string | null
  combustible: string | null
  transmision: string | null
  motor_nro: string | null
  chasis_nro: string | null
  moneda: Moneda
  /** null = «Consultar» en la web. */
  precio: number | null
  /** Costo y gastos: misma moneda que el precio. Solo administración y gerencia. */
  costo_compra: number | null
  gastos: Gasto[]
  consignante_nombre: string | null
  consignante_telefono: string | null
  comision_pct: number | null
  fotos: string[]
  descripcion: string | null
  notas: string | null
  /** null = no se sabe (unidades importadas de la web anterior). */
  fecha_ingreso: string | null
  fecha_venta: string | null
  creado_en: string
  /** Sube en cada guardado: si no coincide, otra persona lo cambió antes. */
  version: number
}

export type EstadoOperacion = 'presupuesto' | 'reservada' | 'documentacion' | 'facturada' | 'entregada' | 'caida'
export type MedioPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'cheque' | 'mercadopago'
export type Pago = { id: string; fecha: string; medio: MedioPago; monto: number; nota: string }
export type Permuta = {
  marca: string
  modelo: string
  anio: number | null
  dominio: string
  km: number | null
  valor: number
}
export type Movimiento = { fecha: string; quien: string; texto: string }

export type Operacion = {
  id: string
  numero: string
  estado: EstadoOperacion
  vehiculo_id: string
  vehiculo_desc: string
  cliente_nombre: string
  cliente_dni: string | null
  cliente_telefono: string | null
  cliente_email: string | null
  vendedor: string | null
  moneda: Moneda
  precio: number
  descuento: number
  gastos_transferencia: number
  permuta: Permuta | null
  permuta_vehiculo_id: string | null
  financiado: number
  cuotas: number | null
  tna: number | null
  entidad: string | null
  pagos: Pago[]
  reserva_vence: string | null
  fecha_entrega: string | null
  foto_entrega: string | null
  publicar_entrega: boolean
  tramite_id: string | null
  notas: string | null
  historial: Movimiento[]
  creado_en: string
  /** Sube en cada guardado: si no coincide, otra persona lo cambió antes. */
  version: number
}

export type TipoTramite = 'transferencia' | 'patentamiento' | 'prenda' | 'informe'
export type EstadoTramite = 'pendiente' | 'en_curso' | 'observado' | 'listo'
export type ItemTramite = { id: string; label: string; hecho: boolean }
export type Tramite = {
  id: string
  tipo: TipoTramite
  estado: EstadoTramite
  operacion_id: string | null
  vehiculo_desc: string
  dominio: string | null
  titular: string | null
  items: ItemTramite[]
  turno_fecha: string | null
  vence: string | null
  costo: number | null
  notas: string | null
  creado_en: string
  /** Sube en cada guardado: si no coincide, otra persona lo cambió antes. */
  version: number
}

export type EstadoTasacion = 'nueva' | 'contactada' | 'tasada' | 'aceptada' | 'rechazada'
export type PuntoInspeccion = { label: string; valor: '' | 'bien' | 'detalle' | 'mal' }
export type Tasacion = {
  id: string
  estado: EstadoTasacion
  origen: 'web' | 'salon'
  nombre: string
  telefono: string
  email: string | null
  direccion: string | null
  marca: string
  modelo: string
  anio: number | null
  km: number | null
  dominio: string | null
  moneda: Moneda
  precio_pretendido: number | null
  valor_toma: number | null
  inspeccion: PuntoInspeccion[]
  notas: string | null
  vehiculo_id: string | null
  creado_en: string
  /** Sube en cada guardado: si no coincide, otra persona lo cambió antes. */
  version: number
}

export type EstadoConsulta = 'nueva' | 'contactada' | 'interesado' | 'cerrada' | 'perdida'
export type CanalConsulta = 'web' | 'whatsapp' | 'salon' | 'instagram' | 'telefono'
export type Consulta = {
  id: string
  estado: EstadoConsulta
  canal: CanalConsulta
  nombre: string
  telefono: string
  email: string | null
  mensaje: string | null
  vehiculo_id: string | null
  vehiculo_desc: string | null
  vendedor: string | null
  proximo_contacto: string | null
  notas: string | null
  creado_en: string
  /** Sube en cada guardado: si no coincide, otra persona lo cambió antes. */
  version: number
}

export type TipoEvento = 'prueba' | 'entrega' | 'registro' | 'visita'
export type EventoAgenda = {
  id: string
  tipo: TipoEvento
  estado: 'pendiente' | 'hecho' | 'cancelado'
  fecha: string
  hora: string
  vehiculo_id: string | null
  vehiculo_desc: string | null
  cliente: string
  telefono: string | null
  responsable: string | null
  notas: string | null
  creado_en: string
  /** Sube en cada guardado: si no coincide, otra persona lo cambió antes. */
  version: number
}

// ---------- Taller ----------
/**
 * turno: pedido de turno (web o salón), todavía sin el auto. presupuesto: esperando que el cliente apruebe.
 * repuestos: frenada esperando piezas. control: prueba final antes de avisar.
 */
export type EstadoOrden =
  | 'turno' | 'recibido' | 'diagnostico' | 'presupuesto' | 'reparacion' | 'repuestos' | 'control' | 'listo' | 'entregado' | 'cancelado'
/** cliente: trabajo para afuera. stock: reacondicionamiento de una unidad propia antes de venderla. */
export type TipoOrden = 'cliente' | 'stock'
/** null = el cliente todavía no decidió. */
export type ItemOrden = { id: string; tipo: 'mano_obra' | 'repuesto'; descripcion: string; cantidad: number; precio: number; aprobado: boolean | null }
export type NovedadOrden = { fecha: string; quien: string; texto: string; publico: boolean }
export type Recepcion = { combustible: number | null; danios: string; objetos: string }

export type OrdenTaller = {
  id: string
  /** Área que tiene el vehículo ahora: las del Taller o Equipamiento. */
  area: AreaOrden
  numero: string
  /** Código de la página pública de seguimiento: quien lo tiene ve la orden. */
  codigo: string
  estado: EstadoOrden
  tipo: TipoOrden
  vehiculo_id: string | null
  marca: string
  modelo: string
  anio: number | null
  dominio: string | null
  km: number | null
  cliente_nombre: string
  cliente_telefono: string | null
  cliente_email: string | null
  /** Lo que pide el cliente, con sus palabras. */
  motivo: string
  diagnostico: string | null
  mecanico: string | null
  fecha_turno: string | null
  fecha_prometida: string | null
  recepcion: Recepcion
  fotos: string[]
  moneda: Moneda
  items: ItemOrden[]
  pagos: Pago[]
  historial: NovedadOrden[]
  notas: string | null
  fecha_entrega: string | null
  creado_en: string
  /** Sube en cada guardado: si no coincide, otra persona lo cambió antes. */
  version: number
}

/** Lo que ve el cliente con el código: sin teléfono, notas internas, mecánico ni novedades internas. */
export type OrdenPublica = {
  numero: string
  estado: EstadoOrden
  vehiculo: string
  dominio: string | null
  cliente: string
  motivo: string
  diagnostico: string | null
  fecha_prometida: string | null
  moneda: Moneda
  items: ItemOrden[]
  cobrado: number
  fotos: string[]
  novedades: Array<{ fecha: string; texto: string }>
  creado_en: string
}

export type Colecciones = {
  vehiculos: Vehiculo
  operaciones: Operacion
  tramites: Tramite
  tasaciones: Tasacion
  consultas: Consulta
  agenda: EventoAgenda
  ordenes: OrdenTaller
}
export type Coleccion = keyof Colecciones

/** Lo único de un vehículo que sale a la web pública: sin dominio, costos, notas ni dueño. */
export type VehiculoPublico = Pick<
  Vehiculo,
  | 'id' | 'condicion' | 'estado' | 'destacado' | 'marca' | 'modelo' | 'anio' | 'km' | 'tipo' | 'color'
  | 'combustible' | 'transmision' | 'moneda' | 'precio' | 'fotos' | 'descripcion'
>
export type EntregaPublica = { id: string; vehiculo: string; foto: string; fecha: string | null }
