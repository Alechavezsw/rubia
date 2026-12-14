import { mismoCajaSlug } from './cajaSlug'
import { calcularPaseTrazabilidad } from './paseCaja'
import { fondoFijoEfectivo } from './fondoCaja'
import type { CajaCierre, CajaEgresoSolicitud, CajaMovimiento, CajaRegistro, CajaTransferenciaLote } from './types'

/**
 * Reparto del efectivo contado (orden obligatorio):
 *
 *   CONTADO          = billetes físicos del arqueo
 *   FONDO_DEJADO     = queda en caja / otro turno  ⊆ CONTADO
 *   EGRESOS          = egresos del día (efectivo), ya pagados con ticket
 *
 *   RESTO_ADMIN      = CONTADO − FONDO_DEJADO
 *
 * Los egresos ya salieron del cajón antes de contar (el objetivo del arqueo
 * es ventas − egresos), así que NO se vuelven a restar del contado.
 */
export type CierreTurnoInput = {
  arqueo_efectivo: number
  arqueo_otros: number
  fondo_monto: number
  egresos_aprobados_ef: number
  egresos_aprobados_ot: number
}

export type CierreTurnoCalculado = CierreTurnoInput & {
  resto_efectivo: number
  resto_otros: number
  total_sale_origen: number
  disponible_tras_fondo: number
}

/** Se reserva el fondo del contado; todo lo demás va a Administración. Egresos: solo informativos. */
export function calcularCierreTurnoMontos(input: CierreTurnoInput): CierreTurnoCalculado {
  const arqueo_efectivo = input.arqueo_efectivo || 0
  const arqueo_otros = input.arqueo_otros || 0
  const fondo = Math.min(Math.max(0, input.fondo_monto || 0), arqueo_efectivo)
  const egrEf = input.egresos_aprobados_ef || 0
  const egrOt = input.egresos_aprobados_ot || 0

  // 1) Reservar fondo  2) Resto → admin (los egresos ya no están en el contado)
  const disponible_tras_fondo = Math.max(0, arqueo_efectivo - fondo)
  const resto_efectivo = disponible_tras_fondo
  const resto_otros = arqueo_otros

  return {
    ...input,
    arqueo_efectivo,
    arqueo_otros,
    fondo_monto: fondo,
    egresos_aprobados_ef: egrEf,
    egresos_aprobados_ot: egrOt,
    disponible_tras_fondo,
    resto_efectivo,
    resto_otros,
    total_sale_origen: fondo + resto_efectivo
  }
}

/**
 * Diferencia de conteo absorbida (sobrante o faltante chico): no pide justificación.
 * Era $ 10.000: un faltante de $ 9.999 por día pasaba sin explicación. Desde 2026-11-16, $ 500.
 */
export const DIFERENCIA_CONTEO_MAX = 500

/** Redondeo de efectivo (monedas / centavos): misma tolerancia en arqueo, cierre de turno y conciliación. */
export const TOLERANCIA_EFECTIVO = 1.5

/**
 * Cuadre del arqueo vs objetivo Rubia Motors (fondo inicial + ventas neto − egresos):
 *
 *   Δ = CONTADO − OBJETIVO
 *
 * El fondo con que ARRANCÓ el cajón está en el objetivo (se vuelve a contar).
 * El fondo que se DEJA sale del contado: es un recorte para el próximo turno
 * y no mueve el cuadre.
 * Solo afecta el reparto a administración:
 *   restoAdmin = contado − fondo
 *
 * Pseudocódigo:
 *   delta = contado − objetivo
 *   if |delta| ≤ tol                              → cuadra
 *   if 0 < delta ≤ DIFERENCIA_CONTEO_MAX          → sobrante absorbido → admin
 *   if −DIFERENCIA_CONTEO_MAX ≤ delta < 0         → faltante absorbido (conteo)
 *   if delta < −DIFERENCIA_CONTEO_MAX             → faltante a justificar
 *   if delta > DIFERENCIA_CONTEO_MAX              → sobrante a justificar
 */
