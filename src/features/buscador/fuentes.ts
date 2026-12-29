import { esVentaLocal } from '../../constants/ventasOrigen'
import apiService from '../../services/api'
import { resolvePrecioLista, normalizarConfigAjustesPrecios, DEFAULT_AJUSTES_PRECIOS_VENTAS } from '../../constants/ventasListasPrecio'
import { rutaPermitida } from '../../utils/accesoAreas'
import { clientesPerfil } from '../../utils/clientesRoutes'
import { etiquetaUnidadCorta } from '../../utils/unidadPrecio'
import { idVendedorParaConsulta } from '../../utils/ventasCajaScope'
import { ventasConVentaId } from '../../utils/ventasRoutes'
import { leer, MODO_DEMO, type Sesion } from '../concesionaria/almacen'
import { ETIQUETA_OPERACION, ETIQUETA_VEHICULO, formatoMonto, nombreVehiculo } from '../concesionaria/logica'
import { puedeLeer } from '../concesionaria/permisos'
import { ETIQUETA_ORDEN } from '../concesionaria/taller'
import type { Coleccion } from '../concesionaria/tipos'
import { leerLocal } from '../local/datos'
import { cuentaVenta, ETIQUETA_VENTA, puedeLocal } from '../local/logica'
import { coincide } from './coincidencias'

/** `ruta` falta cuando el dato se lee ahí mismo (los precios de lista). */
export type Resultado = { id: string; titulo: string; detalle?: string; valor?: string; ruta?: string }
export type Fuente = { id: string; titulo: string; buscar: (q: string) => Promise<Resultado[]> }
export type QuienBusca = Sesion & { idUsuario?: number; esAdmin: boolean; esPresupuestos: boolean; verCompras: boolean }

const unir = (...partes: Array<string | number | null | undefined>) => partes.filter((p) => p != null && p !== '').join(' · ')

async function datos<T>(pedido: Promise<{ success: boolean; data?: T; error?: string }>): Promise<T> {
  const r = await pedido
  if (!r.success || !r.data) throw new Error(r.error || 'No se pudo buscar')
  return r.data
}

/** Listas que se bajan enteras: se reusan un minuto mientras se escribe. Si falla, el próximo intento vuelve a pedir. */
function recordar<T>(pedir: () => Promise<T>): () => Promise<T> {
  let hasta = 0
  let promesa: Promise<T> | null = null
  return () => {
    if (!promesa || Date.now() > hasta) {
      hasta = Date.now() + 60_000
      promesa = pedir().catch((e) => {
        promesa = null
        throw e
      })
    }
    return promesa
  }
}

