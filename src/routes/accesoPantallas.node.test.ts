import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accesoPantalla } from './accesoPantallas.ts'

test('las pantallas heredadas están apagadas, con sus subrutas', () => {
  for (const r of ['/totem', '/totem/autogestion/checkout', '/brief/abc', '/cliente', '/cliente/login', '/embed/chat', '/tablet-reloj'])
    assert.equal(accesoPantalla(r), 'apagada', r)
})

test('no alcanza con cambiar cómo se escribe la dirección', () => {
  for (const r of ['/Totem', '/%74otem', '/totem/', '//totem']) assert.equal(accesoPantalla(r), 'apagada', r)
})

test('las del equipo piden ingreso', () => {
  for (const r of ['/firma-cliente/123', '/op-public/9', '/asesor']) assert.equal(accesoPantalla(r), 'equipo', r)
})

test('la web y las pantallas internas de nombre parecido siguen igual', () => {
  for (const r of ['/web', '/web/stock', '/login', '/', '/clientes/dashboard', '/clientes-web', '/briefs-pendientes', '/asesor-presupuestos', '/presupuestos', '/vehiculos'])
    assert.equal(accesoPantalla(r), 'normal', r)
})
