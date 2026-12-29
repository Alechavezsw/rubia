// Carga la base de Rubia Motors en un proyecto de Supabase vacío.
// Uso: npm run db:aplicar
// Lee SUPABASE_DB_URL de .env.local (Supabase → Connect → "Session pooler").
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import pg from 'pg'

const raiz = path.resolve(import.meta.dirname, '..')
const ARCHIVOS = [
  '000_base_erp.sql',
  '001_concesionaria.sql',
  '002_datos_iniciales.sql',
  '003_permisos_equipo.sql',
  '004_correcciones.sql',
  '005_identidad_funciones.sql',
  '006_cierre_publico.sql',
  '007_avisos_en_vivo.sql',
  '008_correcciones_ventas.sql',
  '009_taller.sql',
  '010_areas.sql',
  '011_local.sql'
]
// Proyecto de origen: nunca se toca.
const PROYECTOS_PROHIBIDOS = ['bwdtrzcdzbzrtykjzber']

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

const url = process.env.SUPABASE_DB_URL || leerEnv().SUPABASE_DB_URL
if (!url) {
  console.error('Falta SUPABASE_DB_URL en .env.local. Copiala de Supabase → Connect → Session pooler.')
  process.exit(1)
}
if (PROYECTOS_PROHIBIDOS.some((p) => url.includes(p))) {
  console.error('Esa conexión es del sistema de origen. Este script solo carga un proyecto nuevo de Rubia.')
  process.exit(1)
}

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
const cliente = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } })
await cliente.connect()
const host = new URL(url.replace(/^postgres(ql)?:/, 'http:')).hostname
console.log(`Conectado a ${host}`)

const ya = await cliente.query(`select to_regclass('public.usuarios') is not null as hay`)
if (ya.rows[0].hay) {
  console.error('La base ya tiene tablas del sistema. No cargo nada para no pisar datos.')
  await cliente.end()
  process.exit(1)
}

for (const nombre of ARCHIVOS) {
  const sql = fs.readFileSync(path.join(raiz, 'supabase', nombre), 'utf8')
  process.stdout.write(`${nombre}… `)
  try {
    await cliente.query('begin')
    await cliente.query(sql)
    await cliente.query('commit')
    console.log('listo')
  } catch (e) {
    await cliente.query('rollback')
    console.log('error')
    console.error(e.message, e.where ?? '')
    await cliente.end()
    process.exit(1)
  }
}

// Primer usuario (gerencia). Los demás se crean desde la app.
const rl = readline.createInterface({ input: process.stdin })
const lineas = rl[Symbol.asyncIterator]()
const preguntar = async (texto) => {
  process.stdout.write(texto)
  const r = await lineas.next()
  return r.done ? '' : r.value
}
const email = (await preguntar('Email del primer usuario (gerencia): ')).trim()
const clave = await preguntar('Contraseña (mínimo 10 caracteres): ')
rl.close()
if (email && clave.length >= 10) {
  await cliente.query(
    `insert into public.usuarios (nombre, password_hash, rol)
     values ($1, extensions.crypt($2, extensions.gen_salt('bf')), 'gerencia')`,
    [email, clave]
  )
  console.log(`Usuario ${email} creado.`)
} else {
  console.log('No creé el usuario: falta el email o la contraseña es corta. Crealo después con el SQL del README.')
}
await cliente.end()
console.log('Base lista.')
