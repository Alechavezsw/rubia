import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { construir } from './carroceria'
import { construirMotor, DESPIECE, ENVOLTURA, piston } from './motor3d'
import type { Pieza } from './piezas'
import { PARTES, type Capa } from './revision'

const ids = (c: Capa) => PARTES.filter((p) => p.capa === c).map((p) => p.id as string)

/** Partes que no se pueden tocar desde ningún lado: se tiran rayos a sus vértices desde alrededor. */
function tapadas(piezas: Pieza[], capa: Capa, { desarmado = false, corte = false, bajo = 0.12 } = {}): string[] {
  const mallas = piezas.filter((p) => p.capa === capa && (p.parte || capa === 'fuera') && !(corte && ENVOLTURA.test(p.parte ?? ''))).map((p) => {
    const m = new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    p.mov?.(0.6, m)
    const d = desarmado && p.parte && DESPIECE[p.parte]
    if (d) m.position.add(new THREE.Vector3(...d))
    m.name = p.parte ?? ''
    m.updateMatrixWorld()
    return m
  })
  const rayo = new THREE.Raycaster()
  const seVe = (id: string) => {
    for (const m of mallas.filter((x) => x.name === id)) {
      const pos = m.geometry.getAttribute('position')
      for (let k = 0; k < 24; k++) {
        const blanco = new THREE.Vector3().fromBufferAttribute(pos, Math.floor((k / 24) * pos.count)).applyMatrix4(m.matrixWorld)
        for (let a = 0; a < 8; a++)
          for (const alto of [bajo, 0.5, 1.1]) {
            const ojo = new THREE.Vector3(Math.cos((a / 4) * Math.PI) * Math.cos(alto), Math.sin(alto), Math.sin((a / 4) * Math.PI) * Math.cos(alto)).multiplyScalar(9)
            rayo.set(ojo, blanco.clone().sub(ojo).normalize())
            if (rayo.intersectObjects(mallas, false)[0]?.object.name === id) return true
          }
      }
    }
    return false
  }
  return ids(capa).filter((id) => !seVe(id))
}

for (const s of ['auto', 'suv', 'pickup'] as const)
  test(`${s}: cada parte de la lista existe en el modelo y se puede tocar`, () => {
    const piezas = construir(s)
    assert.deepEqual(tapadas(piezas, 'fuera'), [])
    for (const c of ['dentro', 'mecanica', 'electricidad'] as const) assert.deepEqual(tapadas(piezas, c, { bajo: c === 'mecanica' ? -0.5 : 0.12 }), [], c)
    for (const p of piezas) if (p.parte) assert.ok(ids(p.capa).includes(p.parte), p.parte)
  })

test('motor: cada pieza se puede tocar desarmado, y lo interior también en marcha', () => {
  const piezas = construirMotor()
  assert.deepEqual(Object.keys(DESPIECE).sort(), ids('motor').sort())
  assert.deepEqual(tapadas(piezas, 'motor', { desarmado: true, bajo: -0.5 }), [])
  assert.deepEqual(tapadas(piezas, 'motor', { corte: true, bajo: -0.5 }).filter((id) => !ENVOLTURA.test(id)), [])
})

test('el modelo no tiene medidas rotas', () => {
  for (const p of [...construir('auto'), ...construir('suv'), ...construir('pickup'), ...construirMotor()])
    assert.ok((p.geo.getAttribute('position').array as Float32Array).every(Number.isFinite), p.parte ?? p.acabado)
})

test('la biela mantiene su largo en toda la vuelta', () => {
  for (let t = 0; t < 6.3; t += 0.3) {
    const p = piston(t)
    assert.ok(Math.abs(Math.hypot(p.altura - p.y, p.z) - 0.27) < 1e-9)
    // El extremo de la biela cae justo en el muñón.
    assert.ok(Math.abs(p.altura - 0.27 * Math.cos(p.giro) - p.y) < 1e-9)
    assert.ok(Math.abs(-0.27 * Math.sin(p.giro) - p.z) < 1e-9)
  }
})
