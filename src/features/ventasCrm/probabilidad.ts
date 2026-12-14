import type { PresupuestoVentaRecord, Venta } from '../../types/api'

/**
 * Probabilidad de cierre de un presupuesto abierto, aprendida del propio historial:
 * - antigüedad: de los que llegaron a esa edad sin venderse, cuántos se vendieron después
 *   (en Rubia Motors casi todo se cierra en los primeros días, así que pesa mucho);
 * - monto, cliente y vendedor: cuánto mejor o peor convierten que el promedio (suavizado).
 * Los factores se combinan en "odds" y se acotan para que un dato aislado no dispare el número.
 */

const DIA_MS = 24 * 60 * 60 * 1000
const EDADES = [0, 1, 2, 3, 5, 7, 10, 14, 21, 30, 45, 60, 90]
const CERRADOS = new Set(['convertido', 'rechazado', 'cancelado'])
const ABIERTOS = new Set(['borrador', 'enviado', 'aceptado'])

export type Probabilidad = { pct: number; factores: string[] }
export type ModeloCierre = {
  prob: (p: PresupuestoVentaRecord) => Probabilidad | null
  /** Tasa base histórica (convertidos / cerrados o vencidos). */
  base: number
  muestras: number
}

const odds = (p: number) => p / (1 - p)
const deOdds = (o: number) => o / (1 + o)
const acotar = (x: number, min = 0.33, max = 3) => Math.min(max, Math.max(min, x))
const clamp01 = (p: number) => Math.min(0.97, Math.max(0.02, p))

function tramoMonto(m: number): string {
  if (m < 50000) return 'menos de $ 50 mil'
  if (m < 200000) return '$ 50 a 200 mil'
  if (m < 1000000) return '$ 200 mil a 1 M'
  return 'más de $ 1 M'
}

function edadDe(p: PresupuestoVentaRecord, ahora: number): number {
  const t = Date.parse(String(p.fecha_envio || p.fecha_creacion))
  return Number.isFinite(t) ? Math.max(0, Math.floor((ahora - t) / DIA_MS)) : 0
}

