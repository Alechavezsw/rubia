// Crea un usuario del sistema o le cambia la contraseña si ya existe.
// Uso: npm run usuario:crear
// Lee SUPABASE_DB_URL de .env.local. La contraseña se escribe en la terminal y no se muestra.
import fs from 'node:fs'
import path from 'node:path'
import pg from 'pg'

const raiz = path.resolve(import.meta.dirname, '..')
const ROLES = ['gerencia', 'administracion', 'ventas', 'recursos-humanos']

function leerEnv() {
  const archivo = path.join(raiz, '.env.local')
  if (!fs.existsSync(archivo)) return {}
  return Object.fromEntries(
    fs.readFileSync(archivo, 'utf8').split(/\r?\n/)
      .map((l) => /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(l))
      .filter(Boolean)
      .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')])
  )
}

// Lee una línea de la terminal. Con oculto=true no muestra lo que se escribe.
function preguntar(texto, oculto = false) {
  return new Promise((resolve) => {
    process.stdout.write(texto)
    const entrada = process.stdin
    let valor = ''
    if (entrada.isTTY) entrada.setRawMode(true)
    entrada.resume()
    entrada.setEncoding('utf8')
    const alTeclear = (datos) => {
      for (const c of datos) {
        if (c === '\r' || c === '\n') {
          if (entrada.isTTY) entrada.setRawMode(false)
          entrada.pause()
          entrada.off('data', alTeclear)
          process.stdout.write('\n')
          return resolve(valor)
        }
        if (c === '\u0003') process.exit(1)
        if (c === '\u007f' || c === '\b') {
          if (valor) { valor = valor.slice(0, -1); if (!oculto) process.stdout.write('\b \b') }
          continue
        }
        valor += c
        process.stdout.write(oculto ? '*' : c)
      }
    }
    entrada.on('data', alTeclear)
  })
}

const url = process.env.SUPABASE_DB_URL || leerEnv().SUPABASE_DB_URL
if (!url) {
  console.error('Falta SUPABASE_DB_URL en .env.local. Copiala de Supabase → Connect → Session pooler.')
  process.exit(1)
}

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
const cliente = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } })
await cliente.connect()

const { rows: rolesBase } = await cliente.query('select distinct rol from public.usuarios')
const roles = [...new Set([...ROLES, ...rolesBase.map((r) => r.rol)])]

const nombre = (await preguntar('Usuario (email): ')).trim().toUpperCase()
if (!nombre) { console.log('Sin usuario, no hice nada.'); process.exit(0) }

const { rows: existe } = await cliente.query('select id, rol from public.usuarios where upper(nombre) = $1', [nombre])

let rol = existe[0]?.rol
if (!existe.length) {
  const r = (await preguntar(`Rol (${roles.join(', ')}) [gerencia]: `)).trim() || 'gerencia'
  if (!roles.includes(r)) { console.log(`Rol desconocido: ${r}`); process.exit(1) }
  rol = r
}

const clave = await preguntar('Contraseña (mínimo 10 caracteres): ', true)
const repetida = await preguntar('Repetí la contraseña: ', true)
if (clave.length < 10) { console.log('La contraseña es corta. No hice nada.'); process.exit(1) }
if (clave !== repetida) { console.log('Las contraseñas no coinciden. No hice nada.'); process.exit(1) }

if (existe.length) {
  await cliente.query(
    `update public.usuarios set password_hash = extensions.crypt($2, extensions.gen_salt('bf')) where id = $1`,
    [existe[0].id, clave]
  )
  console.log(`Listo: le cambié la contraseña a ${nombre} (${rol}).`)
} else {
  await cliente.query(
    `insert into public.usuarios (nombre, password_hash, rol)
     values ($1, extensions.crypt($2, extensions.gen_salt('bf')), $3)`,
    [nombre, clave, rol]
  )
  console.log(`Listo: creé el usuario ${nombre} con rol ${rol}.`)
}
await cliente.end()
