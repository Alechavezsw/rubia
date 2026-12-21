/** Calculadora de financiación: qué planes de las circulares aplican y cuánto se paga. Sin React ni red. */
import { ANIO_CIRCULAR, CAMPANIAS, CIRCULARES, MODELOS, POLITICA_RIESGO } from './datos/financiacionCirculares'

export type Marca = 'vw' | 'rn' | 'fd'
export type TipoFinanciacion = '0km' | 'usado' | 'leasing'
export type Perfil = 'dni' | 'banc' | 'doc'

export type Plan = {
  plazo: number
  tna: number
  /** Porcentaje que la financiera descuenta del monto (más IVA). En Renault y Ford es el aporte del concesionario. */
  quebranto: number
  tope?: number
  coefPrimera: number
  coef: number
  nota?: string
}
export type Campania = {
  id: string
  tipo: TipoFinanciacion
  nombre: string
  aplicaA: string
  /** Parte del valor del vehículo que se puede financiar, como máximo y como mínimo. */
  ltv?: number
  minLtv?: number
  maxAntiguedad?: number
  uva?: boolean
  leasing?: boolean
  financiera: 'vwfs' | 'mobilize' | 'icbc'
  planes: Plan[]
}
export type ModelosPorGrupo = { grupo: string; modelos: Array<{ nombre: string; campanias: string[] }> }
export type PoliticaRiesgo = Record<Perfil, Array<{ antiguedad: number; pct: number; tope: number }>>

export const MARCAS: Array<{ id: Marca; label: string }> = [
  { id: 'vw', label: 'Volkswagen (VWFS)' },
  { id: 'rn', label: 'Renault (Mobilize)' },
  { id: 'fd', label: 'Ford (ICBC)' }
]
export const PERFILES: Array<{ id: Perfil; label: string }> = [
  { id: 'dni', label: 'Plan DNI' },
  { id: 'banc', label: 'Bancarizado' },
  { id: 'doc', label: 'Con documentación' }
]
export const TIPOS: Array<{ id: TipoFinanciacion; label: string }> = [
  { id: '0km', label: '0 km' },
  { id: 'usado', label: 'Usado' },
  { id: 'leasing', label: 'Leasing (empresas)' }
]
export const GESTION_CREDITO = 500_000
const IVA = 1.21
const PRENDA = 0.03

export type Entrada = {
  tipo: TipoFinanciacion
  marca: Marca
  modelo: string
  /** 0 = todavía no se cargó: se muestran las cuotas, sin topes por valor ni anticipo. */
  precio: number
  anioUsado: number | null
  perfil: Perfil
  /** null = el que se calcula solo. */
  patentamiento: number | null
  gastosCredito: number | null
  /** null = el sugerido (60% del valor, hasta el máximo financiable). */
  monto: number | null
}

export type Opcion = {
  clave: string
  campania: Campania
  plan: Plan
  /** Lo máximo que este plan deja financiar para este vehículo y cliente. */
  tope: number
  cuota: number
  primeraCuota: number
  quebrantoMonto: number
  /** Lo que la financiera entrega para pagar el vehículo. */
  enMano: number
  prenda: number
  gastosCredito: number
  /** Lo que el cliente pone al contado; null si no hay precio cargado. */
  anticipo: number | null
}

export type Resultado = {
  monto: number
  maximoFinanciable: number
  patentamiento: number
  politica: string
  aviso: string
  /** Planes que aceptan el monto pedido, del de cuota más baja al más alto dentro de cada plazo. */
  opciones: Opcion[]
  /** Planes que aplican al vehículo pero no llegan al monto pedido. */
  fueraDeTope: Opcion[]
}

/** Gastos de patentamiento según el valor, como los calculaba el sistema anterior. */
export function pctPatentamiento(precio: number): number {
  if (precio <= 0) return 0
  return precio < 5_000_000 ? 10 : precio < 10_000_000 ? 6 : precio < 16_000_000 ? 5 : 3
}

export function modelosDe(marca: Marca): ModelosPorGrupo[] {
  return MODELOS[marca]
}

export function campaniasPara(e: Pick<Entrada, 'tipo' | 'marca' | 'modelo'>): Campania[] {
  if (e.tipo === 'usado') return CAMPANIAS.filter((c) => c.tipo === 'usado')
  if (e.tipo === 'leasing') return CAMPANIAS.filter((c) => c.leasing)
  const modelo = MODELOS[e.marca].flatMap((g) => g.modelos).find((m) => m.nombre === e.modelo)
  return (modelo?.campanias ?? []).map((id) => CAMPANIAS.find((c) => c.id === id)).filter((c): c is Campania => !!c)
}

/** La circular de la marca y si hoy está fuera de su vigencia. `hoy` en formato AAAA-MM-DD. */
export function circular(marca: Marca, hoy: string) {
  const c = CIRCULARES[marca]
  return { ...c, vencida: c.hasta != null && hoy > c.hasta, todaviaNo: hoy < c.desde }
}

const redondear = (n: number) => Math.round(n * 100) / 100

