import * as THREE from 'three'
import { bloque, cilindro, superficie, tubo, unir, type P3, type Pieza } from './piezas'
import type { ParteId } from './revision'

/**
 * Motor de cuatro cilindros en línea, con doble árbol de levas y turbo. Medidas propias: el cigüeñal es el eje x (y = 0, z = 0),
 * la distribución queda en +x, el volante en -x, la admisión en +z y el escape en -z.
 */

/** Hacia dónde y cuánto se separa cada pieza con el motor desarmado. */
export const DESPIECE: Partial<Record<ParteId, P3>> = {
  'm-carter': [0, -0.62, 0], 'm-ciguenal': [0, -0.33, 0], 'm-block': [0, 0, 0], 'm-pistones': [0, 0.42, 0], 'm-junta': [0, 0.66, 0], 'm-culata': [0, 0.72, 0],
  'm-valvulas': [0, 0.94, 0], 'm-levas': [0, 0.98, 0], 'm-tapa': [0, 1.14, 0], 'm-bujias': [0, 1.4, 0],
  'm-distribucion': [0.42, 0.18, 0], 'm-agua': [0.62, -0.16, 0], 'm-correa': [0.92, 0, 0], 'm-alternador': [0.3, 0, 0.55], 'm-compresor': [0.3, -0.2, 0.55],
  'm-admision': [0, 0.42, 0.6], 'm-inyectores': [0, 0.66, 0.26], 'm-filtro-aire': [-0.35, 0.42, 0.65], 'm-filtro-aceite': [0, -0.15, 0.45],
  'm-escape': [0, 0.3, -0.42], 'm-turbo': [0, 0.05, -0.75], 'm-arranque': [-0.3, -0.15, -0.5], 'm-volante': [-0.55, 0, 0], 'm-termostato': [0.25, 0.75, -0.4], 'm-soportes': [0, -0.35, -0.55]
}
/** Lo que envuelve al motor: se vuelve transparente para ver lo de adentro. */
export const ENVOLTURA = /^m-(block|culata|tapa|carter|junta)$/
export const INTERIOR = /^m-(pistones|ciguenal|valvulas|levas)$/

const CIL = [-0.45, -0.15, 0.15, 0.45]
const FASE = [0, Math.PI, Math.PI, 0]
const RADIO = 0.088
const BIELA = 0.27
const PI = Math.PI
type V2 = [z: number, y: number]

/** Correa o tapa plana: el contorno que envuelve a las poleas, con espesor. */
function envolver(poleas: Array<[z: number, y: number, r: number]>, x: number, ancho: number, espesor: number) {
  const contorno = (extra: number): V2[] => {
    const pts = poleas.flatMap(([z, y, r]) => Array.from({ length: 48 }, (_, i): V2 => [-(z + (r + extra) * Math.cos((i / 48) * 2 * PI)), y + (r + extra) * Math.sin((i / 48) * 2 * PI)]))
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const media = (l: V2[]) => {
      const h: V2[] = []
      for (const p of l) {
        while (h.length > 1) {
          const [a, b] = [h[h.length - 2], h[h.length - 1]]
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
          h.pop()
        }
        h.push(p)
      }
      return h.slice(0, -1)
    }
    return [...media(pts), ...media([...pts].reverse())]
  }
  const v = (l: V2[]) => l.map((p) => new THREE.Vector2(...p))
  const forma = new THREE.Shape(v(contorno(espesor)))
  forma.holes.push(new THREE.Path(v(contorno(0))))
  return new THREE.ExtrudeGeometry(forma, { depth: ancho, bevelEnabled: false, curveSegments: 1 }).rotateY(PI / 2).translate(x - ancho / 2, 0, 0)
}
/** Engranaje centrado en el origen, con el eje en x. */
function engranaje(r: number, ancho: number, dientes: number, agujeros = 0) {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i < dientes; i++)
    for (const [d, k] of [[0, 0.94], [0.25, 0.94], [0.4, 1], [0.75, 1], [0.9, 0.94]]) {
      const a = ((i + d) / dientes) * 2 * PI
      pts.push(new THREE.Vector2(Math.cos(a) * r * k, Math.sin(a) * r * k))
    }
  const forma = new THREE.Shape(pts)
  for (let i = 0; i < agujeros; i++) {
    const a = (i / agujeros) * 2 * PI
    forma.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.2, 0, 2 * PI, true))
  }
  return new THREE.ExtrudeGeometry(forma, { depth: ancho, bevelEnabled: false, curveSegments: 12 }).rotateY(PI / 2).translate(-ancho / 2, 0, 0)
}
/** Polea acanalada, con el eje en x. */
const polea = (r: number, ancho: number) =>
  new THREE.LatheGeometry([[0, -0.5], [0.78, -0.5], [0.78, -0.4], [0.94, -0.5], [1, -0.42], [0.94, -0.3], [0.94, 0.3], [1, 0.42], [0.94, 0.5], [0.8, 0.5], [0.72, 0.2], [0.3, 0.2], [0.26, 0.5], [0, 0.5]].map(([a, b]) => new THREE.Vector2(a * r, b * ancho)), 40).rotateZ(-PI / 2)
