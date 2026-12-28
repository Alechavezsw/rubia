import * as THREE from 'three'
import { motorArmado } from './motor3d'
import { bloque, cilindro, superficie, tubo, unir, type Acabado, type Movimiento, type P3, type Pieza } from './piezas'
import { PARTE, type ParteId, type Silueta } from './revision'

/**
 * Geometría del auto, calculada: sin archivos para bajar y con cada panel separado para poder tocarlo.
 * Medidas en metros. El frente mira a +x, arriba es +y y el lado derecho (de quien maneja) es +z.
 */

type Medidas = {
  a: number; b: number; bajo: number; cintura: [frente: number, base: number, cola: number]; techo: number
  /** Base del parabrisas, techo adelante, techo atrás, base de la luneta. */
  xA: number; xB: number; xC: number; xD: number
  rueda: number; ejeDel: number; ejeTras: number; cola: 'baul' | 'porton' | 'caja'
}
const MEDIDAS: Record<Silueta, Medidas> = {
  auto: { a: 2.2, b: 0.9, bajo: 0.25, cintura: [0.75, 0.93, 0.99], techo: 1.43, xA: 1.0, xB: 0.22, xC: -0.92, xD: -1.62, rueda: 0.335, ejeDel: 1.36, ejeTras: -1.34, cola: 'baul' },
  suv: { a: 2.22, b: 0.94, bajo: 0.34, cintura: [0.93, 1.1, 1.15], techo: 1.7, xA: 1.04, xB: 0.42, xC: -1.7, xD: -2.02, rueda: 0.385, ejeDel: 1.36, ejeTras: -1.32, cola: 'porton' },
  pickup: { a: 2.62, b: 0.95, bajo: 0.42, cintura: [1.02, 1.16, 1.16], techo: 1.8, xA: 1.2, xB: 0.6, xC: -0.62, xD: -0.84, rueda: 0.41, ejeDel: 1.68, ejeTras: -1.62, cola: 'caja' }
}
const N = 4 // Redondez de la planta: 2 es una elipse, infinito un rectángulo.
const mezcla = THREE.MathUtils.lerp

