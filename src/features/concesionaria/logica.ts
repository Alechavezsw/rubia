import type {
  EstadoOperacion, EstadoVehiculo, ItemTramite, Moneda, Operacion, Permuta, PuntoInspeccion, TipoTramite, Tramite, Vehiculo,
  VehiculoPublico
} from './tipos'

type NuevoVehiculo = Omit<Vehiculo, 'id' | 'creado_en' | 'version'>

// ---------- Formato ----------
export const formatoMonto = (monto: number | null | undefined, moneda: Moneda = 'ARS'): string =>
  monto == null
    ? 'Consultar'
    : `${moneda === 'USD' ? 'USD' : '$'} ${monto.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`

export const formatoFecha = (iso: string | null | undefined): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'
}

/** Fecha local (YYYY-MM-DD). toISOString() da el día siguiente después de las 21 en Argentina. */
export const hoy = (d = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.slice(0, 10).split('-').map(Number)
  return hoy(new Date(a, m - 1, d + dias))
}

export const diasEntre = (desde: string, hasta: string): number => {
  const n = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
  return Math.round((n(hasta) - n(desde)) / 86_400_000)
}

export const nombreVehiculo = (v: Pick<Vehiculo, 'marca' | 'modelo' | 'anio'>): string =>
  [v.marca, v.modelo, v.anio].filter(Boolean).join(' ')