const bulon = (x: number, y: number, z: number, eje: 'x' | 'y' | 'z' = 'y', r = 0.014) => {
  const g = new THREE.CylinderGeometry(r, r, 0.022, 6)
  if (eje === 'x') g.rotateZ(PI / 2)
  if (eje === 'z') g.rotateX(PI / 2)
  return g.translate(x, y, z)
}
/** Placa vista de arriba con los cuatro cilindros calados. */
function placaCalada(largo: number, fondo: number, alto: number, y: number, r: number) {
  const [a, b, c] = [largo / 2, fondo / 2, 0.035]
  const f = new THREE.Shape()
  f.moveTo(-a + c, -b).lineTo(a - c, -b).quadraticCurveTo(a, -b, a, -b + c).lineTo(a, b - c).quadraticCurveTo(a, b, a - c, b).lineTo(-a + c, b).quadraticCurveTo(-a, b, -a, b - c).lineTo(-a, -b + c).quadraticCurveTo(-a, -b, -a + c, -b)
  for (const x of CIL) f.holes.push(new THREE.Path().absarc(x, 0, r, 0, 2 * PI, true))
  return new THREE.ExtrudeGeometry(f, { depth: alto, bevelEnabled: false, curveSegments: 32 }).rotateX(-PI / 2).translate(0, y, 0)
}

/** Altura del perno del pistón y ángulo de la biela para un giro del cigüeñal. */
export function piston(t: number): { y: number; z: number; altura: number; giro: number } {
  const y = RADIO * Math.cos(t)
  const z = RADIO * Math.sin(t)
  return { y, z, altura: y + Math.sqrt(BIELA ** 2 - z ** 2), giro: -Math.asin(z / BIELA) }
}

