import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Capa, ParteId } from './revision'

/** Formas con las que se arman el auto y el motor. */

/** pintura: toma el color del auto. Los demás tienen material propio. */
export type Acabado = 'pintura' | 'vidrio' | 'negro' | 'goma' | 'metal' | 'faro' | 'piloto' | 'tela' | 'motor' | 'pantalla' | 'patente'
  | 'aluminio' | 'hierro' | 'cobre' | 'tapa' | 'ceramica' | 'cable'
/** Ubica la pieza para un giro del cigüeñal, en radianes. */
export type Movimiento = (giro: number, malla: THREE.Object3D) => void
export type Pieza = { parte: ParteId | null; acabado: Acabado; geo: THREE.BufferGeometry; capa: Capa; mov?: Movimiento; /** Recorrido de un cable, para ver pasar la corriente. */ ruta?: P3[] }

export type P3 = [number, number, number]

/** Superficie a partir de una función de (u, v), con u y v de 0 a 1. */
export function superficie(nu: number, nv: number, f: (u: number, v: number) => P3): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      pos.push(...f(i / nu, j / nv))
      uv.push(i / nu, j / nv)
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const k = j * (nu + 1) + i
      idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export const bloque = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.03, giroZ = 0) => {
  // Los cantos chicos no se notan: menos triángulos para el celular.
  const canto = Math.min(r, w / 2.1, h / 2.1, d / 2.1)
  const g = canto < 0.012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, canto < 0.03 ? 1 : 2, canto)
  if (giroZ) g.rotateZ(giroZ)
  return g.translate(x, y, z)
}
export const cilindro = (r: number, largo: number, x: number, y: number, z: number, eje: 'x' | 'y' | 'z' = 'z', r2 = r) => {
  const g = new THREE.CylinderGeometry(r, r2, largo, Math.max(r, r2) < 0.03 ? 12 : 24)
  if (eje === 'z') g.rotateX(Math.PI / 2)
  if (eje === 'x') g.rotateZ(Math.PI / 2)
  return g.translate(x, y, z)
}
export const tubo = (puntos: P3[], r: number, tramos = 60) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p))), tramos, r, r < 0.012 ? 5 : 8)
export const unir = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => {
  const s = g.index ? g.toNonIndexed() : g
  for (const n of Object.keys(s.attributes)) if (!['position', 'normal', 'uv'].includes(n)) s.deleteAttribute(n)
  return s
}))!
