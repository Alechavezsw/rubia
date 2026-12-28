import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { ADMIN_MODULE_CATALOG, canUserAccessModule } from '../../components/admin-module/adminModuleCatalog'
import { agruparModulos } from '../../components/admin-module/gruposModulos'
import type { Usuario } from '../../hooks/useAuth'
import { areasDeRuta, inicioPorArea, rutaPermitida } from '../../utils/accesoAreas'
import { AREAS, AREAS_ORDEN, areasOrdenDe, areasValidas, type AreaId } from './areas'
import { prepararGuardado, puedeEscribir, puedeLeer } from './permisos'
import { ordenVacia } from './taller'
import type { OrdenTaller } from './tipos'

const u = (rol: Usuario['rol'], ...areas: AreaId[]) => ({ nombre: 'x', quien: 'x', rol, areas })
const ot = (area: OrdenTaller['area']): OrdenTaller => ({ ...ordenVacia(), id: 'o', numero: 'OT-0001', codigo: 'b2c3d4f5g6h7', creado_en: '2026-12-01', version: 1, area, marca: 'FORD', modelo: 'KA', cliente_nombre: 'Ana', motivo: 'x' })
const nueva = (area: OrdenTaller['area']) => ({ ...ordenVacia(), area, marca: 'FORD', modelo: 'KA', cliente_nombre: 'Ana', motivo: 'x' })

describe('límite por área', () => {
  it('sin áreas asignadas vale solo el rol, como antes', () => {
    assert.equal(puedeLeer('ordenes', u('mostrador')), true)
    assert.equal(puedeLeer('ordenes', u('imprenta')), false)
    assert.equal(puedeLeer('operaciones', u('compras')), false)
  })
  it('las áreas recortan lo que el rol permite y no lo amplían fuera del taller', () => {
    assert.equal(puedeLeer('operaciones', u('mostrador', 'mecanica')), false)
    assert.equal(puedeLeer('operaciones', u('compras', 'ventas')), false)
    assert.equal(puedeEscribir('operaciones', u('mostrador', 'ventas')), true)
  })
  it('tener un área del taller alcanza para sus órdenes; un externo no entra nunca', () => {
    assert.equal(puedeEscribir('ordenes', u('imprenta', 'chapa-pintura')), true)
    assert.equal(puedeLeer('ordenes', u('imprenta', 'rrhh')), false)
    assert.equal(puedeLeer('ordenes', u('operario-bolsa', 'mecanica')), false)
  })
  it('gerencia y administración no tienen límite', () => {
    for (const rol of ['gerencia', 'administracion'] as const) {
      assert.equal(puedeLeer('operaciones', u(rol, 'lavadero')), true)
      assert.deepEqual(areasOrdenDe(u(rol, 'lavadero')), [...AREAS_ORDEN])
    }
  })
  it('descarta áreas desconocidas y repetidas', () => assert.deepEqual(areasValidas(['mecanica', 'ventas', 'x', 'ventas']), ['ventas', 'mecanica']))
})

describe('órdenes por área', () => {
  it('no se edita ni se abre una orden de otra área', () => {
    assert.throws(() => prepararGuardado('ordenes', ot('lavadero'), { notas: 'a' }, u('imprenta', 'mecanica')), /otra área/)
    assert.throws(() => prepararGuardado('ordenes', null, nueva('lavadero'), u('imprenta', 'mecanica')), /No tenés asignada/)
    assert.throws(() => prepararGuardado('ordenes', null, nueva('x' as never), u('mostrador')), /Elegí el área/)
  })
  it('pasarla a otra área queda en el historial, sin que lo vea el cliente', () => {
    const d = prepararGuardado('ordenes', ot('mecanica'), { area: 'lavadero' }, u('imprenta', 'mecanica'))
    assert.equal(d.area, 'lavadero')
    assert.equal(d.historial?.at(-1)?.texto, 'Pasó de Mecánica a Lavadero.')
    assert.equal(d.historial?.at(-1)?.publico, false)
  })
  it('guardar sin cambiar de área no agrega novedades', () => {
    const d = prepararGuardado('ordenes', ot('mecanica'), { area: 'mecanica', notas: 'a' }, u('mostrador'))
    assert.deepEqual(Object.keys(d), ['notas'])
  })
})

describe('pantallas y menú', () => {
  it('usa la dirección más específica y no confunde nombres parecidos', () => {
    assert.deepEqual(areasDeRuta('/erp/facturas/nueva?x=1'), ['contable', 'ventas'])
    assert.deepEqual(areasDeRuta('/erp/asientos'), ['contable'])
    assert.deepEqual(areasDeRuta('/tallerista'), [])
  })
  it('corta otras áreas y deja abierto lo de todos', () => {
    const m = u('imprenta', 'mecanica')
    assert.deepEqual(['/taller', '/chat', '/mis-recibos', '/compras/crear-pedido'].map((r) => rutaPermitida(m, r)), [true, true, true, true])
    assert.deepEqual(['/ventas', '/RRHH/dashboard', '/erp', '/equipamiento'].map((r) => rutaPermitida(m, r)), [false, false, false, false])
    assert.equal(rutaPermitida(u('mostrador'), '/ventas'), true)
  })
  it('el inicio de cada área se puede abrir', () => {
    for (const a of AREAS) assert.equal(rutaPermitida(u('mostrador', a), inicioPorArea(u('mostrador', a))!), true, a)
    assert.equal(inicioPorArea(u('mostrador')), null)
  })
  it('todo módulo del menú abre una pantalla permitida', () => {
    for (const a of AREAS) for (const rol of ['mostrador', 'imprenta', 'caja', 'compras', 'recursos-humanos'] as const)
      for (const m of ADMIN_MODULE_CATALOG) if (canUserAccessModule(u(rol, a), m)) assert.equal(rutaPermitida(u(rol, a), m.path), true, `${rol} ${a} ${m.id}`)
  })
  it('un mecánico ve solo su área del taller', () => {
    const ids = ADMIN_MODULE_CATALOG.filter((m) => m.grupo !== 'general' && canUserAccessModule(u('imprenta', 'mecanica'), m)).map((m) => m.id)
    assert.ok(ids.includes('taller-mecanica'))
    for (const x of ['taller-lavadero', 'equipamiento', 'ventas', 'rrhh', 'compras']) assert.ok(!ids.includes(x), x)
  })
  it('gerencia ve todos los módulos, agrupados una sola vez y en el orden de la empresa', () => {
    const g = agruparModulos(ADMIN_MODULE_CATALOG)
    assert.deepEqual(g.map((x) => x.titulo), ['Comercial', 'Administración', 'Taller', 'Equipamiento', 'General'])
    assert.equal(g.flatMap((x) => x.subgrupos.flatMap((s) => s.items)).length, ADMIN_MODULE_CATALOG.length)
  })
})

it('la base acepta las mismas áreas que la app', () => {
  const sql = readFileSync('supabase/010_areas.sql', 'utf8')
  const lista = (re: RegExp) => [...re.exec(sql)![1].matchAll(/'([^']+)'/g)].map((m) => m[1])
  assert.deepEqual(lista(/check \(area in \(([^)]+)\)/), [...AREAS_ORDEN])
  assert.deepEqual(lista(/array\[([^\]]+)\]/), AREAS)
})