/** Todo lo que se puede buscar, según lo que este usuario puede ver. */
export function fuentesPara(q: QuienBusca): Fuente[] {
  const ve = (col: Coleccion, ruta: string) => puedeLeer(col, q) && rutaPermitida(q, ruta)
  const fuentes: Fuente[] = []
  const sumar = (puede: boolean, fuente: () => Fuente) => {
    if (puede) fuentes.push(fuente())
  }
  const vendedor = idVendedorParaConsulta(q.esAdmin, q.esPresupuestos, q.idUsuario)

  sumar(ve('vehiculos', '/vehiculos'), () => {
    const traer = recordar(() => leer('vehiculos', q))
    return {
      id: 'autos', titulo: 'Autos',
      buscar: async (t) => (await traer())
        .filter((v) => coincide(t, [v.marca, v.modelo, v.anio, v.dominio, v.tipo, v.color, v.motor_nro, v.chasis_nro]))
        // Primero lo que se puede vender.
        .sort((a, b) => Number(b.estado === 'disponible') - Number(a.estado === 'disponible'))
        .map((v) => ({
          id: v.id, titulo: nombreVehiculo(v),
          detalle: unir(v.dominio, v.condicion === '0km' ? '0 km' : v.km != null ? `${v.km.toLocaleString('es-AR')} km` : null, v.color, ETIQUETA_VEHICULO[v.estado]),
          valor: v.precio == null ? 'Consultar' : formatoMonto(v.precio, v.moneda), ruta: `/vehiculos?id=${encodeURIComponent(v.id)}`
        }))
    }
  })

  sumar(!MODO_DEMO, () => {
    const traer = recordar(async () => {
      const [articulos, config] = await Promise.all([datos(apiService.getArticulosEmpresa(undefined, false)), apiService.getConfiguracionPreciosVentas()])
      return {
        articulos: articulos.filter((a) => a.activo && !a.codigo?.startsWith('ART-')),
        ajustes: config.success && config.data ? normalizarConfigAjustesPrecios(config.data) : DEFAULT_AJUSTES_PRECIOS_VENTAS
      }
    })
    const pesos = (n: number | null) => (n ? formatoMonto(n) : 'sin precio')
    return {
      id: 'precios', titulo: 'Precios',
      buscar: async (t) => {
        const { articulos, ajustes } = await traer()
        return articulos
          .filter((a) => coincide(t, [a.codigo, a.nombre, a.descripcion, a.categoria]))
          .map((a) => ({
            id: String(a.id), titulo: a.nombre,
            detalle: unir(a.codigo, a.categoria, etiquetaUnidadCorta(a.unidad_medida), `Cuenta corriente ${pesos(resolvePrecioLista(a, 'lista_2', ajustes))}`),
            valor: pesos(resolvePrecioLista(a, 'lista_1', ajustes))
          }))
      }
    }
  })

  sumar(!MODO_DEMO, () => ({
    id: 'fichas', titulo: 'Fichas (OP)',
    buscar: async (t) => (await datos(apiService.searchOrdenesBiblioteca(t, { limit: 20 })))
      .filter((o) => o.numero_op && !o.eliminada)
      .map((o) => ({ id: String(o.id), titulo: `OP ${o.numero_op} · ${o.cliente}`, detalle: unir(o.estado, o.descripcion), ruta: `/op/${encodeURIComponent(o.numero_op)}` }))
  }))

  sumar(!MODO_DEMO && rutaPermitida(q, '/clientes'), () => ({
    id: 'clientes', titulo: 'Clientes',
    buscar: async (t) => (await datos(apiService.buscarClientes(t, { limit: 20 })))
      .map((c) => ({ id: String(c.id), titulo: unir([c.nombre, c.apellido].filter(Boolean).join(' '), c.empresa), detalle: unir(c.dni_cuit, c.telefono, c.email), ruta: clientesPerfil(c.id) }))
  }))

  sumar(ve('operaciones', '/operaciones'), () => {
    const traer = recordar(() => leer('operaciones', q))
    return {
      id: 'operaciones', titulo: 'Operaciones de autos',
      buscar: async (t) => (await traer())
        .filter((o) => coincide(t, [o.numero, o.cliente_nombre, o.cliente_dni, o.cliente_telefono, o.cliente_email, o.vehiculo_desc, o.vendedor]))
        .map((o) => ({ id: o.id, titulo: `${o.numero} · ${o.cliente_nombre}`, detalle: unir(o.vehiculo_desc, ETIQUETA_OPERACION[o.estado]), valor: formatoMonto(o.precio, o.moneda), ruta: `/operaciones?id=${encodeURIComponent(o.id)}` }))
    }
  })

  sumar(puedeLeer('ordenes', q), () => {
    const traer = recordar(() => leer('ordenes', q))
    return {
      id: 'taller', titulo: 'Órdenes de taller',
      buscar: async (t) => (await traer())
        .filter((o) => coincide(t, [o.numero, o.marca, o.modelo, o.anio, o.dominio, o.cliente_nombre, o.cliente_telefono, o.motivo, o.mecanico]))
        .map((o) => ({
          id: o.id, titulo: `${o.numero} · ${nombreVehiculo(o)}`, detalle: unir(o.dominio, o.cliente_nombre, o.motivo, ETIQUETA_ORDEN[o.estado]),
          ruta: `${o.area === 'equipamiento' ? '/equipamiento/colocaciones' : '/taller'}?id=${encodeURIComponent(o.id)}`
        }))
    }
  })

  sumar(puedeLocal(q), () => {
    const traer = recordar(() => leerLocal('articulos', q))
    return {
      id: 'equipamiento', titulo: 'Artículos de equipamiento',
      buscar: async (t) => (await traer())
        .filter((a) => a.activo && coincide(t, [a.codigo, a.nombre, a.marca, a.categoria]))
        .map((a) => ({ id: a.id, titulo: a.nombre, detalle: unir(a.codigo, a.marca, a.tipo === 'servicio' ? 'Servicio' : `${a.stock} en stock`), valor: a.precio == null ? 'Sin precio' : formatoMonto(a.precio), ruta: `/equipamiento/stock?id=${encodeURIComponent(a.id)}` }))
    }
  })

  sumar(puedeLocal(q), () => {
    const traer = recordar(() => leerLocal('ventas', q))
    return {
      id: 'ventas-local', titulo: 'Ventas de equipamiento',
      buscar: async (t) => (await traer())
        .filter((v) => coincide(t, [v.numero, v.cliente_nombre, v.cliente_dni, v.cliente_telefono, ...v.items.map((i) => i.descripcion)]))
        .map((v) => ({ id: v.id, titulo: `${v.numero} · ${v.cliente_nombre}`, detalle: unir(ETIQUETA_VENTA[v.estado], v.items[0]?.descripcion), valor: formatoMonto(cuentaVenta(v).total), ruta: `/equipamiento/ventas?id=${encodeURIComponent(v.id)}` }))
    }
  })

  sumar(!MODO_DEMO && rutaPermitida(q, '/ventas'), () => ({
    id: 'ventas', titulo: 'Ventas',
    buscar: async (t) => (await datos(apiService.buscarVentas(t, { idVendedor: vendedor, limit: 20 })))
      // Las del local ya salen en «Ventas de equipamiento».
      .filter((v) => !(esVentaLocal(v) && puedeLocal(q)))
      .map((v) => ({ id: String(v.id), titulo: `${v.numero_venta} · ${v.cliente_nombre}`, detalle: unir(v.estado_pago, v.numero_op ? `OP ${v.numero_op}` : null), valor: formatoMonto(v.valor_total), ruta: ventasConVentaId(v.id) }))
  }))

  sumar(!MODO_DEMO && rutaPermitida(q, '/ventas'), () => {
    const traer = recordar(() => datos(apiService.getPresupuestosVentasAdmin()))
    return {
      id: 'presupuestos', titulo: 'Presupuestos',
      buscar: async (t) => (await traer())
        .filter((p) => coincide(t, [p.numero_presupuesto, p.cliente_nombre, p.cliente_empresa, p.cliente_dni_cuit, p.cliente_telefono, p.cliente_email]))
        .map((p) => ({ id: String(p.id), titulo: unir(p.numero_presupuesto, p.cliente_nombre), detalle: unir(p.estado, p.nombre_vendedor), valor: formatoMonto(p.precio_total), ruta: '/ventas?tab=presupuestos' }))
    }
  })

  sumar(ve('consultas', '/consultas'), () => {
    const traer = recordar(() => leer('consultas', q))
    return {
      id: 'consultas', titulo: 'Consultas',
      buscar: async (t) => (await traer())
        .filter((c) => coincide(t, [c.nombre, c.telefono, c.email, c.vehiculo_desc, c.mensaje]))
        .map((c) => ({ id: c.id, titulo: c.nombre, detalle: unir(c.telefono, c.vehiculo_desc, c.mensaje), ruta: `/consultas?id=${encodeURIComponent(c.id)}` }))
    }
  })

  sumar(ve('tasaciones', '/tasaciones'), () => {
    const traer = recordar(() => leer('tasaciones', q))
    return {
      id: 'tasaciones', titulo: 'Tasaciones',
      buscar: async (t) => (await traer())
        .filter((x) => coincide(t, [x.nombre, x.telefono, x.email, x.marca, x.modelo, x.anio, x.dominio]))
        .map((x) => ({ id: x.id, titulo: nombreVehiculo(x), detalle: unir(x.nombre, x.telefono, x.dominio), ruta: `/tasaciones?id=${encodeURIComponent(x.id)}` }))
    }
  })

  sumar(ve('tramites', '/gestoria'), () => {
    const traer = recordar(() => leer('tramites', q))
    return {
      id: 'gestoria', titulo: 'Gestoría',
      buscar: async (t) => (await traer())
        .filter((x) => coincide(t, [x.vehiculo_desc, x.dominio, x.titular, x.tipo]))
        .map((x) => ({ id: x.id, titulo: x.vehiculo_desc, detalle: unir(x.tipo, x.dominio, x.titular), ruta: `/gestoria?id=${encodeURIComponent(x.id)}` }))
    }
  })

  sumar(!MODO_DEMO && q.verCompras && rutaPermitida(q, '/compras/proveedores'), () => {
    const traer = recordar(() => datos(apiService.getProveedores(true)))
    return {
      id: 'proveedores', titulo: 'Proveedores',
      buscar: async (t) => (await traer())
        .filter((p) => coincide(t, [p.nombre, p.razon_social, p.cuit, p.contacto_nombre, p.telefono, p.email]))
        .map((p) => ({ id: String(p.id), titulo: p.nombre, detalle: unir(p.cuit, p.telefono, p.email), ruta: '/compras/proveedores' }))
    }
  })

  return fuentes
}
