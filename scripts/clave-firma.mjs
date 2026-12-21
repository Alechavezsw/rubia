/**
 * Clave con la que el servidor firma el pase del equipo (api/_lib/supabasePase.ts).
 *
 *   npm run clave:firma               la crea, la guarda en .env.local y la copia para importarla en Supabase
 *   npm run clave:firma -- copiar     la vuelve a copiar
 *   npm run clave:firma -- comprobar  confirma que Supabase la acepta y vacía el portapapeles
 *
 * Nunca muestra la clave.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'

const ARCHIVO = '.env.local'
const NOMBRE = 'SUPABASE_JWT_PRIVATE_JWK'

const salir = (mensaje) => {
  console.error(`\n✖ ${mensaje}\n`)
  process.exit(1)
}
if (!fs.existsSync(ARCHIVO)) salir(`No encuentro ${ARCHIVO}. Corré el comando desde la carpeta del proyecto.`)

const leer = (nombre) => {
  const linea = fs.readFileSync(ARCHIVO, 'utf8').split(/\r?\n/).find((l) => l.startsWith(`${nombre}=`))
  return linea ? linea.slice(nombre.length + 1).trim().replace(/^(['"])(.*)\1$/, '$2') : ''
}
const guardar = (clave) => {
  const texto = fs.readFileSync(ARCHIVO, 'utf8')
  const salto = texto.includes('\r\n') ? '\r\n' : '\n'
  const lineas = texto.split(/\r?\n/).filter((l) => !l.startsWith(`${NOMBRE}=`))
  while (lineas.length && !lineas.at(-1).trim()) lineas.pop()
  fs.writeFileSync(ARCHIVO, [...lineas, `${NOMBRE}='${JSON.stringify(clave)}'`, ''].join(salto))
}
const leerClave = () => {
  const texto = leer(NOMBRE)
  if (!texto) return null
  try {
    return JSON.parse(texto)
  } catch {
    return salir(`${NOMBRE} no es un JSON válido en ${ARCHIVO}.`)
  }
}
const copiar = (clave) => {
  if (spawnSync('clip', { input: JSON.stringify(clave), shell: true }).status !== 0)
    salir('La clave está guardada, pero no pude copiarla. Probá: npm run clave:firma -- copiar')
  console.log('✔ Clave copiada. Pegala en Supabase y en ningún otro lado.\n')
}

const accion = process.argv[2] || 'crear'

if (accion === 'crear') {
  if (leerClave()) salir(`Ya hay una clave en ${ARCHIVO}; no la reemplacé. Para copiarla: npm run clave:firma -- copiar`)
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' })
  // Mismo formato que `supabase gen signing-key --algorithm ES256`.
  const clave = { ...privateKey.export({ format: 'jwk' }), kid: crypto.randomUUID(), use: 'sig', key_ops: ['sign', 'verify'], alg: 'ES256', ext: true }
  guardar(clave)
  console.log(`\n✔ Clave creada y guardada en ${ARCHIVO}.`)
  copiar(clave)
} else if (accion === 'copiar') {
  copiar(leerClave() || salir('Todavía no hay clave. Creala con: npm run clave:firma'))
} else if (accion === 'comprobar') {
  const clave = leerClave() || salir('Todavía no hay clave. Creala con: npm run clave:firma')
  const url = leer('VITE_SUPABASE_URL').replace(/\/$/, '')
  const anon = leer('VITE_SUPABASE_ANON_KEY')
  if (!url || !anon) salir(`Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en ${ARCHIVO}.`)

  const { keys = [] } = await (await fetch(`${url}/auth/v1/.well-known/jwks.json?sin_cache=${Date.now()}`)).json()
  const publicada = keys.find((k) => k.x === clave.x && k.y === clave.y)
  if (!publicada) salir('Supabase todavía no muestra esta clave. Revisá que la importación haya terminado y probá de nuevo.')
  if (publicada.kid !== clave.kid) {
    clave.kid = publicada.kid
    guardar(clave)
    console.log('✔ Supabase le puso otro identificador; lo actualicé.')
  }

  // Un pase de un usuario que no existe: si la firma vale, responde 200 sin datos; si no, 401.
  const b64 = (dato) => Buffer.from(JSON.stringify(dato)).toString('base64url')
  const ahora = Math.floor(Date.now() / 1000)
  const datos = `${b64({ alg: 'ES256', typ: 'JWT', kid: clave.kid })}.${b64({ role: 'authenticated', aud: 'authenticated', sub: '00000000-0000-4000-8000-000999999999', staff_id: 999999999, iat: ahora, exp: ahora + 60 })}`
  const firma = crypto.sign('sha256', Buffer.from(datos), { key: crypto.createPrivateKey({ key: clave, format: 'jwk' }), dsaEncoding: 'ieee-p1363' })
  const res = await fetch(`${url}/rest/v1/proveedores?select=id&limit=1`, { headers: { apikey: anon, Authorization: `Bearer ${datos}.${firma.toString('base64url')}` } })
  if (!res.ok) salir(`Supabase rechazó el pase (${res.status}): ${(await res.text()).slice(0, 200)}`)
  if ((await res.json()).length) salir('El pase de un usuario inexistente pudo ver datos. No sigas: hay que revisar las reglas.')
  spawnSync('clip', { input: '', shell: true })
  console.log('\n✔ Supabase acepta la clave, y un usuario inexistente no ve nada.\n✔ Portapapeles vacío. Ya podés reiniciar la app y volver a ingresar.\n')
} else salir('Opciones: crear, copiar, comprobar.')
