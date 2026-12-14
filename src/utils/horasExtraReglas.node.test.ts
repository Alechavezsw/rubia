import assert from 'node:assert/strict'
import test from 'node:test'
import type { Asistencia } from '../types/api.ts'
import { calcularHorasExtraDia, calcularHorasExtraDiaDetalle } from './asistenciaStats.ts'
import { esFeriado, esFeriadoPago } from './feriadosArgentina.ts'

const de8a16 = { entrada: '08:00', salida: '16:00', horas: null, trabajaSabado: false }

const marca = (fecha: string, entrada: string, salida: string, horas: number) =>
  ({
    id: 1,
    id_usuario: 1,
    fecha,
    hora_entrada: `${fecha}T${entrada}:00-03:00`,
    hora_salida: `${fecha}T${salida}:00-03:00`,
    horas_trabajadas: horas,
    tipo_registro: 'normal'
  }) as Asistencia

const extra = (f: string, e: string, s: string, h: number) => calcularHorasExtraDia(marca(f, e, s, h), f, de8a16, [])

test('un puente trabajado es un día normal, pero faltar no es ausencia', () => {
  assert.equal(extra('2026-12-07', '08:03', '16:07', 8.06), 0)
  assert.equal(esFeriado('2026-12-07'), true)
  assert.equal(esFeriadoPago('2026-12-07'), false)
  // Si ese día se quedó de más, es extra común.
  assert.deepEqual(calcularHorasExtraDiaDetalle(marca('2026-12-07', '08:00', '18:00', 10), '2026-12-07', de8a16, []), {
    extra50: 2,
    extra100: 0,
    total: 2
  })
})

test('el feriado de verdad sigue al 100%', () => {
  assert.deepEqual(calcularHorasExtraDiaDetalle(marca('2026-12-08', '08:00', '16:00', 8), '2026-12-08', de8a16, []), {
    extra50: 0,
    extra100: 8,
    total: 8
  })
})

test('la media hora suma sólo si se completa', () => {
  assert.equal(extra('2026-12-09', '07:49', '16:09', 8.33), 0)
  assert.equal(extra('2026-12-09', '08:00', '16:29', 8.48), 0)
  assert.equal(extra('2026-12-09', '08:00', '16:30', 8.5), 0.5)
  assert.equal(extra('2026-12-09', '08:00', '16:55', 8.92), 0.5)
  assert.equal(extra('2026-12-09', '08:00', '18:00', 10), 2)
  const raro = { ...de8a16, entrada: '07:50' }
  assert.equal(calcularHorasExtraDia(marca('2026-12-09', '07:50', '16:30', 8.67), '2026-12-09', raro, []), 0.5)
})

test('vale igual para los meses anteriores', () => {
  assert.equal(extra('2026-11-26', '07:49', '16:09', 8.33), 0)
  assert.equal(extra('2026-03-23', '08:00', '16:00', 8), 0)
})