export function cuadreArqueoConFondo(input: {
  contado: number
  objetivo: number | null
  /** Solo metadato / reparto admin; no altera el delta del cuadre. */
  fondoDejado?: number
  tolerancia?: number
  diferenciaConteoMax?: number
}): {
  objetivoConteo: number | null
  delta: number | null
  esFaltante: boolean
  esSobrante: boolean
  sobranteAbsorbido: boolean
  faltanteAbsorbido: boolean
  montoFaltante: number
  montoSobrante: number
  cuadra: boolean
  cubiertoPorFondo: number
} {
  const tol = input.tolerancia ?? TOLERANCIA_EFECTIVO
  const diffMax = input.diferenciaConteoMax ?? DIFERENCIA_CONTEO_MAX
  const contado = Math.max(0, input.contado || 0)
  const fondo = Math.max(0, input.fondoDejado || 0)
  // Sin objetivo no hay cuadre. Contado 0 con objetivo > 0 sí es faltante (no se ignora).
  if (input.objetivo == null || (contado <= 0 && input.objetivo <= tol)) {
    return {
      objetivoConteo: null,
      delta: null,
      esFaltante: false,
      esSobrante: false,
      sobranteAbsorbido: false,
      faltanteAbsorbido: false,
      montoFaltante: 0,
      montoSobrante: 0,
      cuadra: false,
      cubiertoPorFondo: 0
    }
  }
  const objetivo = Math.max(0, input.objetivo)
  // Cuadre = contado vs ventas/objetivo. El fondo no mueve el delta.
  const objetivoConteo = objetivo
  const delta = contado - objetivoConteo
  const sobranteAbsorbido = delta > tol && delta <= diffMax
  const faltanteAbsorbido = delta < -tol && delta >= -diffMax
  const esFaltante = delta < -diffMax
  const esSobrante = delta > diffMax
  return {
    objetivoConteo,
    delta,
    esFaltante,
    esSobrante,
    sobranteAbsorbido,
    faltanteAbsorbido,
    montoFaltante: esFaltante || faltanteAbsorbido ? Math.abs(delta) : 0,
    montoSobrante: esSobrante || sobranteAbsorbido ? delta : 0,
    cuadra: Math.abs(delta) <= tol || sobranteAbsorbido || faltanteAbsorbido,
    cubiertoPorFondo: Math.min(fondo, contado)
  }
}

/** @deprecated usar DIFERENCIA_CONTEO_MAX */
export const SOBRANTE_CONTEO_MAX = DIFERENCIA_CONTEO_MAX

export function fondoMontoParaCaja(caja: Pick<CajaRegistro, 'slug' | 'fondo_fijo'>): number {
  return fondoFijoEfectivo(caja)
}

/** Fondo estipulado en el arqueo para dejar en la otra caja operativa. */
export function fondoParaOtraCajaDesdeArqueo(
  arqueo: { saldos?: Record<string, unknown> | null } | null | undefined
): { monto: number; destinoSlug: string | null } | null {
  const s = arqueo?.saldos
  if (!s || typeof s !== 'object') return null
  const raw = s.fondo_para_otra_caja
  if (raw == null || raw === '') return null
  const monto = Number(raw)
  if (!Number.isFinite(monto) || monto < 0) return null
  const dest = s.fondo_destino_slug
  return {
    monto,
    destinoSlug: dest != null && String(dest).trim() ? String(dest) : null
  }
}

/** Payload de saldos para marcar el fondo dejado (distinto del contado / resto a admin). */
export function saldosFondoOtraCaja(input: {
  monto: number
  destinoSlug: string | null
  destinoNombre?: string | null
}): Record<string, unknown> {
  const monto = Math.max(0, Number(input.monto) || 0)
  const destinoSlug = input.destinoSlug?.trim() || null
  return {
    fondo_para_otra_caja: monto,
    fondo_destino_slug: destinoSlug,
    fondo_destino_nombre: input.destinoNombre?.trim() || null,
    /** Marca explícita: no confundir con efectivo contado ni con pase a admin. */
    fondo_tipo: 'dejar_otra_caja',
    fondo_etiqueta: destinoSlug
      ? `Fondo dejado → ${input.destinoNombre?.trim() || destinoSlug}`
      : 'Fondo dejado en otra caja'
  }
}

export type ConciliacionCierreTurno = {
  ok: boolean
  alertas: string[]
  avisos: string[]
}

