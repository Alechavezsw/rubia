import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ejecutarAccion } from './acciones.ts'
import { recalcularPreciosCompraTotem } from './compraPortal.ts'

/**
 * Base falsa: `tablas` responde a from(tabla) según los filtros .eq/.in;
 * `rpcs` registra cada llamada y devuelve lo que diga `respuestasRpc`.
 */
type Fila = Record<string, unknown>
function baseFalsa(tablas: Record<string, Fila[]>, respuestasRpc: Record<string, unknown> = {}) {
  const rpcs: Array<{ fn: string; args: Record<string, unknown> }> = []
  const db = {
    from(tabla: string) {
      const filtros: Array<(f: Fila) => boolean> = []
      const q = {
        select: () => q,
        eq(col: string, val: unknown) {
          filtros.push((f) => f[col] === val)
          return q
        },
        in(col: string, vals: unknown[]) {
          filtros.push((f) => vals.includes(f[col]))
          return q
        },
        filas: () => (tablas[tabla] || []).filter((f) => filtros.every((fn) => fn(f))),
        maybeSingle: async () => ({ data: q.filas()[0] ?? null, error: null }),
        single: async () => ({ data: q.filas()[0] ?? null, error: null }),
        then: (ok: (r: { data: Fila[]; error: null }) => void) => ok({ data: q.filas(), error: null })
      }
      return q
    },
    async rpc(fn: string, args: Record<string, unknown>) {
      rpcs.push({ fn, args })
      return { data: respuestasRpc[fn] ?? [], error: null }
    }
  }
  return { db: db as unknown as SupabaseClient, rpcs }
}

const CLIENTE = 10
const OTRO = 20

test('una acción que no está en la lista se rechaza', async () => {
  const { db } = baseFalsa({})
  const r = await ejecutarAccion({ db, idCliente: CLIENTE }, 'clientes.todos', {})
  assert.equal(r.success, false)
  assert.equal(r.status, 400)
})

test('el id del cliente sale del token, no de lo que mande el navegador', async () => {
  const { db, rpcs } = baseFalsa({})
  await ejecutarAccion({ db, idCliente: CLIENTE }, 'pedidos.listar', { id_cliente: OTRO, idCliente: OTRO })
  assert.equal(rpcs[0].fn, 'obtener_pedidos_cliente')
  assert.equal(rpcs[0].args.p_id_cliente, CLIENTE)
})

test('no se puede ver el detalle de un pedido de otro cliente', async () => {
  const { db, rpcs } = baseFalsa({ pedidos_clientes: [{ id: 5, id_cliente: OTRO }] })
  const r = await ejecutarAccion({ db, idCliente: CLIENTE }, 'pedido.detalle', { idPedido: 5 })
  assert.equal(r.success, false)
  assert.equal(r.status, 404)
  assert.equal(rpcs.length, 0, 'ni siquiera consulta el detalle')
})

test('el detalle de un pedido propio sí se ve', async () => {
  const { db } = baseFalsa(
    { pedidos_clientes: [{ id: 5, id_cliente: CLIENTE }] },
    { obtener_detalle_pedido_cliente: [{ pedido: { id: 5 }, items: [], archivos: [] }] }
  )
  const r = await ejecutarAccion({ db, idCliente: CLIENTE }, 'pedido.detalle', { idPedido: 5 })
  assert.equal(r.success, true)
  assert.deepEqual(r.data, { pedido: { id: 5 }, items: [], archivos: [] })
})

test('no se puede ver ni enviar un presupuesto de otro cliente', async () => {
  const { db, rpcs } = baseFalsa({ presupuestos_clientes: [{ id: 7, id_cliente: OTRO, estado: 'borrador' }] })
  const ver = await ejecutarAccion({ db, idCliente: CLIENTE }, 'presupuesto.detalle', { idPresupuesto: 7 })
  const enviar = await ejecutarAccion({ db, idCliente: CLIENTE }, 'presupuesto.enviar', { idPresupuesto: 7 })
  assert.equal(ver.status, 404)
  assert.equal(enviar.status, 404)
  assert.equal(rpcs.length, 0)
})

