#!/usr/bin/env node
/**
 * Control del Portal de Clientes (src/portal): las pantallas no leen ni escriben datos con
 * la clave pública de Supabase por su cuenta.
 *   - Lo privado del cliente va por src/portal/services/portalApi.ts (servidor + token).
 *   - Lo público (catálogo, reclamos, pedido de acceso) va por src/portal/services/portalPublicApi.ts.
 * Uso: node scripts/check-portal-datos.mjs  (sale con código 1 si encuentra algo fuera de lugar)
 */
import fs from 'node:fs'
import path from 'node:path'

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const portal = path.join(raiz, 'src', 'portal')

/** Únicos archivos del portal que hablan con Supabase directamente. */
const CON_SUPABASE = new Set(['src/portal/services/portalPublicApi.ts', 'src/portal/services/portalApi.ts'])

function archivos(dir) {
  const out = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...archivos(p))
    else if (/\.(tsx?|jsx?)$/.test(e.name)) out.push(p)
  }
  return out
}

const problemas = []
for (const abs of archivos(portal)) {
  const rel = path.relative(raiz, abs).replace(/\\/g, '/')
  const lineas = fs.readFileSync(abs, 'utf8').split(/\r?\n/)
  lineas.forEach((linea, i) => {
    const donde = `${rel}:${i + 1}`
    if (/\bapiService\s*\./.test(linea)) problemas.push(`${donde}  apiService → usar portalApi (privado) o portalPublicApi (público)`)
    if (!CON_SUPABASE.has(rel) && /\bsupabase\s*\.\s*(from|rpc)\s*\(/.test(linea)) problemas.push(`${donde}  supabase directo → usar portalApi o portalPublicApi`)
    if (/localStorage\.(getItem|setItem)\(\s*['"]cliente_web['"]/.test(linea)) problemas.push(`${donde}  sesión vieja cliente_web`)
  })
}

if (problemas.length) {
  console.error(`Portal de Clientes: ${problemas.length} acceso(s) a datos fuera de portalApi/portalPublicApi:\n`)
  for (const p of problemas) console.error(`  ${p}`)
  process.exit(1)
}
console.log('Portal de Clientes: OK, los datos pasan por portalApi y portalPublicApi.')
