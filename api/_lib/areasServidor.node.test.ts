import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

process.env.SUPABASE_URL = 'https://prueba.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'clave-de-prueba'
process.env.PLOT_LAB_STAFF_JWT_SECRET = 'secreto-de-prueba'

/** Base simulada: responde por tabla y anota cada pedido. */
type Respuesta = { estado?: number; datos: unknown }
let tablas: Record<string, Respuesta> = {}
let pedidos: Array<{ metodo: string; tabla: string; consulta: string; cuerpo: unknown }> = []
globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(entrada))
  const tabla = url.pathname.split('/').at(-1)!
  pedidos.push({ metodo: init?.method ?? 'GET', tabla, consulta: decodeURIComponent(url.search), cuerpo: init?.body ? JSON.parse(String(init.body)) : null })
  const r = tablas[tabla] ?? { datos: [] }
  return new Response(JSON.stringify(r.datos), { status: r.estado ?? 200, headers: { 'Content-Type': 'application/json' } })
}) as typeof fetch

async function llamar(archivo: string, rol: string, o: { query?: object; body?: object }) {
  const { signStaffJwt } = await import('./staffJwt')
  const { default: handler } = await import(archivo)
  const token = signStaffJwt({ id: 7, nombre: 'Prueba', rol })
  let codigo = 200
  let datos: any
  const res: any = { setHeader: () => res, status: (c: number) => ((codigo = c), res), json: (d: unknown) => ((datos = d), res), end: () => res }
  const headers = { authorization: `Bearer ${token}`, host: 'localhost' }
  await handler({ method: o.body ? 'POST' : 'GET', query: o.query ?? {}, body: o.body, headers }, res)
  return { codigo, datos }
}
const CONCESIONARIA = '../concesionaria'
const AREAS = '../admin/usuarios-areas'
const asignadas = (...areas: string[]) => { tablas.rm_usuario_areas = { datos: [{ areas }] } }
const orden = (area: string) => { tablas.rm_ordenes_taller = { datos: [{ id: 'o1', area, estado: 'recibido', version: 1, items: [], pagos: [], historial: [] }] } }
const escrituras = () => pedidos.filter((p) => p.metodo !== 'GET')

beforeEach(() => { tablas = {}; pedidos = [] })

test('las órdenes se piden a la base ya filtradas por área', async () => {
  asignadas('mecanica', 'lavadero')
  assert.equal((await llamar(CONCESIONARIA, 'imprenta', { query: { col: 'ordenes' } })).codigo, 200)
  assert.match(pedidos.find((p) => p.tabla === 'rm_ordenes_taller')!.consulta, /area=in\.\(mecanica,lavadero\)/)
})
test('sin áreas asignadas no hay filtro', async () => {
  await llamar(CONCESIONARIA, 'mostrador', { query: { col: 'ordenes' } })
  assert.doesNotMatch(pedidos.find((p) => p.tabla === 'rm_ordenes_taller')!.consulta, /area/)
})
test('lo de otra área se rechaza sin leerlo', async () => {
  asignadas('mecanica')
  assert.equal((await llamar(CONCESIONARIA, 'mostrador', { query: { col: 'operaciones' } })).codigo, 403)
  assert.ok(!pedidos.some((p) => p.tabla === 'rm_operaciones'))
})
test('no se pasa de estado ni se edita una orden de otra área', async () => {
  asignadas('mecanica')
  orden('lavadero')
  assert.equal((await llamar(CONCESIONARIA, 'mostrador', { body: { accion: 'pasar', id: 'o1', destino: 'diagnostico' } })).codigo, 403)
  assert.equal((await llamar(CONCESIONARIA, 'mostrador', { body: { accion: 'guardar', col: 'ordenes', fila: { id: 'o1', version: 1, notas: 'x' } } })).codigo, 400)
  assert.deepEqual(escrituras(), [])
})
test('si falta la tabla vale solo el rol; ante otro error no se muestra nada', async () => {
  tablas.rm_usuario_areas = { estado: 404, datos: { code: 'PGRST205', message: 'no existe' } }
  assert.equal((await llamar(CONCESIONARIA, 'mostrador', { query: { col: 'operaciones' } })).codigo, 200)
  tablas.rm_usuario_areas = { estado: 403, datos: { code: '42501', message: 'sin permiso' } }
  assert.equal((await llamar(CONCESIONARIA, 'mostrador', { query: { col: 'operaciones' } })).codigo, 500)
})
test('solo gerencia y administración asignan áreas, según el rol que figura en la base', async () => {
  tablas.usuarios = { datos: [{ rol: 'mostrador', activo: true }] }
  assert.equal((await llamar(AREAS, 'gerencia', { body: { id_usuario: 3, areas: ['ventas'] } })).codigo, 403)
  tablas.usuarios = { datos: [{ rol: 'gerencia', activo: false }] }
  assert.equal((await llamar(AREAS, 'gerencia', { body: { id_usuario: 3, areas: ['ventas'] } })).codigo, 403)
  assert.deepEqual(escrituras(), [])
})
test('guarda las áreas válidas y rechaza las desconocidas', async () => {
  tablas.usuarios = { datos: [{ rol: 'gerencia', activo: true }] }
  assert.equal((await llamar(AREAS, 'gerencia', { body: { id_usuario: 3, areas: ['inventada'] } })).codigo, 400)
  assert.deepEqual(escrituras(), [])
  assert.deepEqual((await llamar(AREAS, 'gerencia', { body: { id_usuario: 3, areas: ['mecanica', 'ventas'] } })).datos, { areas: ['ventas', 'mecanica'] })
  assert.deepEqual((escrituras()[0].cuerpo as { areas: string[] }).areas, ['ventas', 'mecanica'])
})