test('un presupuesto aceptado ya no se puede modificar', async () => {
  const { db, rpcs } = baseFalsa({ presupuestos_clientes: [{ id: 7, id_cliente: CLIENTE, estado: 'aceptado' }] })
  const r = await ejecutarAccion({ db, idCliente: CLIENTE }, 'presupuesto.actualizar', { idPresupuesto: 7, estado: 'enviado' })
  assert.equal(r.status, 409)
  assert.equal(rpcs.length, 0)
})

test('el presupuesto usa el precio del catálogo, no el que manda el navegador', async () => {
  const { db, rpcs } = baseFalsa(
    { articulos_empresa: [{ id: 1, precio_base: 1500, activo: true }], presupuestos_clientes: [{ id: 99, id_cliente: CLIENTE }] },
    { crear_presupuesto_cliente: [{ id: 99 }] }
  )
  await ejecutarAccion({ db, idCliente: CLIENTE }, 'presupuesto.crear', {
    items: [{ id_articulo: 1, cantidad: 2, precio_unitario: 1, precio_total: 2 }],
    estado: 'aceptado'
  })
  const args = rpcs[0].args
  assert.equal(args.p_id_cliente, CLIENTE)
  assert.equal(args.p_estado, 'borrador', 'el portal solo crea borradores o enviados')
  assert.deepEqual((args.p_items as Fila[])[0], {
    id_articulo: 1,
    cantidad: 2,
    precio_unitario: 1500,
    precio_total: 3000,
    descripcion_personalizada: null
  })
})

test('el mensaje siempre queda como del cliente', async () => {
  const { db, rpcs } = baseFalsa(
    { pedidos_clientes: [{ id: 5, id_cliente: CLIENTE }] },
    { crear_mensaje_pedido_cliente: [{ id: 1 }] }
  )
  await ejecutarAccion({ db, idCliente: CLIENTE }, 'mensajes.crear', {
    idPedido: 5,
    mensaje: 'hola',
    es_del_cliente: false,
    id_usuario: 3
  })
  assert.equal(rpcs[0].args.p_es_del_cliente, true)
  assert.equal(rpcs[0].args.p_id_usuario, null)
  assert.equal(rpcs[0].args.p_id_cliente, CLIENTE)
})

test('las compras no se crean por la acción de pedidos (van por Mercado Pago)', async () => {
  const { db, rpcs } = baseFalsa({})
  const r = await ejecutarAccion({ db, idCliente: CLIENTE }, 'pedido.crearDesdeCarrito', { tipo_intencion: 'compra' })
  assert.equal(r.success, false)
  assert.equal(rpcs.length, 0)
})

test('tótem: el monto se recalcula con los precios del catálogo', async () => {
  const { db } = baseFalsa({
    articulos_empresa: [
      { id: 1, precio_base: 1000, activo: true, modo_venta: 'compra', nombre: 'A' },
      { id: 2, precio_base: 250, activo: true, modo_venta: 'ambos', nombre: 'B' }
    ]
  })
  const r = await recalcularPreciosCompraTotem(db, {
    id_cliente: 3,
    amount: 1,
    items: [
      { id_articulo: 1, cantidad: 2, precio_unitario: 0.5, precio_total: 1 },
      { id_articulo: 2, cantidad: 4, precio_unitario: 0, precio_total: 0 }
    ]
  })
  assert.ok(r.ok)
  if (r.ok) {
    assert.equal(r.payload.amount, 3000)
    assert.equal((r.payload.items as Fila[])[0].precio_unitario, 1000)
  }
})

test('tótem: un producto solo de cotización no se puede pagar', async () => {
  const { db } = baseFalsa({
    articulos_empresa: [{ id: 1, precio_base: 1000, activo: true, modo_venta: 'cotizacion', nombre: 'Cartel' }]
  })
  const r = await recalcularPreciosCompraTotem(db, { items: [{ id_articulo: 1, cantidad: 1 }] })
  assert.equal(r.ok, false)
})