export function construir(silueta: Silueta): Pieza[] {
  const m = MEDIDAS[silueta]
  const piezas: Pieza[] = []
  const poner = (parte: ParteId | null, acabado: Acabado, geo: THREE.BufferGeometry, mov?: Movimiento) => piezas.push({ parte, acabado, geo, capa: parte ? PARTE[parte].capa : 'fuera', mov })
  const arco = m.rueda + 0.075
  const lados = [['i', -1], ['d', 1]] as const

  // ---- Paredes: la planta es un rectángulo muy redondeado que se mete arriba y abajo ----
  const cintura = (x: number) => {
    const [frente, base, cola] = m.cintura
    if (x > m.xA) return mezcla(base, frente, Math.min(1, (x - m.xA) / (m.a - m.xA)) ** 1.7)
    return mezcla(base, cola, Math.min(1, (m.xA - x) / (m.xA + m.a)))
  }
  const perfil = (h: number) =>
    0.018 * Math.sin(Math.PI * h) - 0.06 * Math.max(0, 1 - h / 0.28) ** 2 - 0.065 * Math.max(0, (h - 0.84) / 0.16) ** 2 + 0.014 * Math.exp(-(((h - 0.7) / 0.06) ** 2))
  const largo = (h: number, frente: boolean) => m.a + perfil(h) - (frente ? 0.13 : 0.07) * h * h
  const ancho = (h: number) => m.b + perfil(h)
  const zDe = (x: number, h: number) => ancho(h) * Math.max(0, 1 - Math.min(1, Math.abs(x) / largo(h, x > 0)) ** N) ** (1 / N)
  const xDe = (z: number, h: number, frente: boolean) => (frente ? 1 : -1) * largo(h, frente) * Math.max(0, 1 - Math.min(1, Math.abs(z) / ancho(h)) ** N) ** (1 / N)
  const altura = (x: number, h: number) => mezcla(m.bajo, cintura(x), h)
  const abajo = (x: number) => {
    for (const eje of [m.ejeDel, m.ejeTras]) {
      const d = Math.abs(x - eje)
      if (d < arco) return Math.max(m.bajo, m.rueda + Math.sqrt(arco * arco - d * d))
    }
    return m.bajo
  }
  const costado = (x0: number, x1: number, s: number, off = 0) =>
    superficie(Math.ceil(Math.abs(x1 - x0) * 46), 26, (u, v) => {
      const x = mezcla(x0, x1, u)
      const y = mezcla(abajo(x), cintura(x), v)
      return [x, y, s * (zDe(x, (y - m.bajo) / (cintura(x) - m.bajo)) + off)]
    })
  const borde = { del: m.ejeDel + arco + 0.035, tras: m.ejeTras - arco - 0.035 }
  /** Frente o cola: z va de z0 a z1 en fracción del semiancho; ±2 llega hasta el costado. */
  const punta = (frente: boolean, z0: number, z1: number, h0: number, h1: number, off = 0, nu = 40) => {
    const xb = frente ? borde.del : borde.tras
    const ang = (z: number, h: number) => {
      const max = Math.acos(Math.min(1, Math.abs(xb) / largo(h, frente)) ** (N / 2))
      return Math.abs(z) >= 2 ? Math.sign(z) * max : Math.sign(z) * Math.min(max, Math.asin(Math.min(1, Math.abs(z)) ** (N / 2)))
    }
    return superficie(nu, 16, (u, v) => {
      const h = mezcla(h0, h1, v)
      const t = mezcla(ang(z0, h), ang(z1, h), u)
      const x = (frente ? 1 : -1) * (largo(h, frente) + off) * Math.cos(t) ** (2 / N)
      const z = Math.sign(t) * (ancho(h) + off) * Math.abs(Math.sin(t)) ** (2 / N)
      return [x, altura(x, h), z]
    })
  }

  // ---- Costados ----
  const j = 0.006 // Media luz entre paneles.
  const p1 = m.ejeDel - arco - 0.05
  const p2 = silueta === 'pickup' ? 0.2 : silueta === 'suv' ? -0.12 : -0.16
  const p3 = silueta === 'pickup' ? m.xD + 0.08 : m.ejeTras + arco * 0.72
  for (const [l, s] of lados) {
    poner(`guardabarros-${l}`, 'pintura', costado(p1 + j, borde.del - j, s))
    poner(`puerta-d${l}`, 'pintura', costado(p2 + j, p1 - j, s))
    poner(`puerta-t${l}`, 'pintura', costado(p3 + j, p2 - j, s))
    poner(`lateral-${l}`, 'pintura', costado(borde.tras + j, p3 - j, s))
    poner(null, 'negro', costado(borde.tras - 0.02, borde.del + 0.02, s, -0.032))
    for (const [id, x] of [[`puerta-d${l}`, p2 + 0.16], [`puerta-t${l}`, p3 + 0.2]] as const)
      poner(id as ParteId, 'negro', bloque(0.2, 0.03, 0.035, x, altura(x, 0.83), s * (zDe(x, 0.83) + 0.012), 0.014))
    // Zócalo
    poner(null, 'negro', bloque(m.ejeDel - m.ejeTras - arco * 2, 0.07, 0.06, (m.ejeDel + m.ejeTras) / 2, m.bajo, s * (m.b - 0.06), 0.02))
    const ex = m.xA - 0.2
    const espejo = new THREE.SphereGeometry(1, 24, 16).scale(0.075, 0.075, 0.115).translate(ex, cintura(ex) + 0.1, s * (m.b + 0.1))
    poner(`espejo-${l}`, 'pintura', espejo)
    poner(`espejo-${l}`, 'negro', bloque(0.05, 0.03, 0.16, ex, cintura(ex) + 0.035, s * (m.b + 0.01), 0.012))
  }

  // ---- Frente y cola ----
  poner('paragolpes-del', 'pintura', punta(true, -2, 2, 0, 0.985, 0, 72))
  poner('paragolpes-del', 'negro', punta(true, -0.5, 0.5, 0.52, 0.8, 0.008))
  for (const h of [0.59, 0.66, 0.73]) poner('paragolpes-del', 'metal', punta(true, -0.47, 0.47, h, h + 0.022, 0.016))
  poner('paragolpes-del', 'negro', punta(true, -0.74, 0.74, 0.08, 0.32, 0.008))
  poner(null, 'negro', punta(true, -2, 2, 0, 0.97, -0.032))
  poner(null, 'negro', punta(false, -2, 2, 0, 0.97, -0.032))
  const alto = m.cola === 'baul' ? 0.52 : 0.4
  const cz = 0.76
  poner('paragolpes-tras', 'pintura', punta(false, -2, 2, 0, alto - 0.008, 0, 72))
  poner('paragolpes-tras', 'negro', punta(false, -0.8, 0.8, 0.04, 0.2, 0.008))
  poner('baul', 'pintura', punta(false, -cz + 0.008, cz - 0.008, alto + 0.008, 0.985))
  for (const [l, s] of lados) {
    poner(`lateral-${l}`, 'pintura', punta(false, s * cz, s * 2, alto + 0.008, 0.985))
    poner(`faro-${l}`, 'goma', punta(true, s * 0.55, s * 0.985, 0.56, 0.86, 0.01))
    poner(`faro-${l}`, 'faro', unir([punta(true, s * 0.57, s * 0.98, 0.8, 0.845, 0.016), punta(true, s * 0.62, s * 0.74, 0.62, 0.75, 0.016), punta(true, s * 0.8, s * 0.9, 0.62, 0.75, 0.016)]))
    poner(`piloto-${l}`, 'piloto', punta(false, s * (cz + 0.012), s * 0.985, m.cola === 'baul' ? 0.64 : 0.5, m.cola === 'baul' ? 0.88 : 0.92, 0.012))
  }
  if (m.cola !== 'caja') poner('baul', 'piloto', punta(false, -cz + 0.02, cz - 0.02, 0.77, 0.81, 0.01))
  for (const frente of [true, false]) {
    const h = frente ? 0.42 : m.cola === 'baul' ? 0.36 : 0.28
    const x = xDe(0, h, frente)
    const g = new THREE.PlaneGeometry(0.42, 0.14).rotateY(frente ? Math.PI / 2 : -Math.PI / 2)
    poner(frente ? 'paragolpes-del' : 'paragolpes-tras', 'patente', g.translate(x + (frente ? 0.02 : -0.02), altura(x, h), 0))
  }

  // ---- Capot y tapa del baúl: de la base del vidrio al borde redondeado ----
  const tapa = (frente: boolean, base: (s: number) => number, off = 0) =>
    superficie(56, 22, (u, v) => {
      const s = Math.sin((u - 0.5) * Math.PI)
      const x0 = base(s)
      const zFin = s * ancho(1) * 0.985
      const x = mezcla(x0, xDe(zFin, 1, frente), v)
      const z = mezcla(s * zDe(x0, 1), zFin, v)
      const lado = Math.min(1, Math.abs(z) / Math.max(0.01, zDe(x, 1)))
      const nervio = frente ? 0.012 * Math.exp(-(((Math.abs(s) - 0.62) / 0.07) ** 2)) * (1 - v) : 0
      return [x, cintura(x) + 0.045 * (1 - lado ** 4) * (1 - v ** 3) + nervio + off, z]
    })
  const comba = (s: number) => 1 - s * s
  const pieVidrio = (s: number) => m.xA + 0.13 * comba(s)
  const pieLuneta = (s: number) => m.xD - 0.08 * comba(s)
  poner('capot', 'pintura', tapa(true, (s) => pieVidrio(s) + 0.02))
  poner(null, 'negro', tapa(true, pieVidrio, -0.03))
  if (m.cola === 'baul') {
    poner('baul', 'pintura', tapa(false, (s) => pieLuneta(s) - 0.02))
    poner(null, 'negro', tapa(false, pieLuneta, -0.03))
  }
  if (m.cola === 'caja') {
    // Caja de carga: piso y paredes por dentro, con el borde a la vista.
    const xf = -m.a + 0.17
    const largoCaja = m.xD - 0.1 - xf
    const mitad = (m.xD - 0.1 + xf) / 2
    poner(null, 'negro', bloque(largoCaja, 0.04, m.b * 1.6, mitad, 0.72, 0, 0.01))
    poner(null, 'negro', bloque(0.05, 0.42, m.b * 1.8, m.xD - 0.12, 0.93, 0, 0.01))
    poner('baul', 'pintura', bloque(0.09, 0.46, m.b * 1.32, xf - 0.02, 0.935, 0, 0.02))
    for (const [l, s] of lados) {
      poner(`lateral-${l}`, 'pintura', superficie(30, 1, (u, w) => { const x = mezcla(xf, m.xD - 0.1, u); return [x, mezcla(0.72, cintura(x), w), s * (zDe(x, 1) - 0.1)] }))
      poner(`lateral-${l}`, 'pintura', superficie(40, 1, (u, w) => { const x = mezcla(xf - 0.06, m.xD - 0.06, u); return [x, cintura(x) + 0.004, s * (zDe(x, 1) - 0.1 * w)] }))
    }
  }

  // ---- Cabina ----
  const semiTecho = m.b * 0.73
  const alturaTecho = (x: number) => m.techo - 0.055 * (Math.abs(x - (m.xB + m.xC) / 2) / ((m.xB - m.xC) / 2)) ** 2.8
  const filoDel = (s: number): P3 => [m.xB + 0.09 * comba(s), alturaTecho(m.xB) + 0.045 * comba(s), s * semiTecho]
  const filoTras = (s: number): P3 => [m.xC - 0.06 * comba(s), alturaTecho(m.xC) + 0.045 * comba(s), s * semiTecho]
  const mezcla3 = (p: P3, q: P3, t: number): P3 => [mezcla(p[0], q[0], t), mezcla(p[1], q[1], t), mezcla(p[2], q[2], t)]
  const frontal = (delantero: boolean, s0: number, s1: number, v0: number, v1: number, off = 0) =>
    superficie(30, 14, (u, w) => {
      const s = mezcla(s0, s1, u)
      const v = mezcla(v0, v1, w)
      const x = delantero ? pieVidrio(s) : pieLuneta(s)
      const lateral = zDe(delantero ? m.xA : m.xD, 1) - 0.025
      const pie: P3 = [x, cintura(x) + 0.02 * comba(s), s * lateral]
      const p = mezcla3(pie, delantero ? filoDel(s) : filoTras(s), v)
      const salida = (delantero ? 1 : -1) * (0.035 * Math.sin(Math.PI * v) * comba(s) + off)
      return [p[0] + salida, p[1] + Math.abs(salida) * 0.5 * Math.sign(off || 1), p[2]]
    })
  const ventana = (s: number, u0: number, u1: number, v0: number, v1: number, off = 0) =>
    superficie(26, 12, (a, w) => {
      const u = mezcla(u0, u1, a)
      const v = mezcla(v0, v1, w)
      const xb = mezcla(m.xA, m.xD, u)
      const xt = mezcla(m.xB, m.xC, u)
      const p = mezcla3([xb, cintura(xb), zDe(xb, 1) - 0.025], [xt, alturaTecho(xt), semiTecho], v)
      return [p[0], p[1], s * (p[2] + 0.035 * Math.sin(Math.PI * v) * Math.sqrt(Math.max(0, Math.sin(Math.PI * u))) + off)]
    })
  const techo = (off: number) =>
    superficie(26, 30, (u, v) => {
      const s = u * 2 - 1
      const x = mezcla(filoDel(s)[0], filoTras(s)[0], v)
      return [x, alturaTecho(Math.max(m.xC, Math.min(m.xB, x))) + 0.045 * comba(s) + off, s * (semiTecho + (off < 0 ? -0.01 : 0))]
    })
  poner('techo', 'pintura', techo(0.004))
  poner(null, 'negro', techo(-0.02))
  poner('parabrisas', 'vidrio', frontal(true, -0.93, 0.93, 0.03, 0.96, 0.012))
  poner(null, 'negro', unir([frontal(true, -1, -0.93, 0, 1), frontal(true, 0.93, 1, 0, 1)]))
  poner('luneta', 'vidrio', frontal(false, -0.88, 0.88, 0.08, 0.92, 0.012))
  poner(m.cola === 'porton' ? 'baul' : 'techo', 'pintura', unir([
    frontal(false, -1, -0.88, 0, 1), frontal(false, 0.88, 1, 0, 1), frontal(false, -0.88, 0.88, 0.92, 1), frontal(false, -0.88, 0.88, 0, 0.08)
  ]))
  const uMedio = (m.xA - p2) / (m.xA - m.xD)
  const uFin = silueta === 'auto' ? 0.84 : silueta === 'suv' ? 0.93 : 0.9
  for (const [l, s] of lados) {
    poner(`vidrios-${l}`, 'vidrio', unir([ventana(s, 0.085, uMedio - 0.012, 0.05, 0.87, 0.006), ventana(s, uMedio + 0.012, uFin, 0.05, 0.87, 0.006)]))
    // Parantes: el central va en negro; el marco de arriba y el de atrás, del color del auto.
    poner(null, 'negro', unir([ventana(s, uMedio - 0.012, uMedio + 0.012, 0, 0.9), ventana(s, 0.05, uFin, 0, 0.05)]))
    poner('techo', 'pintura', unir([ventana(s, 0, 0.085, 0, 1, 0.003), ventana(s, uFin, 1, 0, 1, 0.003), ventana(s, 0.085, uFin, 0.87, 1, 0.003)]))
  }
  if (silueta === 'suv') for (const s of [-1, 1]) poner('techo', 'metal', tubo([[0.3, m.techo - 0.04, s * 0.6], [0.1, m.techo + 0.025, s * 0.6], [-1.3, m.techo + 0.025, s * 0.6], [-1.5, m.techo - 0.04, s * 0.6]], 0.014))

  // ---- Ruedas ----
  const r = m.rueda
  const goma = new THREE.LatheGeometry([[0.63, -0.1], [0.9, -0.115], [0.985, -0.09], [1, -0.05], [1, 0.05], [0.985, 0.09], [0.9, 0.115], [0.63, 0.1]].map(([x, y]) => new THREE.Vector2(x * r, y)), 48).rotateX(Math.PI / 2)
  const rayos: THREE.BufferGeometry[] = [new THREE.TorusGeometry(r * 0.64, 0.014, 10, 48).translate(0, 0, 0.095), cilindro(0.055, 0.03, 0, 0, 0.085)]
  for (let i = 0; i < 5; i++)
    for (const d of [-0.13, 0.13]) rayos.push(bloque(0.028, r * 0.6, 0.028, 0, r * 0.34, 0.075, 0.01).rotateZ((i / 5) * Math.PI * 2 + d))
  const llanta = unir(rayos)
  // Pasarruedas: tapa el hueco del arco por dentro.
  for (const eje of [m.ejeDel, m.ejeTras])
    for (const s of [-1, 1])
      poner(null, 'negro', unir([
        superficie(28, 1, (u, w) => [eje + arco * Math.cos(Math.PI * u), r + arco * Math.sin(Math.PI * u), s * mezcla(m.b - 0.04, m.b - 0.42, w)]),
        superficie(28, 1, (u, w) => [eje + arco * w * Math.cos(Math.PI * u), r + arco * w * Math.sin(Math.PI * u), s * (m.b - 0.42)])
      ]))
  const fondo = unir([cilindro(r * 0.62, 0.06, 0, 0, 0)])
  for (const [e, x] of [['d', m.ejeDel], ['t', m.ejeTras]] as const)
    for (const [l, s] of lados) {
      const id = `rueda-${e}${l}` as ParteId
      const ubicar = (g: THREE.BufferGeometry) => {
        const c = g.clone()
        if (s < 0) c.rotateY(Math.PI)
        return c
      }
      const rodar: Movimiento = (t, o) => { o.position.set(x, r, s * (m.b - 0.125)); o.rotation.z = -t * 0.35 }
      poner(id, 'goma', ubicar(goma), rodar)
      poner(id, 'metal', ubicar(llanta), rodar)
      poner(id, 'negro', ubicar(fondo), rodar)
    }
  poner(null, 'negro', bloque(borde.del - borde.tras, 0.05, m.b * 1.35, (borde.del + borde.tras) / 2, m.bajo + 0.05, 0, 0.02))

  // ---- Por dentro ----
  const d = (parte: ParteId, acabado: Acabado, ...gs: THREE.BufferGeometry[]) => poner(parte, acabado, unir(gs))
  const piso = m.bajo + 0.11
  const xm = m.ejeDel + 0.02
  const ym = m.bajo + 0.36
  // Va cruzado: la distribución mira al lado izquierdo y el volante, a la caja.
  for (const g of motorArmado()) poner('motor', g.acabado, g.geo.rotateY(Math.PI / 2).scale(0.42, 0.42, 0.42).translate(xm, m.bajo + 0.17, -0.05))
  d('bateria', 'goma', bloque(0.2, 0.18, 0.26, xm - 0.06, ym + 0.13, 0.5, 0.015), cilindro(0.018, 0.04, xm - 0.06, ym + 0.24, 0.42, 'y'), cilindro(0.018, 0.04, xm - 0.06, ym + 0.24, 0.58, 'y'))
  const xr = m.a - 0.3
  const yr = m.bajo + 0.3
  d('radiador', 'metal', ...Array.from({ length: 15 }, (_, i) => bloque(0.045, 0.32, 0.01, xr, yr, -0.455 + i * 0.065, 0.004)), ...[-0.17, 0.17].map((y) => bloque(0.055, 0.035, 1.0, xr, yr + y, 0, 0.012)))
  d('radiador', 'negro', bloque(0.05, 0.4, 0.05, xr, yr, 0.52, 0.015), bloque(0.05, 0.4, 0.05, xr, yr, -0.52, 0.015),
    ...[-0.24, 0.24].flatMap((z) => [new THREE.TorusGeometry(0.15, 0.012, 8, 40).rotateY(Math.PI / 2).translate(xr - 0.06, yr, z), cilindro(0.035, 0.05, xr - 0.06, yr, z, 'x'),
      ...Array.from({ length: 7 }, (_, i) => bloque(0.012, 0.12, 0.045, 0, 0.085, 0, 0.005).rotateY(0.5).rotateX((i / 7) * Math.PI * 2).translate(xr - 0.06, yr, z))]))
  d('caja', 'aluminio', cilindro(0.17, 0.12, xm - 0.02, m.bajo + 0.17, -0.42, 'z', 0.12), bloque(0.22, 0.2, 0.24, xm - 0.04, m.bajo + 0.17, -0.58, 0.05), cilindro(0.09, 0.14, xm - 0.17, m.bajo + 0.12, -0.42))
  d('escape', 'hierro', tubo([[xm - 0.24, m.bajo + 0.25, 0.1], [xm - 0.4, piso - 0.02, 0.18], [xm - 0.8, piso - 0.05, 0.2], [0, piso - 0.05, 0.2], [m.ejeTras + 0.4, piso - 0.03, 0.3], [m.ejeTras - 0.3, piso + 0.02, 0.48], [-m.a + 0.06, piso, 0.52]], 0.03, 110))
  d('escape', 'metal', bloque(0.42, 0.13, 0.2, -0.45, piso - 0.04, 0.24, 0.06), bloque(0.26, 0.15, 0.36, m.ejeTras - 0.38, piso + 0.03, 0.42, 0.07), cilindro(0.042, 0.12, -m.a + 0.08, piso, 0.52, 'x'))

  for (const [f, x] of [['del', m.ejeDel], ['tras', m.ejeTras]] as const) {
    const pinzas: THREE.BufferGeometry[] = []
    const resortes: THREE.BufferGeometry[] = []
    const brazos: THREE.BufferGeometry[] = [f === 'del' ? tubo([[x - 0.12, r + 0.06, -m.b + 0.42], [x - 0.24, r - 0.02, -0.4], [x - 0.24, r - 0.02, 0.4], [x - 0.12, r + 0.06, m.b - 0.42]], 0.013, 60) : bloque(0.09, 0.07, m.b * 1.3, x + 0.03, r - 0.05, 0, 0.025)]
    for (const s of [-1, 1]) {
      const zd = s * (m.b - 0.24)
      poner(`frenos-${f}`, 'metal', unir([cilindro(r * 0.56, 0.009, 0, 0, 0.012), cilindro(r * 0.56, 0.009, 0, 0, -0.012), cilindro(r * 0.24, 0.06, 0, 0, s * 0.02),
        ...Array.from({ length: 20 }, (_, i) => bloque(0.008, r * 0.26, 0.016, 0, r * 0.41, 0, 0.003).rotateZ((i / 20) * Math.PI * 2)),
        ...Array.from({ length: 5 }, (_, i) => cilindro(0.008, 0.05, r * 0.15 * Math.cos((i / 5) * Math.PI * 2), r * 0.15 * Math.sin((i / 5) * Math.PI * 2), s * 0.06))]),
        (t, o) => { o.position.set(x, r, zd); o.rotation.z = -t * 0.35 })
      pinzas.push(bloque(0.08, 0.17, 0.09, x - r * 0.46, r + 0.03, zd, 0.025), cilindro(0.028, 0.03, x - r * 0.46, r + 0.03, zd - s * 0.05))
      const zs = s * (m.b - 0.37)
      resortes.push(tubo(Array.from({ length: 73 }, (_, i): P3 => [x + 0.066 * Math.cos((i / 72) * Math.PI * 12), r + 0.14 + (i / 72) * 0.27, zs + 0.066 * Math.sin((i / 72) * Math.PI * 12)]), 0.011, 96))
      brazos.push(cilindro(0.03, 0.26, x, r + 0.1, zs, 'y'), cilindro(0.013, 0.24, x, r + 0.32, zs, 'y'), cilindro(0.085, 0.02, x, r + 0.13, zs, 'y'), cilindro(0.075, 0.035, x, r + 0.43, zs, 'y', 0.09),
        tubo([[x + 0.18, r - 0.06, s * 0.3], [x + 0.03, r - 0.09, s * (m.b - 0.34)], [x - 0.16, r - 0.06, s * 0.32]], 0.02, 30))
    }
    d(`frenos-${f}`, 'tapa', ...pinzas)
    d(`susp-${f}`, 'tapa', ...resortes)
    d(`susp-${f}`, 'motor', ...brazos)
  }

  // Habitáculo
  const xs = m.xB - 0.12
  const xt = Math.max(xs - 0.9, (m.cola === 'caja' ? m.xD : m.ejeTras) + 0.5)
  const xv = m.xA - 0.18
  const yv = m.cintura[1] - 0.06
  const respaldo = (gs: THREE.BufferGeometry[], x: number, y: number, z: number) => gs.map((g) => g.rotateZ(0.22).translate(x - 0.2, y + 0.27, z))
  const butaca = (x: number, z: number) => ({
    tela: [
      bloque(0.46, 0.1, 0.3, x + 0.01, piso + 0.25, z, 0.04, 0.08), ...[-1, 1].map((s) => bloque(0.46, 0.13, 0.09, x, piso + 0.265, z + s * 0.19, 0.042, 0.08)),
      ...respaldo([bloque(0.09, 0.52, 0.28, 0, 0.29, 0, 0.04), ...[-1, 1].map((s) => bloque(0.14, 0.46, 0.09, 0.025, 0.27, s * 0.18, 0.042)), bloque(0.085, 0.14, 0.24, 0.005, 0.66, 0, 0.04)], x, piso, z)
    ],
    negro: [...respaldo([bloque(0.04, 0.5, 0.4, -0.05, 0.28, 0, 0.02), ...[-0.06, 0.06].map((w) => cilindro(0.008, 0.12, 0, 0.58, w, 'y'))], x, piso, z), ...[-0.16, 0.16].map((w) => bloque(0.6, 0.025, 0.04, x, piso + 0.05, z + w, 0.008)), bloque(0.4, 0.12, 0.38, x, piso + 0.13, z, 0.03)],
    costura: respaldo([0.14, 0.24, 0.34, 0.44].map((h) => bloque(0.008, 0.008, 0.26, 0.047, h, 0, 0.003)), x, piso, z)
  })
  for (const z of [-0.37, 0.37]) {
    const b = butaca(xs, z)
    d('asientos-del', 'tela', ...b.tela)
    d('asientos-del', 'negro', ...b.negro)
    d('asientos-del', 'cobre', ...b.costura)
  }
  d('asientos-tras', 'tela', bloque(0.48, 0.14, m.b * 1.42, xt, piso + 0.25, 0, 0.05, 0.08),
    ...[-0.43, 0, 0.43].flatMap((z) => [bloque(0.4, 0.05, 0.36, xt + 0.02, piso + 0.325, z, 0.022, 0.08), ...respaldo([bloque(0.13, 0.52, 0.4, 0, 0.29, 0, 0.05), bloque(0.08, 0.13, 0.22, 0, 0.63, 0, 0.04)], xt, piso, z)]))
  d('asientos-tras', 'cobre', ...[-0.43, 0, 0.43].flatMap((z) => respaldo([0.18, 0.32, 0.46].map((h) => bloque(0.008, 0.008, 0.3, 0.068, h, 0, 0.003)), xt, piso, z)))
  const cinta = (x: number, z: number, s: number) => [tubo([[x - 0.42, piso + 0.92, z + s * 0.24], [x - 0.24, piso + 0.75, z + s * 0.14], [x - 0.1, piso + 0.48, z - s * 0.05], [x - 0.08, piso + 0.36, z - s * 0.22]], 0.013, 30), tubo([[x - 0.08, piso + 0.36, z - s * 0.22], [x + 0.02, piso + 0.36, z], [x - 0.1, piso + 0.3, z + s * 0.24]], 0.013, 20)]
  d('cinturones', 'negro', ...[-1, 1].flatMap((s) => [...cinta(xs, s * 0.37, s), ...cinta(xt, s * 0.43, s)]))
  d('cinturones', 'piloto', ...[-1, 1].flatMap((s) => [[xs, 0.37], [xt, 0.43]].map(([x, z]) => bloque(0.045, 0.07, 0.035, x - 0.08, piso + 0.34, s * (z - 0.22), 0.01))))

  // Tablero, instrumentos y volante
  d('tablero', 'goma', bloque(0.3, 0.13, m.b * 1.58, xv, yv + 0.02, 0, 0.055), bloque(0.2, 0.2, m.b * 1.54, xv + 0.04, yv - 0.1, 0, 0.05), bloque(0.17, 0.08, 0.36, xv - 0.05, yv + 0.1, -0.37, 0.035), bloque(0.02, 0.13, 0.34, xv - 0.065, yv - 0.11, 0.4, 0.01))
  d('tablero', 'metal', ...[-0.66, -0.17, 0.2, 0.66].map((z) => bloque(0.012, 0.065, 0.11, xv - 0.15, yv + 0.02, z, 0.005)), bloque(0.01, 0.01, m.b * 1.3, xv - 0.152, yv - 0.035, 0, 0.004), bloque(0.012, 0.015, 0.08, xv - 0.08, yv - 0.08, 0.4, 0.005))
  d('tablero', 'pantalla', ...[-0.44, -0.3].map((z) => cilindro(0.05, 0.01, xv - 0.137, yv + 0.095, z, 'x')))
  const poseVolante = (g: THREE.BufferGeometry) => g.rotateZ(-0.35).translate(xv - 0.31, yv + 0.02, -0.37)
  d('volante', 'goma', poseVolante(new THREE.TorusGeometry(0.175, 0.017, 14, 56).rotateY(Math.PI / 2)), poseVolante(bloque(0.045, 0.095, 0.13, 0.01, 0, 0, 0.022)), poseVolante(cilindro(0.032, 0.24, 0.14, 0, 0, 'x')), ...[-1, 1].map((s) => poseVolante(bloque(0.014, 0.014, 0.17, 0.06, 0.02, s * 0.12, 0.006))))
  d('volante', 'metal', ...[0, 2.2, -2.2].map((a) => poseVolante(bloque(0.014, 0.12, 0.03, 0, -0.11, 0, 0.006).rotateX(a))), poseVolante(cilindro(0.018, 0.008, -0.014, 0, 0, 'x')))
  d('direccion', 'metal', cilindro(0.022, m.b * 1.15, m.ejeDel - 0.2, r + 0.03, 0), tubo([[xv - 0.1, yv - 0.06, -0.37], [xv + 0.12, m.bajo + 0.35, -0.35], [m.ejeDel - 0.2, r + 0.05, -0.28]], 0.014, 30), ...[-1, 1].map((s) => tubo([[m.ejeDel - 0.2, r + 0.03, s * 0.5], [m.ejeDel - 0.12, r + 0.03, s * (m.b - 0.28)]], 0.012, 8)))
  d('direccion', 'goma', ...[-1, 1].flatMap((s) => Array.from({ length: 6 }, (_, i) => cilindro(0.034 - (i % 2) * 0.008, 0.018, m.ejeDel - 0.2, r + 0.03, s * (0.36 + i * 0.018)))))
  d('audio', 'negro', bloque(0.028, 0.19, 0.33, xv - 0.17, yv + 0.12, 0.02, 0.012))
  d('audio', 'pantalla', bloque(0.01, 0.155, 0.295, xv - 0.185, yv + 0.12, 0.02, 0.004), ...[-1, 1].flatMap((s) => [xs + 0.42, xt + 0.32].map((x) => cilindro(0.075, 0.02, x, piso + 0.24, s * (m.b - 0.175)))))
  d('consola', 'goma', bloque(xv - xs + 0.4, 0.17, 0.2, (xv + xs) / 2 - 0.22, piso + 0.1, 0, 0.04), bloque(0.32, 0.1, 0.19, xs - 0.2, piso + 0.24, 0, 0.04), bloque(0.11, 0.02, 0.11, xs + 0.36, piso + 0.2, 0, 0.008), new THREE.SphereGeometry(0.034, 20, 14).translate(xs + 0.33, piso + 0.36, 0), bloque(0.24, 0.03, 0.03, xs + 0.1, piso + 0.27, 0.06, 0.012, 0.35))
  d('consola', 'metal', cilindro(0.01, 0.15, xs + 0.345, piso + 0.27, 0, 'y'), ...[-0.045, 0.045].map((z) => new THREE.TorusGeometry(0.036, 0.006, 8, 28).rotateX(Math.PI / 2).translate(xs + 0.21, piso + 0.19, z)))
  d('pedales', 'metal', ...[-0.5, -0.38, -0.27].map((z, i) => bloque(0.02, i === 2 ? 0.15 : 0.08, 0.065, xv + 0.02, piso + 0.12, z, 0.008, -0.45)), ...[-0.5, -0.38, -0.27].map((z) => tubo([[xv + 0.03, piso + 0.14, z], [xv + 0.1, piso + 0.28, z], [xv + 0.08, piso + 0.42, z]], 0.009, 12)))
  // Paneles de puerta, siguiendo la línea de la carrocería
  for (const s of [-1, 1])
    for (const [x0, x1] of [[p2 + 0.03, Math.min(p1, m.xA) - 0.06], [p3 + 0.05, p2 - 0.03]]) {
      const zp = (x: number) => s * (zDe(x, 0.6) - 0.085)
      const c = (x0 + x1) / 2
      const w = x1 - x0
      d('paneles', 'tela', superficie(16, 4, (u, v) => { const x = mezcla(x0, x1, u); return [x, mezcla(piso + 0.08, cintura(x) - 0.05, v), zp(x)] }))
      d('paneles', 'goma', bloque(w * 0.6, 0.05, 0.08, c, piso + 0.4, zp(c) - s * 0.03, 0.02), bloque(w * 0.62, 0.1, 0.05, c, piso + 0.13, zp(c) - s * 0.02, 0.02))
      d('paneles', 'metal', bloque(0.11, 0.022, 0.014, x1 - 0.17, piso + 0.5, zp(x1 - 0.17) - s * 0.012, 0.006))
    }
  d('piso', 'tela', bloque(m.xA - (xt - 0.5), 0.03, m.b * 1.5, (m.xA + xt - 0.5) / 2, piso, 0, 0.012))
  d('piso', 'goma', ...[-0.38, 0.38].flatMap((z) => [bloque(0.5, 0.014, 0.42, xs + 0.55, piso + 0.021, z, 0.006), bloque(0.32, 0.014, 0.42, xt + 0.42, piso + 0.021, z, 0.006)]))
  d('tanque', 'negro', bloque(0.42, 0.16, 0.72, xt - 0.12, piso - 0.03, -0.16, 0.06), tubo([[xt - 0.25, piso + 0.02, 0.18], [xt - 0.4, piso + 0.2, 0.5], [xt - 0.48, piso + 0.42, m.b - 0.16]], 0.025, 30))
  d('tanque', 'metal', cilindro(0.06, 0.02, xt - 0.12, piso + 0.055, -0.16, 'y'), cilindro(0.038, 0.03, xt - 0.48, piso + 0.43, m.b - 0.15))
  const xa = -m.a + 0.5
  const ya = m.cola === 'caja' ? 0.6 : piso + 0.1
  d('auxilio', 'goma', new THREE.TorusGeometry(0.22, 0.065, 14, 48).rotateX(Math.PI / 2).translate(xa, ya, -0.12))
  d('auxilio', 'metal', cilindro(0.17, 0.03, xa, ya, -0.12, 'y'), cilindro(0.035, 0.06, xa, ya + 0.01, -0.12, 'y'), bloque(0.22, 0.05, 0.07, xa, ya + 0.02, 0.24, 0.012))

  // ---- Mecánica: transmisión, frenos y chasis ----
  const semieje = (x: number, desde: number) => {
    const w = m.b - 0.3 - desde
    for (const s of [-1, 1]) {
      const gira: Movimiento = (t, o) => { o.position.set(x, r, s * (desde + w / 2)); o.rotation.z = -t * 0.35 }
      poner('transmision', 'metal', unir([cilindro(0.018, w, 0, 0, 0), ...[-1, 1].map((k) => cilindro(0.042, 0.06, 0, 0, (k * w) / 2)), bloque(0.05, 0.016, w * 0.4, 0, 0.012, 0, 0.004)]), gira)
      poner('transmision', 'goma', unir([-1, 1].flatMap((k) => Array.from({ length: 4 }, (_, i) => cilindro(0.04 - i * 0.005, 0.014, 0, 0, k * (w / 2 - 0.05 - i * 0.017))))), gira)
    }
  }
  semieje(m.ejeDel, 0.24)
  if (silueta !== 'auto') {
    semieje(m.ejeTras, 0.14)
    const x0 = xm - 0.45
    const x1 = m.ejeTras + 0.16
    const w = x0 - x1
    poner('transmision', 'metal', unir([cilindro(0.032, w - 0.12, 0, 0, 0, 'x'), ...[-1, 1].flatMap((k) => [bloque(0.07, 0.085, 0.03, k * (w / 2 - 0.04), 0, 0, 0.008), bloque(0.07, 0.03, 0.085, k * (w / 2 - 0.02), 0, 0, 0.008)]), bloque(w * 0.3, 0.014, 0.068, 0, 0, 0, 0.004)]),
      (t, o) => { o.position.set((x0 + x1) / 2, r - 0.02, -0.04); o.rotation.x = t })
    d('transmision', 'aluminio', new THREE.SphereGeometry(0.13, 24, 16).scale(1, 0.95, 1.05).translate(m.ejeTras, r, 0), cilindro(0.06, 0.12, m.ejeTras + 0.13, r - 0.01, -0.03, 'x'), bloque(0.16, 0.1, 0.12, x0 + 0.02, r - 0.02, -0.05, 0.03))
  }
  d('catalizador', 'cobre', bloque(0.34, 0.11, 0.17, 0.35, piso - 0.05, 0.2, 0.05), cilindro(0.045, 0.44, 0.35, piso - 0.05, 0.2, 'x'))
  d('catalizador', 'metal', cilindro(0.014, 0.07, 0.56, piso + 0.0, 0.2, 'y'))
  const xf0 = m.xA + 0.14
  const yf0 = m.cintura[1] - 0.17
  d('servofreno', 'negro', cilindro(0.125, 0.07, xf0, yf0, -0.42, 'x', 0.115), cilindro(0.09, 0.05, xf0 + 0.05, yf0, -0.42, 'x', 0.115))
  d('servofreno', 'aluminio', cilindro(0.03, 0.16, xf0 + 0.15, yf0, -0.42, 'x'))
  d('servofreno', 'ceramica', bloque(0.13, 0.07, 0.08, xf0 + 0.15, yf0 + 0.065, -0.42, 0.018))
  d('servofreno', 'cobre', ...[m.ejeDel, m.ejeTras].flatMap((x) => [-1, 1].map((s) => tubo([[xf0 + 0.16, yf0 - 0.03, -0.42], [xf0 + 0.05, piso + 0.02, -0.4], [mezcla(xf0, x, 0.6), piso + 0.01, s * 0.34], [x - 0.1, r + 0.08, s * 0.5], [x - r * 0.44, r + 0.08, s * (m.b - 0.3)]], 0.007, 60))))
  d('depositos', 'ceramica', bloque(0.17, 0.17, 0.15, xm - 0.02, m.bajo + 0.47, 0.58, 0.04), bloque(0.14, 0.2, 0.13, xm + 0.2, m.bajo + 0.4, 0.62, 0.035))
  d('depositos', 'tapa', cilindro(0.035, 0.03, xm - 0.02, m.bajo + 0.57, 0.58, 'y'), cilindro(0.032, 0.03, xm + 0.2, m.bajo + 0.515, 0.62, 'y'))
  d('depositos', 'goma', tubo([[xm - 0.02, m.bajo + 0.4, 0.52], [xm + 0.14, m.bajo + 0.36, 0.5], [xr - 0.03, m.bajo + 0.42, 0.46]], 0.014, 24))
  for (const x of [m.ejeDel, m.ejeTras])
    for (const s of [-1, 1]) {
      d('mazas', 'aluminio', cilindro(0.075, 0.05, x, r, s * (m.b - 0.15)), cilindro(0.045, 0.1, x, r, s * (m.b - 0.13)))
      d('mazas', 'metal', ...Array.from({ length: 5 }, (_, i) => cilindro(0.009, 0.08, x + 0.055 * Math.cos((i / 5) * Math.PI * 2), r + 0.055 * Math.sin((i / 5) * Math.PI * 2), s * (m.b - 0.11))))
    }
  const largueros = borde.del - borde.tras + 0.3
  d('chasis', 'motor', ...[-1, 1].map((s) => bloque(largueros, 0.06, 0.055, (borde.del + borde.tras) / 2, piso - 0.03, s * 0.48, 0.012)),
    ...[borde.tras - 0.1, m.ejeTras + 0.42, -0.1, m.ejeDel - 0.55, borde.del + 0.1].map((x) => bloque(0.07, 0.05, 0.96, x, piso - 0.03, 0, 0.012)))

  // ---- Electricidad ----
  const cable = (parte: ParteId, puntos: P3[], grosor = 0.011, acabado: Acabado = 'cable') => piezas.push({ parte, acabado, geo: tubo(puntos, grosor, 90), capa: 'electricidad', ruta: puntos })
  const fus: P3 = [xm - 0.3, m.bajo + 0.5, 0.55]
  const ecu: P3 = [xm - 0.34, m.bajo + 0.52, -0.52]
  const bat: P3 = [xm - 0.06, ym + 0.13, 0.5]
  const optica = (s: number, frente: boolean): P3 => {
    const z = m.b * (frente ? 0.72 : 0.8)
    const x = xDe(z, 0.7, frente)
    return [x + (frente ? -0.07 : 0.05), altura(x, 0.7), s * z]
  }
  d('fusibles', 'negro', bloque(0.2, 0.09, 0.15, ...fus, 0.015))
  d('fusibles', 'tapa', ...[0, 1, 2, 3].map((i) => bloque(0.024, 0.04, 0.014, fus[0] - 0.07 + i * 0.035, fus[1] + 0.055, fus[2] - 0.035, 0.003)))
  d('fusibles', 'piloto', ...[0, 1, 2, 3].map((i) => bloque(0.024, 0.04, 0.014, fus[0] - 0.07 + i * 0.035, fus[1] + 0.055, fus[2], 0.003)))
  d('fusibles', 'ceramica', ...[0, 1, 2].map((i) => bloque(0.036, 0.05, 0.036, fus[0] - 0.06 + i * 0.05, fus[1] + 0.06, fus[2] + 0.042, 0.005)))
  d('computadora', 'aluminio', bloque(0.2, 0.05, 0.22, ...ecu, 0.012), ...Array.from({ length: 7 }, (_, i) => bloque(0.17, 0.018, 0.01, ecu[0], ecu[1] + 0.032, ecu[2] - 0.085 + i * 0.028, 0.003)))
  d('computadora', 'negro', bloque(0.05, 0.045, 0.08, ecu[0] - 0.11, ecu[1], ecu[2] - 0.05, 0.008), bloque(0.05, 0.045, 0.08, ecu[0] - 0.11, ecu[1], ecu[2] + 0.05, 0.008))
  cable('arranque-carga', [[bat[0], bat[1] + 0.11, 0.42], [xm - 0.05, ym + 0.32, 0.36], [xm + 0.12, m.bajo + 0.5, 0.3], [xm + 0.17, m.bajo + 0.34, 0.24]], 0.016, 'piloto')
  cable('arranque-carga', [[bat[0], bat[1] + 0.11, 0.42], [xm - 0.2, ym + 0.2, 0.3], [xm - 0.25, m.bajo + 0.3, 0.0], [xm - 0.16, m.bajo + 0.19, -0.26]], 0.016, 'piloto')
  cable('arranque-carga', [[bat[0], bat[1] + 0.11, 0.58], [xm + 0.02, bat[1] + 0.06, 0.68], [xm + 0.06, m.bajo + 0.12, 0.62]], 0.014, 'negro')
  // Ramales: del tablero de fusibles hacia adelante, por los zócalos hasta la cola y por el parante al techo.
  const pared: P3 = [m.xA + 0.02, yv - 0.08, 0.5]
  cable('ramal', [[bat[0], bat[1] + 0.1, 0.52], [fus[0] + 0.1, fus[1] + 0.05, fus[2]], [fus[0] - 0.12, fus[1], fus[2]], pared, [xv - 0.02, yv - 0.1, 0.2], [xv - 0.02, yv - 0.1, -0.55]], 0.016)
  cable('ramal', [[fus[0] + 0.08, fus[1], fus[2]], [xm + 0.1, fus[1] - 0.02, 0.66], [xr + 0.04, yr + 0.22, 0.55], optica(1, true)])
  cable('ramal', [[xr + 0.04, yr + 0.22, 0.55], [xr + 0.05, yr + 0.23, 0], [xr + 0.04, yr + 0.22, -0.55], optica(-1, true)])
  cable('ramal', [[fus[0], fus[1], fus[2] - 0.08], [xm - 0.4, fus[1] + 0.06, 0.1], [ecu[0] - 0.14, ecu[1], ecu[2] + 0.05]])
  for (const s of [-1, 1]) {
    const o = optica(s, false)
    cable('ramal', [[xv - 0.02, yv - 0.1, s * 0.52], [xv - 0.15, piso + 0.1, s * (m.b - 0.2)], [xs, piso + 0.04, s * (m.b - 0.2)], [p3 + 0.1, piso + 0.04, s * (m.b - 0.2)], [m.ejeTras, r + arco + 0.05, s * (m.b - 0.24)], o], 0.013)
    cable('luces-int', [[xv + 0.02, yv, s * 0.62], [m.xA - 0.12, m.cintura[1] + 0.05, s * (m.b - 0.12)], [m.xB, m.techo - 0.1, s * (semiTecho - 0.04)], [(m.xB + m.xC) / 2, m.techo - 0.06, s * 0.09]], 0.007)
    d('luces-del', 'metal', new THREE.SphereGeometry(0.085, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2).translate(...optica(s, true)))
    d('luces-del', 'faro', cilindro(0.075, 0.014, optica(s, true)[0] + 0.01, optica(s, true)[1], optica(s, true)[2], 'x'), cilindro(0.035, 0.03, xDe(0.62 * m.b, 0.2, true) - 0.05, altura(1.9, 0.2), s * 0.62 * m.b, 'x'))
    d('luces-tras', 'piloto', bloque(0.05, 0.16, 0.1, ...o, 0.015))
    d('luces-tras', 'faro', bloque(0.052, 0.04, 0.09, o[0], o[1] - 0.11, o[2], 0.01))
    for (const [x0, x1] of [[p2, Math.min(p1, m.xA)], [p3, p2]]) {
      const c = (x0 + x1) / 2
      const z = s * (zDe(c, 0.6) - 0.07)
      d('levantavidrios', 'metal', cilindro(0.04, 0.045, c - 0.05, piso + 0.3, z), tubo([[c - 0.05, piso + 0.3, z], [c + 0.14, piso + 0.36, z], [c + 0.1, cintura(c) - 0.06, z]], 0.008, 16), bloque(0.24, 0.02, 0.02, c + 0.06, cintura(c) - 0.05, z, 0.005))
      d('levantavidrios', 'negro', cilindro(0.028, 0.1, c - 0.13, piso + 0.3, z, 'x'))
      d('cierre', 'pantalla', bloque(0.05, 0.1, 0.045, x0 + 0.07, piso + 0.5, s * (zDe(x0 + 0.07, 0.6) - 0.06), 0.01))
    }
    d('bocina', 'piloto', cilindro(0.06, 0.03, xr + 0.1, yr - 0.02, s * 0.2, 'x', 0.05))
    d('bocina', 'metal', cilindro(0.022, 0.06, xr + 0.06, yr - 0.02, s * 0.2, 'x'), new THREE.TorusGeometry(0.06, 0.006, 8, 24).rotateY(Math.PI / 2).translate(xr + 0.12, yr - 0.02, s * 0.2))
    for (const x of [m.ejeDel, m.ejeTras]) {
      d('sensores', 'tapa', cilindro(0.016, 0.07, x + r * 0.35, r + r * 0.35, s * (m.b - 0.3)), bloque(0.035, 0.03, 0.03, x + r * 0.35, r + r * 0.35, s * (m.b - 0.35), 0.006))
      cable('sensores', [[x + r * 0.35, r + r * 0.35, s * (m.b - 0.36)], [x + 0.02, r + arco - 0.02, s * (m.b - 0.36)], [x - 0.14, r + arco + 0.04, s * (m.b - 0.26)]], 0.007)
    }
  }
  d('cierre', 'negro', bloque(0.1, 0.05, 0.13, xv + 0.02, yv - 0.17, 0.12, 0.012))
  d('luces-tras', 'piloto', bloque(0.02, 0.025, 0.3, m.xC + 0.06, alturaTecho(m.xC) - 0.03, 0, 0.006))
  d('luces-int', 'faro', bloque(0.12, 0.022, 0.18, (m.xB + m.xC) / 2, m.techo - 0.05, 0, 0.008), bloque(0.07, 0.02, 0.16, m.xB - 0.02, alturaTecho(m.xB) - 0.03, 0, 0.008))
  d('instrumental', 'negro', bloque(0.05, 0.15, 0.36, xv - 0.08, yv + 0.09, -0.37, 0.02))
  d('instrumental', 'pantalla', ...[-0.46, -0.28].map((z) => cilindro(0.056, 0.012, xv - 0.11, yv + 0.09, z, 'x')), bloque(0.012, 0.07, 0.06, xv - 0.11, yv + 0.09, -0.37, 0.004))
  const vidrio = (z: number, t: number): P3 => [mezcla(m.xA + 0.11, m.xB + 0.09, t) + 0.045, mezcla(cintura(m.xA), m.techo - 0.03, t) + 0.02, z]
  d('limpia', 'goma', ...[-0.5, 0.12].flatMap((z) => [tubo([vidrio(z, 0.02), vidrio(z + 0.1, 0.14), vidrio(z + 0.24, 0.3)], 0.011, 16), tubo([vidrio(z - 0.02, 0.33), vidrio(z + 0.24, 0.3), vidrio(z + 0.46, 0.24)], 0.008, 16)]))
  d('limpia', 'metal', tubo([vidrio(-0.5, -0.05), vidrio(-0.2, -0.09), vidrio(0.12, -0.05)], 0.01, 16), cilindro(0.045, 0.12, m.xA + 0.12, m.cintura[1] - 0.09, -0.16, 'x'))
  d('camara', 'negro', bloque(0.035, 0.035, 0.06, xDe(0, 0.72, false) - 0.02, altura(-m.a, 0.72), 0, 0.01), ...[-0.62, -0.22, 0.22, 0.62].map((z) => cilindro(0.024, 0.03, xDe(z, 0.3, false) - 0.004, altura(-m.a, 0.3), z, 'x')))
  d('camara', 'pantalla', cilindro(0.012, 0.012, xDe(0, 0.72, false) - 0.042, altura(-m.a, 0.72), 0, 'x'))
  cable('camara', [[xDe(0, 0.72, false) + 0.03, altura(-m.a, 0.72), 0], [-m.a + 0.3, altura(-m.a, 0.72), 0.2], [m.ejeTras - 0.05, r + arco + 0.07, m.b - 0.26]], 0.007)
  d('clima-elec', 'negro', cilindro(0.12, 0.13, xv + 0.05, yv - 0.13, 0.42, 'z', 0.12), bloque(0.17, 0.11, 0.2, xv + 0.03, yv - 0.08, 0.27, 0.025))
  d('clima-elec', 'aluminio', ...Array.from({ length: 10 }, (_, i) => bloque(0.01, 0.045, 0.03, 0, 0.065, 0, 0.003).rotateZ((i / 10) * Math.PI * 2).translate(xv + 0.05, yv - 0.13, 0.49)), cilindro(0.03, 0.03, xv + 0.05, yv - 0.13, 0.49))
  d('escaner', 'pantalla', bloque(0.035, 0.035, 0.09, xv - 0.12, yv - 0.24, -0.52, 0.008))
  cable('escaner', [[xv - 0.1, yv - 0.24, -0.52], [xv - 0.02, yv - 0.19, -0.54], [xv - 0.02, yv - 0.1, -0.52]], 0.007)
  d('airbag', 'ceramica', poseVolante(cilindro(0.058, 0.05, -0.01, 0, 0, 'x')), bloque(0.13, 0.05, 0.27, xv - 0.04, yv + 0.07, 0.42, 0.015), bloque(0.12, 0.045, 0.1, xs + 0.42, piso + 0.05, 0, 0.012))
  cable('airbag', [[xs + 0.42, piso + 0.07, 0], [xv - 0.12, piso + 0.16, 0.02], [xv - 0.02, yv - 0.1, 0.05]], 0.007)
  return piezas
}
