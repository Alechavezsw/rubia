#!/usr/bin/env node
/**
 * Fronteras entre el Portal de Clientes (src/portal) y Rubia Motors:
 *   1. src/portal solo importa de src/portal o de la lista COMPARTIDO de abajo.
 *   2. Fuera de src/portal, solo src/App.tsx importa del portal (las rutas /cliente).
 * Si un módulo nuevo tiene que compartirse, sumalo a COMPARTIDO a conciencia: lo que entra
 * acá viaja en el bundle del portal.
 * Uso: node scripts/check-fronteras-portal.mjs  (sale con código 1 si encuentra un cruce)
 */
import fs from 'node:fs'
import path from 'node:path'

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const src = path.join(raiz, 'src')

/** Módulos de fuera de src/portal que el portal puede usar (sin extensión, relativos a src/). */
const COMPARTIDO = new Set([
  'types/api',
  'services/supabaseClient',
  'services/commerceCatalogService',
  'services/commerceStockService',
  'services/clienteCarritoExtras',
  'components/payments/MercadoPagoCheckoutPanel',
  'components/BriefMockupCard',
  'constants/clienteBriefForm',
  'data/satisfaccionRatings',
  'utils/plotLabApiOrigin',
  'utils/storage',
  'utils/capturePedidoMockup',
  'utils/clienteMensajesThread',
  'utils/pedidoMensajePiiFilter',
  // Página pública /brief/:token, que el portal muestra dentro del formulario de brief (carga diferida).
  'pages/BriefPublicoPage'
])

/** Fuera del portal, únicos archivos que pueden importar de src/portal. */
const ENTRADAS = new Set(['App.tsx'])

function archivos(dir) {
  const out = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...archivos(p))
    else if (/\.(tsx?|jsx?)$/.test(e.name)) out.push(p)
  }
  return out
}

const RE_IMPORT = /(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g
const problemas = []
for (const abs of archivos(src)) {
  const rel = path.relative(src, abs).replace(/\\/g, '/')
  const enPortal = rel.startsWith('portal/')
  const texto = fs.readFileSync(abs, 'utf8')
  for (const m of texto.matchAll(RE_IMPORT)) {
    const destino = path.relative(src, path.resolve(path.dirname(abs), m[1])).replace(/\\/g, '/')
    const sinExt = destino.replace(/\.(tsx?|jsx?)$/, '')
    const destinoEnPortal = destino.startsWith('portal/')
    if (enPortal && !destinoEnPortal && !destino.endsWith('.css') && !COMPARTIDO.has(sinExt)) {
      problemas.push(`src/${rel} importa src/${destino} (no está en COMPARTIDO)`)
    }
    if (!enPortal && destinoEnPortal && !ENTRADAS.has(rel)) {
      problemas.push(`src/${rel} importa src/${destino} (Rubia Motors no puede usar código del portal)`)
    }
  }
}

if (problemas.length) {
  console.error(`Fronteras del portal: ${problemas.length} cruce(s):\n`)
  for (const p of problemas) console.error(`  ${p}`)
  process.exit(1)
}
console.log('Fronteras del portal: OK.')
