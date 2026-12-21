import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { CAMPANIAS, MODELOS } from './datos/financiacionCirculares'
import { calcular, campaniasPara, circular, mejorPorPlazo, pctPatentamiento, type Entrada } from './financiacion'

const tera: Entrada = { tipo: '0km', marca: 'vw', modelo: 'Tera Comfort 170 TSI AT', precio: 0, anioUsado: null, perfil: 'doc', patentamiento: null, gastosCredito: null, monto: 20_000_000 }

describe('calculadora de financiación', () => {
  it('da las cuotas de la pantalla original para Tera Comfort y $20.000.000', () => {
    const mejores = mejorPorPlazo(calcular(tera).opciones)
    assert.deepEqual(
      mejores.map((o) => [o.plan.plazo, o.cuota, o.plan.tna]),
      [[12, 1_666_600, 0], [18, 1_111_200, 0], [36, 758_200, 18], [48, 688_200, 23], [60, 654_600, 26]]
    )
  })

  it('con precio calcula anticipo: valor menos lo que llega en mano, más patentamiento y gastos', () => {
    const r = calcular({ ...tera, precio: 30_000_000, monto: 15_000_000 })
    const o = r.opciones.find((x) => x.campania.id === 'au_sq' && x.plan.tna === 0)!
    assert.equal(r.patentamiento, 900_000) // 3% desde $16M
    assert.equal(o.quebrantoMonto, 0)
    assert.equal(o.prenda, 450_000) // 3% del total financiado, sin interés a tasa 0
    assert.equal(o.anticipo, 30_000_000 - 15_000_000 + 900_000 + 500_000 + 450_000)
  })

  it('el quebranto lleva IVA y achica lo que llega en mano', () => {
    const o = calcular({ ...tera, precio: 30_000_000, monto: 10_000_000 }).opciones.find((x) => x.campania.id === 'au_fm' && x.plan.plazo === 12)!
    assert.equal(o.quebrantoMonto, 1_089_000) // 9% + IVA
    assert.equal(o.enMano, 8_911_000)
  })

  it('respeta la política de riesgo por perfil y el tope de cada plan', () => {
    const dni = calcular({ ...tera, precio: 30_000_000, perfil: 'dni', monto: null })
    assert.equal(dni.maximoFinanciable, 21_000_000) // 70% del valor
    assert.equal(dni.monto, 18_000_000) // sugerido: 60% del valor
    const alto = calcular({ ...tera, precio: 60_000_000, monto: 40_000_000 })
    assert.ok(alto.opciones.every((o) => o.tope >= 40_000_000 - 1))
    assert.ok(alto.fueraDeTope.length > 0)
  })

  it('un usado necesita el año y deja afuera lo que es demasiado viejo', () => {
    const usado: Entrada = { ...tera, tipo: 'usado', precio: 20_000_000, monto: null }
    assert.match(calcular(usado).aviso, /año/)
    const r = calcular({ ...usado, anioUsado: 2018 })
    assert.ok(r.opciones.length > 0)
    assert.ok(r.opciones.every((o) => !o.campania.uva)) // UVA usados: hasta 6 años
    assert.equal(r.maximoFinanciable, 10_000_000) // usados: hasta 50% del valor
    assert.match(calcular({ ...usado, anioUsado: 2010 }).aviso, /antigüedad/)
  })

  it('patentamiento por tramos de valor', () => {
    assert.deepEqual([0, 4_000_000, 9_000_000, 15_000_000, 16_000_000].map(pctPatentamiento), [0, 10, 6, 5, 3])
  })

  it('avisa cuando la circular está vencida', () => {
    assert.equal(circular('vw', '2026-11-15').vencida, false)
    assert.equal(circular('vw', '2026-12-15').vencida, true)
    assert.equal(circular('fd', '2027-03-01').vencida, false) // sin fecha de fin
  })

  it('todos los modelos apuntan a campañas que existen y tienen planes', () => {
    const ids = new Set(CAMPANIAS.map((c) => c.id))
    assert.equal(ids.size, CAMPANIAS.length)
    for (const marca of ['vw', 'rn', 'fd'] as const) {
      for (const m of MODELOS[marca].flatMap((g) => g.modelos)) {
        assert.ok(m.campanias.every((id) => ids.has(id)), m.nombre)
        assert.ok(campaniasPara({ tipo: '0km', marca, modelo: m.nombre }).length > 0, m.nombre)
      }
    }
    assert.ok(CAMPANIAS.every((c) => c.planes.length > 0 && c.planes.every((p) => p.coef > 0 && p.plazo > 0)))
  })
})