/** Link de WhatsApp. Acepta 264..., 0264 15..., +54 9 264...; null si no alcanza a ser un número. */
export function linkWhatsApp(telefono: string | null | undefined, texto = ''): string | null {
  let n = (telefono ?? '').replace(/\D/g, '').replace(/^00/, '')
  if (n.startsWith('54') && n.length > 10) n = n.slice(2)
  n = n.replace(/^9(?=\d{10}$)/, '').replace(/^0/, '')
  // 264 15 5488440 -> 264 5488440
  if (n.length === 12) n = n.replace(/^(\d{2,4})15(\d{6,8})$/, '$1$2')
  if (n.length !== 10) return null
  return `https://wa.me/549${n}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
}

// ---------- Costos ----------
export const totalGastos = (v: Pick<Vehiculo, 'gastos'>): number =>
  (v.gastos ?? []).reduce((s, g) => s + (Number(g.monto) || 0), 0)

/**
 * Resultado esperado al vender a `precio`. En consignación la ganancia es la comisión;
 * sin costo cargado no hay margen que mostrar (null), para no dar por ganancia todo el precio.
 */
export function margen(
  v: Pick<Vehiculo, 'origen' | 'costo_compra' | 'gastos' | 'comision_pct'>,
  precio: number | null
): { monto: number; pct: number } | null {
  if (precio == null) return null
  const gastos = totalGastos(v)
  let monto: number
  if (v.origen === 'consignacion') {
    if (v.comision_pct == null) return null
    monto = (precio * v.comision_pct) / 100 - gastos
  } else {
    if (v.costo_compra == null) return null
    monto = precio - v.costo_compra - gastos
  }
  return { monto, pct: precio ? (monto / precio) * 100 : 0 }
}

// ---------- Operaciones ----------
export const ETIQUETA_OPERACION: Record<EstadoOperacion, string> = {
  presupuesto: 'Presupuesto',
  reservada: 'Reservada',
  documentacion: 'Documentación',
  facturada: 'Facturada',
  entregada: 'Entregada',
  caida: 'Caída'
}

const PASOS: Record<EstadoOperacion, EstadoOperacion[]> = {
  presupuesto: ['reservada', 'caida'],
  reservada: ['documentacion', 'caida'],
  documentacion: ['facturada', 'caida'],
  facturada: ['entregada', 'caida'],
  entregada: [],
  caida: []
}
export const proximosEstados = (e: EstadoOperacion): EstadoOperacion[] => PASOS[e]

/** Operaciones que tienen tomada la unidad. */
export const ocupaVehiculo = (e: EstadoOperacion): boolean =>
  e === 'reservada' || e === 'documentacion' || e === 'facturada'

export type Cuenta = { total: number; permuta: number; financiado: number; cobrado: number; saldo: number }
export function cuenta(
  o: Pick<Operacion, 'precio' | 'descuento' | 'gastos_transferencia' | 'permuta' | 'financiado' | 'pagos'>
): Cuenta {
  const total = (o.precio || 0) - (o.descuento || 0) + (o.gastos_transferencia || 0)
  const permuta = o.permuta?.valor || 0
  const financiado = o.financiado || 0
  const cobrado = (o.pagos ?? []).reduce((s, p) => s + (Number(p.monto) || 0), 0)
  return { total, permuta, financiado, cobrado, saldo: Math.round((total - permuta - financiado - cobrado) * 100) / 100 }
}

/** Por qué no se puede pasar a `destino`; null si se puede. */
export function impedimento(
  o: Operacion,
  destino: EstadoOperacion,
  v: Pick<Vehiculo, 'estado' | 'origen'> | undefined
): string | null {
  if (!PASOS[o.estado].includes(destino)) return 'Ese paso no corresponde desde el estado actual.'
  if (destino === 'caida') return null
  const c = cuenta(o)
  if (destino === 'reservada') {
    if (!v) return 'El vehículo ya no existe en el stock.'
    if (v.origen !== 'catalogo' && v.estado !== 'disponible')
      return `La unidad no está disponible (${ETIQUETA_VEHICULO[v.estado].toLowerCase()}).`
    if (c.cobrado <= 0) return 'Cargá la seña antes de reservar.'
  }
  if (destino === 'documentacion' && !o.cliente_dni?.trim()) return 'Falta el DNI o CUIT del cliente.'
  if (destino === 'entregada' && c.saldo > 0.5) return `Falta cobrar ${formatoMonto(Math.ceil(c.saldo), o.moneda)}.`
  if (c.saldo < -0.5) return `Hay ${formatoMonto(Math.round(-c.saldo), o.moneda)} cobrados de más: revisá los montos.`
  return null
}

/** Estado que le queda a la unidad según la operación; null = no se toca (0 km de catálogo, presupuesto). */
export function estadoVehiculoPara(
  anterior: EstadoOperacion,
  nuevo: EstadoOperacion,
  v: Pick<Vehiculo, 'origen'> | undefined
): EstadoVehiculo | null {
  if (!v || v.origen === 'catalogo') return null
  if (nuevo === 'entregada') return 'vendido'
  if (ocupaVehiculo(nuevo)) return 'reservado'
  if (nuevo === 'caida' && ocupaVehiculo(anterior)) return 'disponible'
  return null
}

/** Siguiente número: VTA-0001 (OP queda para las órdenes de taller heredadas). */
export function siguienteNumero(existentes: Array<{ numero: string }>): string {
  const max = existentes.reduce((m, o) => Math.max(m, Number(/(\d+)$/.exec(o.numero)?.[1] ?? 0)), 0)
  return `VTA-${String(max + 1).padStart(4, '0')}`
}

/** Cuota fija, sistema francés. `tna` en %. Con tna 0 divide en partes iguales. */
export function cuotaFrancesa(capital: number, tna: number, cuotas: number): number {
  if (!(capital > 0) || !(cuotas > 0)) return 0
  const i = tna / 100 / 12
  return i === 0 ? capital / cuotas : (capital * i) / (1 - (1 + i) ** -cuotas)
}

export function vehiculoDesdePermuta(
  p: Permuta,
  o: Pick<Operacion, 'numero' | 'moneda'>
): NuevoVehiculo {
  return {
    ...vehiculoVacio(),
    marca: p.marca.toUpperCase(),
    modelo: p.modelo.toUpperCase(),
    anio: p.anio,
    dominio: p.dominio.toUpperCase() || null,
    km: p.km,
    moneda: o.moneda,
    costo_compra: p.valor,
    notas: `Tomado en permuta en ${o.numero}.`
  }
}

export type Paso = {
  operacion: Operacion
  /** Cambios a la unidad vendida. */
  vehiculo: Partial<Vehiculo> | null
  /** Trámite que se abre solo al empezar la documentación. */
  tramite: Tramite | null
  /** Usado tomado en permuta, que entra al stock al entregar. */
  ingreso: Vehiculo | null
}

/** Todo lo que cambia al avanzar una operación. Lanza con el motivo si no se puede. */
export function resolverPaso(o: Operacion, v: Vehiculo | undefined, destino: EstadoOperacion, quien: string, ahora = new Date()): Paso {
  const motivo = impedimento(o, destino, v)
  if (motivo) throw new Error(motivo)
  const creado_en = ahora.toISOString()
  const estado = estadoVehiculoPara(o.estado, destino, v)
  const tramite: Tramite | null =
    destino === 'documentacion' && !o.tramite_id
      ? {
          id: nuevoId(), tipo: v?.condicion === '0km' ? 'patentamiento' : 'transferencia', estado: 'pendiente',
          operacion_id: o.id, vehiculo_desc: o.vehiculo_desc, dominio: v?.dominio ?? null, titular: o.cliente_nombre, items: [],
          turno_fecha: null, vence: null, costo: null, notas: null, creado_en, version: 1
        }
      : null
  if (tramite) tramite.items = checklistTramite(tramite.tipo)
  const ingreso: Vehiculo | null =
    destino === 'entregada' && o.permuta && !o.permuta_vehiculo_id
      ? { ...vehiculoDesdePermuta(o.permuta, o), fecha_ingreso: hoy(ahora), id: nuevoId(), creado_en, version: 1 }
      : null
  return {
    operacion: {
      ...o,
      estado: destino,
      tramite_id: tramite?.id ?? o.tramite_id,
      permuta_vehiculo_id: ingreso?.id ?? o.permuta_vehiculo_id,
      fecha_entrega: destino === 'entregada' ? hoy(ahora) : o.fecha_entrega,
      historial: [...(o.historial ?? []), { fecha: creado_en, quien, texto: `${ETIQUETA_OPERACION[o.estado]} → ${ETIQUETA_OPERACION[destino]}` }]
    },
    vehiculo: estado && { estado, fecha_venta: estado === 'vendido' ? hoy(ahora) : null },
    tramite,
    ingreso
  }
}

// ---------- Vehículos ----------
export const ETIQUETA_VEHICULO: Record<EstadoVehiculo, string> = {
  preparacion: 'En preparación',
  disponible: 'Disponible',
  reservado: 'Reservado',
  vendido: 'Vendido',
  baja: 'Dado de baja'
}
export const ETIQUETA_ORIGEN = { propio: 'Propio', consignacion: 'Consignación', catalogo: 'Catálogo 0 km' } as const

export const TIPOS_VEHICULO = [
  'PICK UP', 'SUV', 'SEDAN 5 P', 'SEDAN (4P)', 'UTILITARIO', 'COUPE', 'TODO TERRENO', 'PICK UP COMPACTAS', 'MOTO ELÉCTRICA'
]

export const vehiculoVacio = (): NuevoVehiculo => ({
  condicion: 'usado', origen: 'propio', estado: 'preparacion', publicado: false, destacado: false,
  marca: '', modelo: '', anio: null, dominio: null, km: null, tipo: null, color: null, combustible: null, transmision: null,
  motor_nro: null, chasis_nro: null, moneda: 'ARS', precio: null, costo_compra: null, gastos: [],
  consignante_nombre: null, consignante_telefono: null, comision_pct: null, fotos: [], descripcion: null, notas: null,
  fecha_ingreso: hoy(), fecha_venta: null
})

/** Datos que casi seguro están mal cargados. Se avisa; no se bloquea. */
export function alertasVehiculo(v: Vehiculo, hoyISO = hoy()): string[] {
  const out: string[] = []
  const anioActual = Number(hoyISO.slice(0, 4))
  const moto = /moto|bici|scooter/i.test(`${v.tipo ?? ''} ${v.modelo}`)
  if (v.precio != null && v.moneda === 'ARS' && v.precio < (moto ? 50_000 : 1_000_000))
    out.push('El precio en pesos es demasiado bajo: ¿era en dólares?')
  if (v.precio != null && v.moneda === 'USD' && v.precio > 400_000) out.push('El precio en dólares es muy alto: ¿era en pesos?')
  if (v.condicion === 'usado' && !moto && v.anio && v.anio < anioActual - 1 && v.km != null && v.km < 1000)
    out.push(`${v.km} km para un ${v.anio}: revisá el kilometraje.`)
  if (v.publicado && !v.fotos.length) out.push('Está publicado sin fotos.')
  if (v.publicado && v.origen !== 'catalogo' && v.estado === 'disponible' && v.precio == null)
    out.push('Publicado sin precio: en la web figura «Consultar».')
  return out
}

/** Días que lleva en el salón una unidad física sin vender. null = vendida, de catálogo o sin fecha de ingreso. */
export function diasEnStock(
  v: Pick<Vehiculo, 'origen' | 'estado' | 'fecha_ingreso'>,
  hoyISO = hoy()
): number | null {
  if (v.origen === 'catalogo' || v.estado === 'vendido' || v.estado === 'baja' || !v.fecha_ingreso) return null
  return Math.max(0, diasEntre(v.fecha_ingreso, hoyISO))
}

/** A partir de acá una unidad se considera «quieta»: conviene revisar precio o publicación. */
export const DIAS_STOCK_QUIETO = 60
export const DIAS_STOCK_CRITICO = 90

export const nivelStock = (dias: number | null): '' | 'quieto' | 'critico' =>
  dias == null || dias < DIAS_STOCK_QUIETO ? '' : dias < DIAS_STOCK_CRITICO ? 'quieto' : 'critico'

export type FiltroVehiculos = {
  texto?: string
  marca?: string
  tipo?: string
  condicion?: string
  origen?: string
  estado?: string
  anioDesde?: number | null
  kmHasta?: number | null
  moneda?: string
  precioHasta?: number | null
  orden?: 'recientes' | 'precio_asc' | 'precio_desc' | 'km_asc' | 'antiguedad'
}

const sinAcentos = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

type Filtrable = Pick<Vehiculo, 'marca' | 'modelo' | 'anio' | 'tipo' | 'condicion' | 'estado' | 'moneda' | 'precio' | 'km'> &
  Partial<Pick<Vehiculo, 'dominio' | 'origen' | 'color'>>

export function filtrarVehiculos<T extends Filtrable>(lista: T[], f: FiltroVehiculos): T[] {
  const palabras = sinAcentos(f.texto ?? '').split(/\s+/).filter(Boolean)
  const out = lista.filter((v) => {
    if (palabras.length) {
      const pajar = sinAcentos([v.marca, v.modelo, v.anio, v.dominio, v.tipo, v.color].filter(Boolean).join(' '))
      if (!palabras.every((p) => pajar.includes(p))) return false
    }
    if (f.marca && v.marca !== f.marca) return false
    if (f.tipo && v.tipo !== f.tipo) return false
    if (f.condicion && v.condicion !== f.condicion) return false
    if (f.origen && v.origen !== f.origen) return false
    if (f.estado && v.estado !== f.estado) return false
    if (f.anioDesde && (v.anio ?? 0) < f.anioDesde) return false
    if (f.kmHasta && (v.km == null || v.km > f.kmHasta)) return false
    if (f.moneda && v.moneda !== f.moneda) return false
    if (f.precioHasta && (v.precio == null || v.moneda !== (f.moneda || 'ARS') || v.precio > f.precioHasta)) return false
    return true
  })
  if (!f.orden || f.orden === 'recientes') return out
  if (f.orden === 'antiguedad') {
    // Primero lo que más tiempo lleva en el salón; sin fecha de ingreso, al final.
    const fecha = (v: T) => (v as Partial<Pick<Vehiculo, 'fecha_ingreso'>>).fecha_ingreso ?? '9999'
    return [...out].sort((a, b) => fecha(a).localeCompare(fecha(b)))
  }
  // Pesos y dólares no se comparan sin cotización: van en bloques, primero los pesos.
  const bloque = (v: T) => (v.moneda === 'USD' ? 1 : 0)
  const km = f.orden === 'km_asc'
  const signo = f.orden === 'precio_desc' ? -1 : 1
  return [...out].sort((a, b) => {
    const x = km ? a.km : a.precio
    const y = km ? b.km : b.precio
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1
    return (km ? 0 : bloque(a) - bloque(b)) || (x - y) * signo
  })
}

export function aPublico(v: Vehiculo): VehiculoPublico {
  return {
    id: v.id, condicion: v.condicion, estado: v.estado, destacado: v.destacado, marca: v.marca, modelo: v.modelo,
    anio: v.anio, km: v.km, tipo: v.tipo, color: v.color, combustible: v.combustible, transmision: v.transmision,
    moneda: v.moneda, precio: v.precio, fotos: v.fotos, descripcion: v.descripcion
  }
}
export const esVisibleEnWeb = (v: Pick<Vehiculo, 'publicado' | 'estado'>): boolean =>
  v.publicado && (v.estado === 'disponible' || v.estado === 'reservado')

// ---------- Plantillas ----------
export const nuevoId = (): string => crypto.randomUUID()

const CHECKLIST: Record<TipoTramite, string[]> = {
  transferencia: [
    'Formulario 08 firmado', 'Título y cédula', 'Verificación física', 'Informe de dominio', 'Libre deuda de patentes',
    'Libre deuda de infracciones', 'DNI y CUIT del comprador', 'Presentado en el Registro', 'Cédula nueva retirada'
  ],
  patentamiento: [
    'Factura de la unidad', 'Certificado de fabricación o importación', 'Formulario 01', 'DNI y CUIT del comprador',
    'Seguro', 'Presentado en el Registro', 'Chapas y cédula retiradas'
  ],
  prenda: ['Contrato prendario firmado', 'Carpeta de crédito aprobada', 'Seguro endosado', 'Inscripta en el Registro'],
  informe: ['Informe de dominio', 'Informe de prendas e inhibiciones', 'Deuda de patentes', 'Deuda de infracciones']
}
export const checklistTramite = (tipo: TipoTramite): ItemTramite[] =>
  CHECKLIST[tipo].map((label) => ({ id: nuevoId(), label, hecho: false }))

export const puntosInspeccion = (): PuntoInspeccion[] =>
  [
    'Motor y pérdidas', 'Caja y embrague', 'Frenos', 'Tren delantero', 'Neumáticos', 'Chapa y pintura',
    'Interior y tapizados', 'Electricidad y aire', 'Documentación'
  ].map((label) => ({ label, valor: '' }))