export function conciliarCierreTurno(input: {
  calc: CierreTurnoCalculado
  cierre?: CajaCierre | null
  arqueoTotal?: number | null
  tolerancia?: number
}): ConciliacionCierreTurno {
  const { calc, cierre, arqueoTotal } = input
  const tol = Math.max(input.tolerancia ?? 0, TOLERANCIA_EFECTIVO)
  const alertas: string[] = []
  const avisos: string[] = []
  const fmt = (n: number) => n.toLocaleString('es-AR')

  const arqueoEsperado = calc.arqueo_efectivo + calc.arqueo_otros
  if (arqueoTotal != null && Math.abs(arqueoTotal - arqueoEsperado) > tol) {
    alertas.push(
      `Arqueo registrado ($${fmt(arqueoTotal)}) no coincide con montos del cierre de turno ($${fmt(arqueoEsperado)}).`
    )
  }

  const repartoEf = calc.fondo_monto + calc.resto_efectivo
  const difEf = calc.arqueo_efectivo - repartoEf
  if (Math.abs(difEf) > tol) {
    if (difEf < 0) {
      alertas.push(
        `Efectivo insuficiente: arqueo $${fmt(calc.arqueo_efectivo)} no alcanza para fondo $${fmt(calc.fondo_monto)} + resto admin $${fmt(calc.resto_efectivo)}.`
      )
    } else {
      alertas.push(
        `Efectivo sin asignar: arqueo $${fmt(calc.arqueo_efectivo)} supera fondo + resto ($${fmt(repartoEf)}).`
      )
    }
  }

  if (cierre) {
    if (Math.abs((cierre.ef_contado || 0) - calc.arqueo_efectivo) > tol) {
      alertas.push(
        `Cierre del día: efectivo contado ($${fmt(cierre.ef_contado || 0)}) ≠ arqueo ($${fmt(calc.arqueo_efectivo)}).`
      )
    }
    if (Math.abs((cierre.egr_ef || 0) - calc.egresos_aprobados_ef) > tol) {
      alertas.push(
        `Cierre: egresos efectivo ($${fmt(cierre.egr_ef || 0)}) ≠ egresos aprobados ($${fmt(calc.egresos_aprobados_ef)}).`
      )
    }
  } else {
    avisos.push(
      'No hay cierre de caja cargado para esta fecha/caja; conviene registrarlo para conciliar.'
    )
  }

  return { ok: alertas.length === 0, alertas, avisos }
}

export function buildMovimientosCierreTurno(opts: {
  lote: Pick<CajaTransferenciaLote, 'id' | 'fecha' | 'hora' | 'origen_slug' | 'caja_fondo_destino_slug'>
  calc: CierreTurnoCalculado
  montosAntes: {
    origen_efectivo: number
    origen_otros: number
    fondo_dest_efectivo: number
    fondo_dest_otros: number
    admin_dest_efectivo: number
    admin_dest_otros: number
  }
  adminSlug: string
  planillaNombre?: string
  usuarioNombre: string
  usuarioId?: number
}): Array<Omit<import('./types').CajaMovimiento, 'id' | 'created_at'>> {
  const { lote, calc, montosAntes, adminSlug, planillaNombre, usuarioNombre, usuarioId } = opts
  const base = {
    fecha: lote.fecha,
    hora: lote.hora ?? null,
    id_usuario: usuarioId ?? null,
    usuario_nombre: usuarioNombre,
    origen_importacion: 'manual' as const,
    id_lote: lote.id
  }

  const movs: Array<Omit<import('./types').CajaMovimiento, 'id' | 'created_at'>> = []

  if (calc.fondo_monto > 0 && lote.origen_slug !== lote.caja_fondo_destino_slug) {
    const paseFondo = calcularPaseTrazabilidad({
      origen_efectivo_antes: montosAntes.origen_efectivo,
      origen_otros_antes: montosAntes.origen_otros,
      destino_efectivo_antes: montosAntes.fondo_dest_efectivo,
      destino_otros_antes: montosAntes.fondo_dest_otros,
      pase_efectivo: calc.fondo_monto,
      pase_otros: 0
    })
    movs.push({
      ...base,
      concepto: 'Pase de caja',
      tipo_movimiento: 'traspaso',
      subtipo_pase: 'fondo',
      origen_slug: lote.origen_slug,
      destino_slug: lote.caja_fondo_destino_slug,
      efectivo: calc.fondo_monto,
      otros: 0,
      observacion: `Cierre de turno — traspaso de fondo de caja ($${calc.fondo_monto.toLocaleString('es-AR')})`,
      ...spreadTrazabilidad(paseFondo)
    })
  }

  if (calc.resto_efectivo > 0 || calc.resto_otros > 0) {
    const paseAdmin = calcularPaseTrazabilidad({
      origen_efectivo_antes: montosAntes.origen_efectivo - calc.fondo_monto,
      origen_otros_antes: montosAntes.origen_otros,
      destino_efectivo_antes: montosAntes.admin_dest_efectivo,
      destino_otros_antes: montosAntes.admin_dest_otros,
      pase_efectivo: calc.resto_efectivo,
      pase_otros: calc.resto_otros
    })
    movs.push({
      ...base,
      concepto: 'Pase de caja',
      tipo_movimiento: 'traspaso',
      subtipo_pase: 'resto_admin',
      origen_slug: lote.origen_slug,
      destino_slug: adminSlug,
      efectivo: calc.resto_efectivo,
      otros: calc.resto_otros,
      observacion: planillaNombre
        ? `Cierre de turno — resto a administración. Planilla: ${planillaNombre}`
        : 'Cierre de turno — resto a administración',
      ...spreadTrazabilidad(paseAdmin)
    })
  }

  return movs
}