export function crearModeloCierre(presupuestos: PresupuestoVentaRecord[], ventas: Venta[], ahora = Date.now()): ModeloCierre {
  const fechaVenta = new Map(ventas.map((v) => [Number(v.id), Date.parse(String(v.fecha_venta))]))
  // Muestra de entrenamiento: cerrados, o abiertos con más de 60 días (en la práctica, perdidos).
  type Muestra = { gano: boolean; diasCierre: number | null; edadFinal: number; monto: number; cliente: string; vendedor: string }
  const muestras: Muestra[] = []
  for (const p of presupuestos) {
    const edad = edadDe(p, ahora)
    const cerrado = CERRADOS.has(String(p.estado))
    if (!cerrado && edad < 60) continue
    const gano = p.estado === 'convertido'
    let diasCierre: number | null = null
    if (gano) {
      const fv = p.id_venta_asociada ? fechaVenta.get(Number(p.id_venta_asociada)) : undefined
      const inicio = Date.parse(String(p.fecha_envio || p.fecha_creacion))
      diasCierre = fv && Number.isFinite(inicio) ? Math.max(0, Math.floor((fv - inicio) / DIA_MS)) : 0
    }
    muestras.push({
      gano,
      diasCierre,
      edadFinal: edad,
      monto: Number(p.precio_total) || 0,
      cliente: p.id_cliente ? `id:${p.id_cliente}` : `n:${String(p.cliente_nombre || '').trim().toLowerCase()}`,
      vendedor: String(p.id_vendedor ?? p.nombre_vendedor ?? '')
    })
  }

  const total = muestras.length
  const ganados = muestras.filter((m) => m.gano).length
  const base = total >= 10 ? ganados / total : 0.55

  // P(se vende | sigue abierto a los d días) por tramo de edad.
  const porEdad = new Map<number, number>()
  for (const d of EDADES) {
    const vivos = muestras.filter((m) => (m.gano ? (m.diasCierre ?? 0) >= d : m.edadFinal >= d))
    const ganaDespues = vivos.filter((m) => m.gano).length
    // Suavizado hacia la tasa base con 5 muestras de peso.
    porEdad.set(d, (ganaDespues + base * 5) / (vivos.length + 5))
  }
  const probEdad = (edad: number) => {
    let r = porEdad.get(0) ?? base
    for (const d of EDADES) if (edad >= d) r = porEdad.get(d) ?? r
    return r
  }

  const tasaGrupo = (clave: (m: Muestra) => string, peso: number) => {
    const g = new Map<string, { n: number; w: number }>()
    for (const m of muestras) {
      const k = clave(m)
      if (!k) continue
      const e = g.get(k) || { n: 0, w: 0 }
      e.n++
      if (m.gano) e.w++
      g.set(k, e)
    }
    return (k: string) => {
      const e = g.get(k)
      if (!e) return { factor: 1, n: 0, tasa: base }
      const tasa = (e.w + base * peso) / (e.n + peso)
      return { factor: acotar(odds(clamp01(tasa)) / odds(clamp01(base))), n: e.n, tasa: e.w / e.n }
    }
  }
  const porMonto = tasaGrupo((m) => tramoMonto(m.monto), 8)
  const porCliente = tasaGrupo((m) => m.cliente, 3)
  const porVendedor = tasaGrupo((m) => m.vendedor, 12)
  // Un aceptado casi siempre termina en venta: falta pasarlo.
  const tasaAceptados = 0.85

  const prob = (p: PresupuestoVentaRecord): Probabilidad | null => {
    if (!ABIERTOS.has(String(p.estado)) || p.id_venta_asociada) return null
    const factores: string[] = []
    const edad = edadDe(p, ahora)
    let o: number
    if (p.estado === 'aceptado') {
      o = odds(tasaAceptados)
      factores.push('El cliente ya lo aceptó')
    } else {
      o = odds(clamp01(probEdad(edad)))
      factores.push(edad <= 1 ? 'Recién enviado' : `${edad} días sin respuesta (pesa mucho: casi todo se cierra en los primeros días)`)
    }
    const monto = Number(p.precio_total) || 0
    const fm = porMonto(tramoMonto(monto))
    o *= fm.factor
    if (fm.n >= 5 && Math.abs(fm.factor - 1) > 0.1) factores.push(`Montos de ${tramoMonto(monto)} se cierran ${Math.round(fm.tasa * 100)}% de las veces`)
    const fc = porCliente(p.id_cliente ? `id:${p.id_cliente}` : `n:${String(p.cliente_nombre || '').trim().toLowerCase()}`)
    o *= fc.factor
    if (fc.n >= 1) factores.push(`Este cliente aceptó ${Math.round(fc.tasa * 100)}% de ${fc.n} presupuesto${fc.n === 1 ? '' : 's'} anterior${fc.n === 1 ? '' : 'es'}`)
    const fv = porVendedor(String(p.id_vendedor ?? p.nombre_vendedor ?? ''))
    o *= fv.factor
    if (fv.n >= 10 && Math.abs(fv.factor - 1) > 0.15) factores.push(`${p.nombre_vendedor || 'El vendedor'} cierra ${Math.round(fv.tasa * 100)}%`)
    if (p.fecha_vencimiento && String(p.fecha_vencimiento).slice(0, 10) < new Date(ahora).toISOString().slice(0, 10)) {
      o *= 0.6
      factores.push('Ya venció')
    }
    return { pct: Math.round(clamp01(deOdds(o)) * 100), factores }
  }

  return { prob, base, muestras: total }
}

/** Suma de monto × probabilidad de los presupuestos abiertos (lo que se espera vender de lo cotizado). */
export function pronosticoPonderado(presupuestos: PresupuestoVentaRecord[], modelo: ModeloCierre): { esperado: number; abiertos: number; monto: number } {
  let esperado = 0
  let monto = 0
  let abiertos = 0
  for (const p of presupuestos) {
    const r = modelo.prob(p)
    if (!r) continue
    // Los de más de 60 días ya no cuentan para el pronóstico.
    if (p.estado !== 'aceptado' && Date.now() - Date.parse(String(p.fecha_envio || p.fecha_creacion)) > 60 * DIA_MS) continue
    const m = Number(p.precio_total) || 0
    esperado += (m * r.pct) / 100
    monto += m
    abiertos++
  }
  return { esperado: Math.round(esperado), abiertos, monto: Math.round(monto) }
}
