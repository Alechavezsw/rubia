import assert from 'node:assert/strict'
import test from 'node:test'
import { elegirVoz, partirParaVoz, textoParaVoz } from './vozTexto'

test('saca el formato y dice montos y unidades', () => {
  assert.equal(
    textoParaVoz('## Listo\n- **Vinilo**: 1,5 m² a $ 24.000,00\n- Seña: $20.000,50\nVer [la OP](https://x.com/1) ✅'),
    'Listo. Vinilo: 1,5 metros cuadrados a 24000 pesos. Seña: 20000 pesos con 50. Ver la O P.'
  )
  assert.equal(textoParaVoz('Debe $ 1.250.000.'), 'Debe 1250000 pesos.')
})

test('las tablas y lo muy largo quedan para la pantalla', () => {
  assert.equal(textoParaVoz('Tenés dos ventas:\n| a | b |\n|---|---|\n| 1 | 2 |'), 'Tenés dos ventas: El resto está en pantalla.')
  const largo = textoParaVoz('Esta es una frase de prueba. '.repeat(100))
  assert.ok(largo.length < 760 && largo.endsWith('El resto está en pantalla.'))
  assert.equal(textoParaVoz(''), '')
})

test('parte en trozos cortos sin perder palabras', () => {
  const t = 'Una frase bastante común para leer en voz alta. '.repeat(20).trim()
  const p = partirParaVoz(t)
  assert.ok(p.length > 3 && p.every((x) => x.length <= 180))
  assert.equal(p.join(' '), t)
  assert.deepEqual(partirParaVoz(''), [])
})

test('prefiere una voz argentina y nunca una en otro idioma', () => {
  const v = (lang: string, name = 'x') => ({ lang, name })
  assert.equal(elegirVoz([v('en-US'), v('es-ES', 'Google español'), v('es-MX'), v('es_AR')])?.lang, 'es_AR')
  assert.equal(elegirVoz([v('es-ES'), v('es-MX')])?.lang, 'es-MX')
  assert.equal(elegirVoz([v('en-US')]), null)
})
