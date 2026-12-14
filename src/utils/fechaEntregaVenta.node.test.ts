import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fechaEntregaDesdeVenta } from './fechaEntregaVenta'

const f = (observaciones: string | null, fecha_venta = '2026-12-11') =>
  fechaEntregaDesdeVenta({ fecha_venta, observaciones })

describe('fechaEntregaDesdeVenta', () => {
  it('lee la fecha prometida y no la del pago', () => {
    assert.equal(
      f('Pago el 11/12/2026 18:44, operacion 1947. Entrega pedida para el miercoles 16/12. WhatsApp 2645 55-0101.'),
      '2026-12-16'
    )
    assert.equal(f('Retira el 18/12/26'), '2026-12-18')
  })

  it('pasa de año en ventas de diciembre', () => {
    assert.equal(f('Entregar el 5/1'), '2027-01-05')
  })

  it('sin fecha clara devuelve vacío', () => {
    assert.equal(f(null), '')
    assert.equal(f('Prioridad: Normal. Retiro por mostrador\nPago 12/12'), '')
    assert.equal(f('Entrega 10/12'), '')
    assert.equal(f('Entrega 31/02'), '')
  })
})