export function construirMotor(): Pieza[] {
  const piezas: Pieza[] = []
  const poner = (parte: ParteId, acabado: Pieza['acabado'], gs: THREE.BufferGeometry[], mov?: Pieza['mov']) => piezas.push({ parte, acabado, geo: unir(gs), capa: 'motor', mov })
  const girar = (y: number, z: number, razon: number, x = 0): Pieza['mov'] => (t, m) => {
    m.position.set(x, y, z)
    m.rotation.x = t * razon
  }
  const lados = [-1, 1]

  // ---- Block: cilindros calados arriba, bancadas abajo ----
  poner('m-block', 'motor', [
    placaCalada(1.3, 0.38, 0.3, 0.16, 0.118),
    ...lados.flatMap((s) => [
      bloque(1.3, 0.26, 0.035, 0, 0.05, s * 0.2, 0.012), bloque(1.32, 0.03, 0.05, 0, -0.07, s * 0.205, 0.01),
      ...CIL.map((x) => bloque(0.2, 0.17, 0.03, x, 0.31, s * 0.195, 0.013)),
      ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => bloque(0.028, 0.36, 0.04, x, 0.13, s * 0.21, 0.01))
    ]),
    ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => bloque(0.04, 0.12, 0.36, x, 0.11, 0, 0.01))
  ])
  poner('m-block', 'metal', lados.flatMap((s) => [-0.3, 0, 0.3].map((x) => cilindro(0.038, 0.02, x, 0.2, s * 0.215))))
  poner('m-carter', 'aluminio', [
    superficie(24, 10, (u, v) => {
      const a = u * 2 * PI
      const k = 1 - 0.22 * v ** 1.6
      const c = (x: number) => Math.sign(x) * Math.abs(x) ** 0.28
      return [0.65 * c(Math.cos(a)) * (0.99 - 0.1 * v), -0.09 - 0.25 * v, 0.215 * c(Math.sin(a)) * k]
    }),
    bloque(1.17, 0.02, 0.32, 0, -0.335, 0, 0.008), bloque(1.33, 0.025, 0.46, 0, -0.092, 0, 0.01),
    ...[-0.4, -0.2, 0, 0.2, 0.4].flatMap((x) => lados.map((s) => bloque(0.014, 0.18, 0.02, x, -0.2, s * 0.2, 0.005)))
  ])
  poner('m-carter', 'metal', [cilindro(0.026, 0.03, 0.42, -0.355, 0, 'y'), ...lados.flatMap((s) => [-0.55, -0.33, -0.11, 0.11, 0.33, 0.55].map((x) => bulon(x, -0.073, s * 0.218)))])

  // ---- Cigüeñal y pistones ----
  const munion = (x: number, i: number) => {
    const [y, z] = [RADIO * Math.cos(FASE[i]), RADIO * Math.sin(FASE[i])]
    return [cilindro(0.036, 0.11, x, y, z, 'x'), ...lados.map((s) => bloque(0.03, 0.25, 0.11, x + s * 0.068, -y * 0.32, 0, 0.02))]
  }
  poner('m-ciguenal', 'metal', [...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => cilindro(0.046, 0.17, x, 0, 0, 'x')), cilindro(0.032, 0.36, 0.74, 0, 0, 'x'), ...CIL.flatMap(munion)], girar(0, 0, 1))
  CIL.forEach((x, i) => {
    const pistonGeo = new THREE.LatheGeometry([[0, 0.062], [0.085, 0.066], [0.11, 0.066], [0.11, 0.05], [0.104, 0.05], [0.104, 0.044], [0.11, 0.044], [0.11, 0.032], [0.104, 0.032], [0.104, 0.026], [0.11, 0.026], [0.11, 0.014], [0.104, 0.014], [0.104, 0.008], [0.11, 0.008], [0.108, -0.06], [0.094, -0.06], [0.094, 0.03], [0, 0.03]].map((p) => new THREE.Vector2(...p)), 40)
    poner('m-pistones', 'aluminio', [pistonGeo, cilindro(0.022, 0.19, 0, 0, 0)], (t, m) => m.position.set(x, piston(t + FASE[i]).altura, 0))
    poner('m-pistones', 'metal', [bloque(0.03, BIELA - 0.05, 0.042, 0, -BIELA / 2, 0, 0.01), cilindro(0.036, 0.045, 0, 0, 0, 'x'), cilindro(0.056, 0.05, 0, -BIELA, 0, 'x'), bulon(0, -BIELA - 0.05, 0.045), bulon(0, -BIELA - 0.05, -0.045)], (t, m) => {
      const p = piston(t + FASE[i])
      m.position.set(x, p.altura, 0)
      m.rotation.x = p.giro
    })
  })

  // ---- Tapa de cilindros ----
  poner('m-junta', 'cobre', [placaCalada(1.3, 0.39, 0.012, 0.462, 0.12)])
  poner('m-culata', 'aluminio', [
    bloque(1.3, 0.15, 0.39, 0, 0.552, 0, 0.015), ...lados.flatMap((s) => [bloque(1.3, 0.14, 0.03, 0, 0.69, s * 0.183, 0.008), bloque(0.03, 0.14, 0.38, s * 0.635, 0.69, 0, 0.008)]),
    ...CIL.flatMap((x) => [bloque(0.15, 0.1, 0.05, x, 0.57, 0.205, 0.012), bloque(0.15, 0.1, 0.05, x, 0.56, -0.205, 0.012)])
  ])
  poner('m-valvulas', 'metal', CIL.flatMap((x) => lados.flatMap((s) => {
    const espiral = Array.from({ length: 49 }, (_, i): P3 => [x + 0.024 * Math.cos((i / 48) * 12 * PI), 0.6 + (i / 48) * 0.075, s * 0.11 + 0.024 * Math.sin((i / 48) * 12 * PI)])
    return [cilindro(0.008, 0.2, x, 0.58, s * 0.11, 'y'), cilindro(0.012, 0.016, x, 0.482, s * 0.11, 'y', 0.042), cilindro(0.03, 0.012, x, 0.68, s * 0.11, 'y'), tubo(espiral, 0.005, 60)]
  })))
  for (const s of lados)
    poner('m-levas', 'metal', [
      cilindro(0.022, 1.32, 0, 0, 0, 'x'),
      ...CIL.flatMap((x, i) => {
        const a = FASE[i] / 2 + (i > 1 ? PI : 0) + (s > 0 ? 0.6 : -0.6)
        return [cilindro(0.032, 0.05, x, 0, 0, 'x'), cilindro(0.019, 0.05, x, 0.026 * Math.cos(a), 0.026 * Math.sin(a), 'x')]
      }),
      ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => cilindro(0.029, 0.03, x, 0, 0, 'x'))
    ], girar(0.725, s * 0.11, 0.5))
  poner('m-tapa', 'tapa', [
    bloque(1.32, 0.1, 0.42, 0, 0.815, 0, 0.045), bloque(1.34, 0.022, 0.44, 0, 0.77, 0, 0.01),
    ...lados.flatMap((s) => Array.from({ length: 7 }, (_, i) => bloque(1.12, 0.014, 0.009, 0, 0.867, s * (0.075 + i * 0.016), 0.004)))
  ])
  poner('m-tapa', 'goma', [cilindro(0.045, 0.045, 0.52, 0.885, 0.0, 'y', 0.05), bloque(0.07, 0.016, 0.018, 0.52, 0.913, 0, 0.005)])
  poner('m-tapa', 'metal', lados.flatMap((s) => [-0.6, -0.3, 0, 0.3, 0.6].map((x) => bulon(x, 0.789, s * 0.208))))
  poner('m-bujias', 'goma', CIL.flatMap((x) => [bloque(0.085, 0.05, 0.07, x, 0.9, 0, 0.012), bloque(0.04, 0.035, 0.05, x, 0.905, 0.055, 0.008), cilindro(0.02, 0.2, x, 0.78, 0, 'y')]))
  poner('m-bujias', 'ceramica', CIL.map((x) => cilindro(0.013, 0.1, x, 0.63, 0, 'y')))
  poner('m-bujias', 'metal', CIL.flatMap((x) => [cilindro(0.022, 0.03, x, 0.575, 0, 'y'), cilindro(0.014, 0.09, x, 0.52, 0, 'y'), cilindro(0.004, 0.02, x, 0.466, 0, 'y')]))

  // ---- Distribución y correas, de adentro hacia afuera ----
  const xd = 0.73
  poner('m-distribucion', 'goma', [envolver([[0, 0, 0.072], [-0.11, 0.725, 0.1], [0.11, 0.725, 0.1], [0.13, 0.36, 0.05]], xd, 0.05, 0.013)])
  poner('m-distribucion', 'metal', [engranaje(0.072, 0.055, 18)], girar(0, 0, 1, xd))
  for (const s of lados) poner('m-distribucion', 'aluminio', [engranaje(0.1, 0.055, 36, 5), cilindro(0.028, 0.075, 0, 0, 0, 'x')], girar(0.725, s * 0.11, 0.5, xd))
  poner('m-distribucion', 'metal', [cilindro(0.05, 0.055, xd, 0.36, 0.13, 'x'), cilindro(0.018, 0.09, xd, 0.36, 0.13, 'x')])
  const xp = 0.86
  const poleas: Array<[number, number, number]> = [[0, 0, 0.115], [0, 0.3, 0.075], [0.44, 0.4, 0.062], [0.44, 0.02, 0.08]]
  poner('m-correa', 'goma', [envolver(poleas, xp, 0.045, 0.012)])
  poner('m-correa', 'metal', [polea(0.115, 0.06)], girar(0, 0, 1, xp))
  poner('m-agua', 'aluminio', [cilindro(0.1, 0.06, 0.785, 0.3, 0, 'x', 0.115), bloque(0.05, 0.09, 0.12, 0.785, 0.3, -0.12, 0.02), cilindro(0.032, 0.11, 0.785, 0.3, -0.2)])
  poner('m-agua', 'metal', [polea(0.075, 0.05), cilindro(0.02, 0.1, -0.02, 0, 0, 'x')], girar(0.3, 0, 1.5, xp))
  poner('m-alternador', 'aluminio', [
    cilindro(0.115, 0.07, 0.75, 0.4, 0.44, 'x', 0.09), cilindro(0.09, 0.07, 0.56, 0.4, 0.44, 'x', 0.115), bloque(0.05, 0.05, 0.2, 0.68, 0.4, 0.29, 0.015), bloque(0.05, 0.16, 0.05, 0.68, 0.51, 0.4, 0.015),
    ...Array.from({ length: 12 }, (_, i) => bloque(0.055, 0.012, 0.03, 0.75, 0.4 + 0.098 * Math.sin((i / 6) * PI), 0.44 + 0.098 * Math.cos((i / 6) * PI), 0.004))
  ])
  poner('m-alternador', 'cobre', [cilindro(0.108, 0.13, 0.655, 0.4, 0.44, 'x')])
  poner('m-alternador', 'metal', [polea(0.062, 0.05), cilindro(0.017, 0.1, -0.03, 0, 0, 'x')], girar(0.4, 0.44, 1.8, xp))
  poner('m-compresor', 'motor', [cilindro(0.095, 0.24, 0.66, 0.02, 0.44, 'x'), cilindro(0.108, 0.03, 0.72, 0.02, 0.44, 'x'), cilindro(0.108, 0.03, 0.58, 0.02, 0.44, 'x'), bloque(0.14, 0.06, 0.09, 0.65, 0.12, 0.44, 0.015), bloque(0.08, 0.05, 0.22, 0.65, 0.02, 0.3, 0.015)])
  poner('m-compresor', 'metal', [polea(0.08, 0.05), cilindro(0.045, 0.055, 0.004, 0, 0, 'x')], girar(0.02, 0.44, 1.4, xp))

  // ---- Admisión y combustible ----
  const [yp, zp] = [0.72, 0.56]
  poner('m-admision', 'aluminio', [
    cilindro(0.085, 1.12, 0.02, yp, zp, 'x'), new THREE.SphereGeometry(0.085, 24, 16).translate(0.58, yp, zp),
    ...CIL.flatMap((x) => [tubo([[x, 0.57, 0.23], [x, 0.565, 0.34], [x, 0.56, 0.46], [x, 0.62, 0.54]], 0.044, 24), bloque(0.13, 0.1, 0.018, x, 0.57, 0.238, 0.006)]),
    cilindro(0.075, 0.06, -0.56, yp, zp, 'x'), cilindro(0.062, 0.09, -0.62, yp, zp, 'x'), bloque(0.06, 0.09, 0.05, -0.6, yp - 0.09, zp, 0.012)
  ])
  poner('m-inyectores', 'metal', [cilindro(0.021, 1.06, 0, 0.75, 0.33, 'x'), cilindro(0.028, 0.03, 0.54, 0.75, 0.33, 'x')])
  poner('m-inyectores', 'pantalla', CIL.map((x) => bloque(0.034, 0.05, 0.034, x, 0.705, 0.315, 0.008)))
  poner('m-inyectores', 'goma', CIL.map((x) => cilindro(0.014, 0.1, x, 0.655, 0.3, 'y', 0.009)))
  poner('m-filtro-aire', 'goma', [
    bloque(0.36, 0.13, 0.34, -0.98, 0.65, zp, 0.03), bloque(0.35, 0.09, 0.33, -0.98, 0.78, zp, 0.035), tubo([[-0.66, yp, zp], [-0.72, yp + 0.005, zp], [-0.82, 0.76, zp]], 0.06, 20),
    ...[-0.69, -0.72, -0.75].map((x) => cilindro(0.068, 0.012, x, yp + 0.004, zp, 'x')), cilindro(0.055, 0.12, -1.2, 0.65, zp, 'x', 0.068)
  ])
  poner('m-filtro-aire', 'ceramica', [bloque(0.37, 0.022, 0.35, -0.98, 0.723, zp, 0.006)])
  poner('m-filtro-aceite', 'tapa', [cilindro(0.07, 0.15, -0.2, 0.06, 0.335), new THREE.TorusGeometry(0.062, 0.01, 10, 32).translate(-0.2, 0.06, 0.41)])
  poner('m-filtro-aceite', 'metal', [cilindro(0.055, 0.04, -0.2, 0.06, 0.245)])

  // ---- Escape y turbo ----
  poner('m-escape', 'hierro', CIL.flatMap((x) => [tubo([[x, 0.56, -0.23], [x * 0.95, 0.55, -0.32], [x * 0.5 - 0.05, 0.46, -0.4], [-0.1, 0.36, -0.42]], 0.036, 28), bloque(0.13, 0.095, 0.02, x, 0.56, -0.238, 0.006)]))
  poner('m-escape', 'metal', CIL.flatMap((x) => [bulon(x - 0.05, 0.56, -0.252, 'z', 0.012), bulon(x + 0.05, 0.56, -0.252, 'z', 0.012)]))
  const caracol = (x: number, s: number) => {
    const g = superficie(40, 10, (u, v) => {
      const a = u * 1.85 * PI
      const r = 0.026 + 0.034 * u
      return [x + r * Math.sin(v * 2 * PI) * 0.9, 0.24 + s * (0.082 + r * Math.cos(v * 2 * PI)) * Math.sin(a), -0.46 - (0.082 + r * Math.cos(v * 2 * PI)) * Math.cos(a)]
    })
    return [g, cilindro(0.075, 0.07, x, 0.24, -0.46, 'x')]
  }
  poner('m-turbo', 'hierro', [...caracol(-0.17, 1), cilindro(0.055, 0.1, -0.24, 0.24, -0.46, 'x'), bloque(0.11, 0.03, 0.11, -0.1, 0.345, -0.43, 0.01)])
  poner('m-turbo', 'aluminio', [...caracol(0.05, -1), cilindro(0.055, 0.1, 0.12, 0.24, -0.46, 'x', 0.062), cilindro(0.045, 0.16, -0.06, 0.24, -0.46, 'x')])
  poner('m-turbo', 'metal', [cilindro(0.045, 0.05, 0.03, 0.08, -0.5, 'x'), cilindro(0.007, 0.2, -0.07, 0.1, -0.5, 'x')])

  // ---- Atrás y apoyos ----
  poner('m-volante', 'metal', [engranaje(0.27, 0.04, 90), cilindro(0.09, 0.06, 0, 0, 0, 'x'), ...Array.from({ length: 6 }, (_, i) => bulon(-0.035, 0.065 * Math.sin((i / 3) * PI), 0.065 * Math.cos((i / 3) * PI), 'x'))], girar(0, 0, 1, -0.73))
  poner('m-volante', 'motor', [cilindro(0.2, 0.045, -0.045, 0, 0, 'x', 0.215), ...Array.from({ length: 9 }, (_, i) => bloque(0.02, 0.11, 0.022, -0.075, 0.12, 0, 0.005).rotateX((i / 9) * 2 * PI))], girar(0, 0, 1, -0.73))
  poner('m-arranque', 'motor', [cilindro(0.075, 0.26, -0.5, 0.06, -0.33, 'x'), cilindro(0.036, 0.17, -0.53, 0.165, -0.33, 'x'), bloque(0.05, 0.2, 0.17, -0.65, 0.09, -0.31, 0.02)])
  poner('m-arranque', 'cobre', [cilindro(0.077, 0.04, -0.39, 0.06, -0.33, 'x'), cilindro(0.012, 0.03, -0.43, 0.165, -0.33, 'x')])
  poner('m-termostato', 'aluminio', [bloque(0.1, 0.12, 0.09, 0.56, 0.6, -0.24, 0.02), cilindro(0.045, 0.06, 0.56, 0.64, -0.3)])
  poner('m-termostato', 'goma', [tubo([[0.56, 0.64, -0.32], [0.58, 0.68, -0.42], [0.72, 0.76, -0.47], [0.98, 0.76, -0.45]], 0.042, 40), tubo([[0.785, 0.3, -0.24], [0.8, 0.29, -0.33], [0.86, 0.22, -0.4], [1.0, 0.18, -0.42]], 0.036, 40)])
  poner('m-termostato', 'metal', [cilindro(0.046, 0.016, 0.95, 0.76, -0.45, 'x'), cilindro(0.047, 0.016, 0.57, 0.655, -0.35)])
  poner('m-soportes', 'motor', [bloque(0.2, 0.14, 0.03, 0.4, 0.06, -0.235, 0.01), bloque(0.16, 0.035, 0.17, 0.4, 0.03, -0.32, 0.01)])
  poner('m-soportes', 'goma', [cilindro(0.075, 0.075, 0.4, -0.025, -0.37, 'y', 0.09)])
  poner('m-soportes', 'metal', [cilindro(0.018, 0.17, 0.4, -0.02, -0.37, 'y'), bulon(0.34, 0.09, -0.254, 'z'), bulon(0.46, 0.09, -0.254, 'z')])
  return piezas
}

/** El mismo motor, junto por material y sin movimiento, para verlo dentro del auto. */
export function motorArmado(): Array<{ acabado: Pieza['acabado']; geo: THREE.BufferGeometry }> {
  const grupos = new Map<Pieza['acabado'], THREE.BufferGeometry[]>()
  const base = new THREE.Object3D()
  for (const p of construirMotor()) {
    if (p.parte && INTERIOR.test(p.parte)) continue
    base.position.set(0, 0, 0)
    base.rotation.set(0, 0, 0)
    p.mov?.(0, base)
    base.updateMatrix()
    grupos.set(p.acabado, [...(grupos.get(p.acabado) ?? []), p.geo.applyMatrix4(base.matrix)])
  }
  return [...grupos].map(([acabado, gs]) => ({ acabado, geo: unir(gs) }))
}
