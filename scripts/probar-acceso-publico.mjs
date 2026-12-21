// Intenta, sin ingresar, leer y escribir cada tabla, ejecutar cada función y entrar a archivos y
// canales en vivo. Todo tiene que ser rechazado.
// Uso: npm run test:publico
// No modifica nada aunque algo quedara abierto: las funciones se llaman por GET (solo lectura),
// los borrados llevan un filtro imposible y las altas van vacías.
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const raiz = path.resolve(import.meta.dirname, '..')
const envLocal = path.join(raiz, '.env.local')
const env = fs.existsSync(envLocal) ? fs.readFileSync(envLocal, 'utf8') : ''
const leer = (k) =>
  process.env[k] || new RegExp(`^\\s*${k}\\s*=\\s*["']?([^"'\\s]+)`, 'm').exec(env)?.[1]
const url = leer('VITE_SUPABASE_URL')
const clave = leer('VITE_SUPABASE_ANON_KEY')
if (!url || !clave) {
  console.error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local.')
  process.exit(1)
}

// La lista sale de los archivos de la base, así incluye lo que se agregue después.
const sql = fs
  .readdirSync(path.join(raiz, 'supabase'))
  .filter((f) => /^\d{3}_.*\.sql$/.test(f) && !f.includes('vuelta_atras'))
  .sort()
  .map((f) => fs.readFileSync(path.join(raiz, 'supabase', f), 'utf8'))
  .join('\n')
const PUBLICO = String.raw`(?:public\.)?"?(\w+)"?`
const tablas = new Map()
for (const m of sql.matchAll(new RegExp(String.raw`^create table (?:if not exists )?${PUBLICO}\s*\(\s*"?(\w+)"?`, 'gim')))
  tablas.set(m[1], m[2])
const vistas = new Set(
  [...sql.matchAll(new RegExp(String.raw`^create (?:or replace )?view ${PUBLICO}(?=[\s(])`, 'gim'))].map((m) => m[1])
)

/** Un valor válido de cada tipo: si el dato no se puede leer, la API contesta eso antes que el permiso. */
function valorDePrueba(tipo) {
  if (/\[\]/.test(tipo)) return '{}'
  if (/json/i.test(tipo)) return '{}'
  if (/int|numeric|decimal|real|double|float|serial/i.test(tipo)) return '0'
  if (/uuid/i.test(tipo)) return '00000000-0000-0000-0000-000000000000'
  if (/^(date|timestamp)/i.test(tipo)) return '2000-01-01'
  if (/^time/i.test(tipo)) return '00:00'
  if (/bool/i.test(tipo)) return 'false'
  return ''
}

/** Con todos los argumentos: si falta uno, la API contesta "no existe" y no se prueba nada. */
const funciones = new Map()
for (const m of sql.matchAll(new RegExp(String.raw`^create (?:or replace )?function ${PUBLICO}\s*\(`, 'gim'))) {
  let nivel = 1
  let i = m.index + m[0].length
  let actual = ''
  const partes = []
  for (; nivel > 0; i++) {
    const c = sql[i]
    if (c === '(') nivel++
    if (c === ')') nivel--
    if (nivel === 0 || (c === ',' && nivel === 1)) {
      partes.push(actual.trim())
      actual = ''
    } else actual += c
  }
  if (/^\s*returns\s+(trigger|event_trigger)\b/i.test(sql.slice(i, i + 60))) continue
  const args = partes
    .filter((p) => p && !/^out\s/i.test(p))
    .map((p) => {
      const [nombre, ...tipo] = p.replace(/^(inout|in|variadic)\s+/i, '').split(/\s+/)
      const texto = tipo.join(' ')
      return {
        nombre: nombre.replaceAll('"', ''),
        valor: valorDePrueba(texto.replace(/\s+default\s.*$/is, '')),
        obligatorio: !/\sdefault\s/i.test(texto)
      }
    })
  funciones.set(`${m[1]}(${args.map((a) => a.nombre)})`, { nombre: m[1], args })
}

const cabeceras = { apikey: clave, Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' }
const abiertas = []
const dudosas = []
/** Funciones con el mismo nombre o que reciben una fila entera: la API no llega a ejecutarlas así. */
const sinProbar = []
let bien = 0

async function rechazado(nombre, metodo, ruta, cuerpo, otraRuta) {
  const r = await fetch(url + ruta, { method: metodo, headers: cabeceras, body: cuerpo })
  const texto = await r.text()
  if (/"42501"|row-level security|not_found/.test(texto)) bien++
  else if (/PGRST203/.test(texto) && otraRuta) await rechazado(nombre, metodo, otraRuta)
  else if (/PGRST203|malformed record literal/.test(texto)) sinProbar.push(nombre)
  else if (r.ok) abiertas.push(nombre)
  else dudosas.push(`${nombre} → ${r.status} ${texto.slice(0, 120)}`)
}

const pruebas = []
for (const t of [...tablas.keys(), ...vistas])
  pruebas.push(() => rechazado(`leer ${t}`, 'GET', `/rest/v1/${t}?limit=1`))
for (const [t, columna] of tablas) {
  pruebas.push(() => rechazado(`crear en ${t}`, 'POST', `/rest/v1/${t}`, '[]'))
  pruebas.push(() => rechazado(`borrar en ${t}`, 'DELETE', `/rest/v1/${t}?${columna}=is.null&${columna}=not.is.null`))
}
for (const [firma, { nombre, args }] of funciones) {
  const ruta = (lista) => `/rest/v1/rpc/${nombre}?${new URLSearchParams(lista.map((a) => [a.nombre, a.valor]))}`
  pruebas.push(() => rechazado(`ejecutar ${firma}`, 'GET', ruta(args), undefined, ruta(args.filter((a) => a.obligatorio))))
}
for (const b of ['archivos', 'legajos', 'cc-documentos', 'pedidos-clientes', 'briefs-publicos', 'vehiculos'])
  pruebas.push(() => rechazado(`subir a ${b}`, 'POST', `/storage/v1/object/upload/sign/${b}/prueba-sin-ingresar.txt`, '{}'))

const total = pruebas.length
await Promise.all(Array.from({ length: 8 }, async () => {
  while (pruebas.length) await pruebas.pop()()
}))

const cliente = createClient(url, clave, { auth: { persistSession: false } })
for (const canal of ['global-alerts', 'mensajeria-voice:u:1', 'canal-cualquiera']) {
  const estado = await new Promise((listo) => {
    cliente.channel(canal, { config: { private: true } }).subscribe(listo)
    setTimeout(() => listo('sin respuesta'), 12000)
  })
  if (estado === 'CHANNEL_ERROR') bien++
  else if (estado === 'SUBSCRIBED') abiertas.push(`escuchar ${canal}`)
  else dudosas.push(`escuchar ${canal} → ${estado}`)
}

console.log(`${tablas.size} tablas, ${vistas.size} vistas, ${funciones.size} funciones. ${total + 3} intentos, ${bien} rechazados.`)
if (abiertas.length) console.error(`\nABIERTO SIN INGRESAR (${abiertas.length}):\n  ${abiertas.join('\n  ')}`)
if (sinProbar.length) console.log(`\nNo se pueden probar desde afuera (${sinProbar.length}):\n  ${sinProbar.join('\n  ')}`)
if (dudosas.length) console.error(`\nSin respuesta clara (${dudosas.length}):\n  ${dudosas.join('\n  ')}`)
process.exit(abiertas.length || dudosas.length ? 1 : 0)