export function calcular(e: Entrada): Resultado {
  const precio = Math.max(0, e.precio || 0)
  const sinPrecio = !precio
  const patentamiento = e.patentamiento ?? Math.round((precio * pctPatentamiento(precio)) / 100)
  const antiguedad = e.tipo === 'usado' && e.anioUsado ? Math.max(0, ANIO_CIRCULAR - e.anioUsado) : 0
  const vacio = (aviso: string): Resultado => ({ monto: 0, maximoFinanciable: 0, patentamiento, politica: '', aviso, opciones: [], fueraDeTope: [] })
  if (e.tipo === 'usado' && !e.anioUsado) return vacio('Cargá el año del usado para ver los planes.')

  let politica = ''
  const posibles: Array<{ campania: Campania; plan: Plan; tope: number }> = []
  for (const c of campaniasPara(e)) {
    if (c.maxAntiguedad != null && antiguedad > c.maxAntiguedad) continue
    let limite = Infinity
    if (c.financiera === 'mobilize') limite = sinPrecio ? 50_000_000 : Math.min(0.7 * precio, 50_000_000)
    else if (c.financiera === 'icbc') limite = sinPrecio ? 175_000_000 : Math.min(0.8 * precio, 175_000_000)
    else if (!c.leasing) {
      const tramo = POLITICA_RIESGO[c.uva ? 'uva' : 'fija'][e.perfil].find((t) => antiguedad <= t.antiguedad)
      if (!tramo) continue
      limite = sinPrecio ? tramo.tope : Math.min(precio * tramo.pct, tramo.tope)
      const perfil = PERFILES.find((p) => p.id === e.perfil)!.label
      const edad = antiguedad <= 3 ? '0 a 3' : antiguedad <= 6 ? '4 a 6' : '7 a 10'
      politica = `Política de riesgos (${edad} años, ${perfil}): hasta ${Math.round(tramo.pct * 100)}% del valor o $ ${tramo.tope.toLocaleString('es-AR')}, el menor.`
    }
    for (const plan of c.planes) {
      const tope = Math.min(plan.tope ?? Infinity, c.ltv && !sinPrecio ? precio * c.ltv : Infinity, limite, sinPrecio ? Infinity : precio)
      if (Number.isFinite(tope)) posibles.push({ campania: c, plan, tope })
    }
  }
  if (!posibles.length) {
    return vacio(e.tipo === 'usado' ? 'Ninguna línea aplica para un usado de esa antigüedad.' : e.tipo === 'leasing' && sinPrecio ? 'Cargá el precio para ver las opciones de leasing.' : 'No hay planes para esta selección.')
  }

  const maximoFinanciable = posibles.reduce((m, o) => Math.max(m, o.tope), 0)
  const sugerido = sinPrecio ? Math.min(maximoFinanciable, 20_000_000) : Math.min(maximoFinanciable, Math.round((0.6 * precio) / 100_000) * 100_000)
  const monto = Math.max(0, Math.min(e.monto ?? sugerido, maximoFinanciable))

  const armar = (o: (typeof posibles)[number]): Opcion => {
    const quebrantoMonto = ((monto * o.plan.quebranto) / 100) * IVA
    const enMano = monto - quebrantoMonto
    const prenda = PRENDA * monto * (1 + ((o.plan.tna / 100) * o.plan.plazo) / 12)
    const gastosCredito = e.gastosCredito ?? GESTION_CREDITO + prenda
    return {
      clave: `${o.campania.id}|${o.plan.plazo}|${o.plan.tna}|${o.plan.quebranto}`,
      campania: o.campania,
      plan: o.plan,
      tope: o.tope,
      cuota: redondear((monto / 1000) * o.plan.coef),
      primeraCuota: redondear((monto / 1000) * o.plan.coefPrimera),
      quebrantoMonto: redondear(quebrantoMonto),
      enMano: redondear(enMano),
      prenda: redondear(prenda),
      gastosCredito: redondear(gastosCredito),
      anticipo: sinPrecio ? null : redondear(precio - enMano + patentamiento + gastosCredito)
    }
  }
  const entra = (o: (typeof posibles)[number]) => monto <= o.tope + 1 && !(o.campania.minLtv && !sinPrecio && monto < precio * o.campania.minLtv)
  const opciones = posibles.filter(entra).map(armar).sort((a, b) => a.plan.plazo - b.plan.plazo || a.cuota - b.cuota || (a.anticipo ?? a.plan.quebranto) - (b.anticipo ?? b.plan.quebranto))
  const fueraDeTope = posibles.filter((o) => monto > o.tope + 1 && o.tope > 0).map(armar).sort((a, b) => a.plan.plazo - b.plan.plazo || b.tope - a.tope)
  return {
    monto,
    maximoFinanciable,
    patentamiento,
    politica,
    aviso: monto <= 0 ? 'Elegí cuánto financiar.' : opciones.length ? '' : 'Ningún plan llega a ese monto: bajalo o mirá los topes de cada plan.',
    opciones,
    fueraDeTope
  }
}

/** La opción de cuota más baja de cada plazo. */
export function mejorPorPlazo(opciones: Opcion[]): Opcion[] {
  const porPlazo = new Map<number, Opcion>()
  for (const o of opciones) {
    const actual = porPlazo.get(o.plan.plazo)
    if (!actual || o.cuota < actual.cuota || (o.cuota === actual.cuota && o.plan.quebranto < actual.plan.quebranto)) porPlazo.set(o.plan.plazo, o)
  }
  return [...porPlazo.values()].sort((a, b) => a.plan.plazo - b.plan.plazo)
}