function spreadTrazabilidad(c: ReturnType<typeof calcularPaseTrazabilidad>) {
  return {
    origen_efectivo_antes: c.origen_efectivo_antes,
    origen_otros_antes: c.origen_otros_antes,
    destino_efectivo_antes: c.destino_efectivo_antes,
    destino_otros_antes: c.destino_otros_antes,
    origen_efectivo_despues: c.origen_efectivo_despues,
    origen_otros_despues: c.origen_otros_despues,
    destino_efectivo_despues: c.destino_efectivo_despues,
    destino_otros_despues: c.destino_otros_despues
  }
}

export function totalEgresosAprobados(solicitudes: CajaEgresoSolicitud[]): {
  efectivo: number
  otros: number
} {
  // Solo egresos con ticket (movimiento ejecutado).
  const aprob = solicitudes.filter((s) => s.estado === 'aprobado' && !!s.url_ticket)
  return {
    efectivo: aprob.reduce((s, x) => s + (x.monto_efectivo || 0), 0),
    otros: aprob.reduce((s, x) => s + (x.monto_otros || 0), 0)
  }
}

export function hayEgresosPendientes(solicitudes: CajaEgresoSolicitud[]): boolean {
  return solicitudes.some(
    (s) =>
      s.estado === 'pendiente' || (s.estado === 'aprobado' && !s.url_ticket)
  )
}

export type EgresosDelDiaFuente = 'solicitudes' | 'movimientos' | 'cierre' | 'ninguno'

export type EgresosDelDiaResumen = {
  solicitudes: CajaEgresoSolicitud[]
  totales: { efectivo: number; otros: number }
  fuente: EgresosDelDiaFuente
  movimientosEgreso: CajaMovimiento[]
  cierreDia: CajaCierre | null
}

/** Totales de egresos del día: solicitudes aprobadas, o movimientos/cierre si no hay solicitudes. */
export async function egresosDelDiaParaCierreTurno(
  fecha: string,
  cajaSlug: string
): Promise<EgresosDelDiaResumen> {
  // Import diferido: el repositorio carga Supabase y así la lógica pura se puede testear en Node.
  const { getCierreFechaCaja, listCierres, listEgresoSolicitudes, listMovimientos } = await import('./cajaRepository')
  const solicitudes = await listEgresoSolicitudes({ fecha, cajaSlug })
  const fromSol = totalEgresosAprobados(solicitudes)
  const hayAprobados = solicitudes.some((s) => s.estado === 'aprobado' && !!s.url_ticket)
  if (hayAprobados) {
    return {
      solicitudes,
      totales: fromSol,
      fuente: 'solicitudes',
      movimientosEgreso: [],
      cierreDia: null
    }
  }

  const movs = await listMovimientos()
  const movimientosEgreso = movs.filter((m) => {
    if (m.fecha.slice(0, 10) !== fecha) return false
    if (!mismoCajaSlug(m.origen_slug, cajaSlug)) return false
    if (m.tipo_movimiento === 'egreso') return true
    if (/egreso/i.test(m.concepto)) return true
    if (
      mismoCajaSlug(m.destino_slug, 'admin') &&
      (m.efectivo > 0 || m.otros > 0)
    ) {
      return !/pase de caja|cierre de turno/i.test(m.concepto)
    }
    return false
  })
  const fromMov = {
    efectivo: movimientosEgreso.reduce((s, m) => s + (m.efectivo || 0), 0),
    otros: movimientosEgreso.reduce((s, m) => s + (m.otros || 0), 0)
  }
  if (fromMov.efectivo > 0 || fromMov.otros > 0) {
    return {
      solicitudes,
      totales: fromMov,
      fuente: 'movimientos',
      movimientosEgreso,
      cierreDia: null
    }
  }

  const cierres = await listCierres()
  const cierreDia = getCierreFechaCaja(cierres, fecha, cajaSlug)
  if (cierreDia && cierreDia.egr_ef > 0) {
    return {
      solicitudes,
      totales: {
        efectivo: cierreDia.egr_ef || 0,
        otros: 0
      },
      fuente: 'cierre',
      movimientosEgreso: [],
      cierreDia
    }
  }

  return {
    solicitudes,
    totales: fromSol,
    fuente: 'ninguno',
    movimientosEgreso: [],
    cierreDia: cierreDia ?? null
  }
}

/** Caja que recibe el fondo dejado.
 * Por defecto queda en la **misma** caja del arqueo (próximo turno del titular).
 * Antes se tomaba la primera alfabética y desviaba el fondo. */
export function cajaFondoDestinoPorDefecto(
  origenSlug: string,
  cajas: CajaRegistro[]
): string {
  if (origenSlug && cajas.some((c) => c.slug === origenSlug)) return origenSlug
  const op = cajas.filter((c) => c.slug !== 'admin' && c.slug !== 'vuelto' && c.activa !== false)
  return op[0]?.slug ?? ''
}
