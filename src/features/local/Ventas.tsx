import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { LocalDeVenta } from '../../components/VentaRapidaModal'
import { useAuth } from '../../hooks/useAuth'
import type { ClienteRecord, Venta } from '../../types/api'
import { rutaPermitida } from '../../utils/accesoAreas'
import { ventasConVentaId } from '../../utils/ventasRoutes'
import { coincide } from '../buscador/coincidencias'
import { avisar, MODO_DEMO, useColeccion, useSesion } from '../concesionaria/almacen'
import { formatoFecha, formatoMonto, linkWhatsApp, nuevoId } from '../concesionaria/logica'
import { ordenActiva } from '../concesionaria/taller'
import { aOpciones, Chip, Dialogo, Formulario, Kpis, Numero, Opciones, Paginador, Texto, useAccion, usePaginas, Vacio, WhatsApp } from '../concesionaria/ui'
import type { PlantillaVenta } from '../copiar/plantillasCopia'
import { anular, borrarLocal, cobrar, guardarPresupuesto, useLocal, vender } from './datos'
import {
  cuentaVenta, CUENTA_CORRIENTE, diaArgentina, ETIQUETA_VENTA, MEDIOS, puedeBorrarLocal, ventaVacia,
  type Articulo, type EstadoVenta, type MedioLocal, type VentaLocal
} from './logica'
import { BuscarArticulo, Cifra, MarcoLocal, useDemorado } from './piezas'

/** La ventana de venta de toda la app. */
const VentaRapidaModal = lazy(() => import('../../components/VentaRapidaModal'))
const VentaDevolucionModal = lazy(() => import('../../components/ventas/VentaDevolucionModal'))

async function leerVentaApp(id: number): Promise<Venta> {
  const r = await (await import('../../services/api')).default.getVenta(id)
  if (!r.data) throw new Error(r.error || 'No se pudo leer la venta.')
  return r.data
}
const TONO: Record<EstadoVenta, string> = { presupuesto: 'reservada', confirmada: 'entregada', anulada: 'cancelado' }
type Borrador = ReturnType<typeof ventaVacia> & Partial<Pick<VentaLocal, 'id' | 'numero' | 'version'>>
type Filtro = '' | 'web' | 'presupuesto' | 'saldo'
const debe = (v: VentaLocal) => v.estado === 'confirmada' && cuentaVenta(v).saldo > 0
const errorDe = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo completar.')
const pasa: Record<Filtro, (v: VentaLocal) => boolean> = {
  '': () => true, web: (v) => v.origen === 'web' && v.estado === 'presupuesto', presupuesto: (v) => v.origen === 'local' && v.estado === 'presupuesto', saldo: debe
}

export default function Ventas() {
  const { filas, cargando, error } = useLocal('ventas')
  const articulos = useLocal('articulos')
  const [params, setParams] = useSearchParams()
  const [texto, setTexto] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('')
  const [editando, setEditando] = useState<Borrador | null>(null)
  const [vendiendo, setVendiendo] = useState<'nueva' | VentaLocal | null>(null)
  const abrir = (id?: string) => setParams(id ? { id } : {})
  const abierta = filas.find((v) => v.id === params.get('id'))
  const lista = useMemo(
    () => filas.filter((v) => pasa[filtro](v) && (!texto.trim() || coincide(texto, [v.numero, v.cliente_nombre, v.cliente_dni, v.cliente_telefono, ...v.items.map((i) => i.descripcion)]))),
    [filas, filtro, texto]
  )
  const paginas = usePaginas(lista, undefined, `${texto}|${filtro}`)
  const dia = diaArgentina()
  const vendidas = filas.filter((v) => v.estado === 'confirmada')
  const suma = (desde: string) => vendidas.filter((v) => v.fecha?.startsWith(desde)).reduce((s, v) => s + cuentaVenta(v).total, 0)
  const kpi = (id: Filtro, label: string, nota: string) => ({ label, nota, valor: filas.filter(pasa[id]).length, activo: filtro === id, onClick: () => setFiltro(filtro === id ? '' : id) })

  return (
    <MarcoLocal
      error={error || articulos.error}
      acciones={<><a className="rm-btn" href="/web/accesorios" target="_blank" rel="noreferrer">Tienda web ↗</a><button type="button" className="rm-btn" onClick={() => setEditando(ventaVacia())}>Nuevo presupuesto</button><button type="button" className="rm-btn rm-btn--pri" onClick={() => setVendiendo('nueva')}>Nueva venta</button></>}
    >
      <Kpis datos={[
        { label: 'Vendido hoy', valor: formatoMonto(suma(dia)), nota: `${formatoMonto(suma(dia.slice(0, 7)))} en el mes` },
        kpi('web', 'Pedidos de la web', 'esperan respuesta'), kpi('presupuesto', 'Presupuestos', 'sin confirmar'), kpi('saldo', 'Con saldo', 'falta cobrar')
      ]} />
      <div className="rm-filtros"><input type="search" aria-label="Buscar venta" placeholder="Buscar cliente, número o artículo" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
      {cargando ? <Vacio>Cargando las ventas…</Vacio> : (
        <div className="rm-lista">
          {paginas.visibles.map((v) => {
            const c = cuentaVenta(v)
            return (
              <button key={v.id} type="button" className="rm-fila" onClick={() => abrir(v.id)}>
                <span><b>{v.cliente_nombre}</b><small>{v.numero} · {formatoFecha(v.fecha ?? v.creado_en)}{v.origen === 'web' && ' · Web'}</small></span>
                <span>{v.items[0]?.descripcion}{v.items.length > 1 && ` y ${v.items.length - 1} más`}{v.orden_numero && <small>Colocación {v.orden_numero}</small>}</span>
                <span className="rm-num">{formatoMonto(c.total)}{debe(v) && <small>Debe {formatoMonto(c.saldo)}</small>}</span>
                <Chip tono={TONO[v.estado]}>{ETIQUETA_VENTA[v.estado]}</Chip>
              </button>
            )
          })}
          {!lista.length && <Vacio>{filas.length ? 'No hay ventas con ese filtro.' : 'Todavía no hay ventas. Tocá «Nueva venta» para cargar la primera.'}</Vacio>}
          <Paginador paginas={paginas} nombre={['venta', 'ventas']} />
        </div>
      )}
      {abierta && !editando && <Detalle v={abierta} onCerrar={() => abrir()} onEditar={() => setEditando(abierta)} onVender={() => { setVendiendo(abierta); abrir() }} />}
      {editando && <Edicion inicial={editando} articulos={articulos.filas} onCerrar={() => setEditando(null)} onListo={abrir} />}
      {vendiendo && <Vender presupuesto={vendiendo === 'nueva' ? null : vendiendo} articulos={articulos.filas} onCerrar={() => setVendiendo(null)} />}
    </MarcoLocal>
  )
}

/** Un presupuesto listo para la ventana de venta. El descuento va repartido en los precios, para que el total no cambie por redondeo. */
function plantilla(v: VentaLocal): PlantillaVenta {
  const { subtotal, total } = cuentaVenta(v)
  const factor = subtotal > 0 ? total / subtotal : 1
  return {
    cliente: {
      id_cliente: v.cliente_id, nombre: v.cliente_nombre, dni_cuit: v.cliente_dni ?? '', telefono: v.cliente_telefono ?? '', email: v.cliente_email ?? '', empresa: '', direccion: ''
    },
    observaciones: [`Presupuesto ${v.numero}`, v.descuento ? `Incluye descuento de ${formatoMonto(v.descuento)}` : '', v.notas].filter(Boolean).join('. '),
    items: v.items.map((i) => ({ id_articulo_local: i.articulo_id ?? undefined, descripcion: i.descripcion, unidad_medida: 'u', cantidad: i.cantidad, precio_unitario: Math.round(i.precio * factor * 100) / 100, descuento: 0 }))
  }
}

/** La venta de siempre, con los artículos, el stock y la caja del local. */
function Vender({ presupuesto, articulos, onCerrar }: { presupuesto: VentaLocal | null; articulos: Articulo[]; onCerrar: () => void }) {
  const { usuario } = useAuth()
  const sesion = useSesion()
  // Los datos con los que se abrió no cambian mientras la ventana está abierta.
  const [prefill] = useState(() => presupuesto && plantilla(presupuesto))
  const catalogo = useMemo(
    () => articulos.filter((a) => a.activo).map((a, i): LocalDeVenta['articulos'][number] => ({
      id: i + 1, id_articulo_local: a.id, codigo: a.codigo, nombre: a.nombre, descripcion: a.marca, categoria: a.categoria, precio_lista_1: a.precio, precio_lista_2: a.precio,
      unidad_medida: 'u', activo: true, requiere_archivos: false, visible_clientes: false, controla_stock: a.tipo === 'producto', stock_disponible: a.tipo === 'producto' ? a.stock : null
    })),
    [articulos]
  )
  // La ventana puede seguir cobrando o facturando después de guardar: al cerrarla se vuelve a leer.
  const cerrar = () => { avisar(); onCerrar() }
  return (
    <Suspense fallback={null}>
      <VentaRapidaModal
        usuarioId={usuario?.id ?? 0} usuarioNombre={sesion.quien} prefillDesdeVenta={prefill} onClose={cerrar} onSuccess={cerrar}
        local={{ articulos: catalogo, demo: MODO_DEMO, vender: (x) => vender({ ...x, presupuesto_id: presupuesto?.id }, sesion) }}
      />
    </Suspense>
  )
}

function Edicion({ inicial, articulos, onCerrar, onListo }: { inicial: Borrador; articulos: Articulo[]; onCerrar: () => void; onListo: (id: string) => void }) {
  const sesion = useSesion()
  const { filas: ordenes } = useColeccion('ordenes')
  const [v, setV] = useState(inicial)
  const poner = (x: Partial<Borrador>) => setV((a) => ({ ...a, ...x }))
  const item = (id: string, x: Partial<VentaLocal['items'][number]>) => setV((a) => ({ ...a, items: a.items.map((i) => (i.id === id ? { ...i, ...x } : i)) }))
  const { total } = cuentaVenta({ ...v, pagos: [] })
  const agregar = (a: Articulo) => {
    const ya = v.items.find((i) => i.articulo_id === a.id)
    if (ya) item(ya.id, { cantidad: ya.cantidad + 1 })
    else poner({ items: [...v.items, { id: nuevoId(), articulo_id: a.id, descripcion: a.nombre, cantidad: 1, precio: a.precio ?? 0 }] })
  }
  const colocaciones = ordenes.filter((o) => o.area === 'equipamiento' && (ordenActiva(o.estado) || o.id === v.orden_id))
  return (
    <Dialogo titulo={v.id ? `Presupuesto ${v.numero}` : 'Nuevo presupuesto'} ancho onCerrar={onCerrar}>
      <Formulario texto="Guardar presupuesto" onCerrar={onCerrar} onGuardar={async () => onListo((await guardarPresupuesto(v, sesion)).id)}>
        <h3>Artículos</h3>
        <BuscarArticulo articulos={articulos} onElegir={agregar}>
          <button type="button" className="rm-btn" onClick={() => poner({ items: [...v.items, { id: nuevoId(), articulo_id: null, descripcion: '', cantidad: 1, precio: 0 }] })}>Otro</button>
        </BuscarArticulo>
        <div className="rm-ancho">
          {v.items.map((i) => (
            <div key={i.id} className="lo-item">
              <input aria-label="Descripción" placeholder="Descripción" value={i.descripcion} onChange={(e) => item(i.id, { descripcion: e.target.value })} />
              <Cifra label="Cantidad" valor={i.cantidad} onCambio={(cantidad) => item(i.id, { cantidad })} />
              <Cifra label="Precio" valor={i.precio} onCambio={(precio) => item(i.id, { precio })} />
              <span className="rm-num">{formatoMonto(i.cantidad * i.precio)}</span>
              <button type="button" className="rm-btn rm-btn--chico" aria-label={`Quitar ${i.descripcion}`} onClick={() => poner({ items: v.items.filter((x) => x.id !== i.id) })}>Quitar</button>
            </div>
          ))}
          {!v.items.length && <p className="rm-aviso">Buscá un artículo, o tocá «Otro» para cargar algo que no está en el stock.</p>}
        </div>
        <Numero label="Descuento en pesos" valor={v.descuento || null} onCambio={(x) => poner({ descuento: x ?? 0 })} />
        <p className="lo-total rm-ancho"><span>Total</span><span>{formatoMonto(total)}</span></p>

        <h3>Cliente</h3>
        <Cliente v={v} poner={poner} />
        <Texto label="DNI o CUIT" valor={v.cliente_dni} onCambio={(x) => poner({ cliente_dni: x || null })} />
        <Texto label="Teléfono" tipo="tel" valor={v.cliente_telefono} onCambio={(x) => poner({ cliente_telefono: x || null })} />
        <Texto label="Email" tipo="email" valor={v.cliente_email} onCambio={(x) => poner({ cliente_email: x || null })} />
        {colocaciones.length > 0 && (
          <Opciones<string> label="Para una colocación" valor={v.orden_id} vacio="Ninguna" opciones={colocaciones.map((o) => ({ id: o.id, label: `${o.numero} · ${o.marca} ${o.modelo}` }))}
            onCambio={(id) => poner({ orden_id: id || null, orden_numero: colocaciones.find((o) => o.id === id)?.numero ?? null })} />
        )}
        <Texto label="Notas" filas={2} valor={v.notas} onCambio={(x) => poner({ notas: x || null })} />

      </Formulario>
    </Dialogo>
  )
}

/** Nombre con sugerencias de los clientes de la empresa. */
function Cliente({ v, poner }: { v: Borrador; poner: (x: Partial<Borrador>) => void }) {
  const [opciones, setOpciones] = useState<ClienteRecord[]>([])
  const q = useDemorado(v.cliente_nombre.trim())
  useEffect(() => {
    let vale = true
    setOpciones([])
    if (MODO_DEMO || v.cliente_id || q.length < 2) return
    void import('../../services/api').then(({ default: api }) => api.buscarClientes(q, { limit: 6 })).then((r) => vale && setOpciones(r.data ?? []), () => undefined)
    return () => { vale = false }
  }, [q, v.cliente_id])
  const nombre = (c: ClienteRecord) => c.empresa?.trim() || [c.nombre, c.apellido].filter(Boolean).join(' ')
  return (
    <div className="lo-buscar rm-ancho">
      <Texto label="Nombre" ancho ayuda="Vacío: consumidor final" valor={v.cliente_nombre} onCambio={(x) => poner({ cliente_nombre: x, cliente_id: null })} />
      {opciones.length > 0 && (
        <ul>
          {opciones.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => poner({ cliente_id: c.id, cliente_nombre: nombre(c), cliente_dni: c.dni_cuit || null, cliente_telefono: c.telefono || null, cliente_email: c.email || null })}>
                <span><b>{nombre(c)}</b><small>{[c.dni_cuit, c.telefono].filter(Boolean).join(' · ')}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Detalle({ v, onCerrar, onEditar, onVender }: { v: VentaLocal; onCerrar: () => void; onEditar: () => void; onVender: () => void }) {
  const sesion = useSesion()
  const { correr, ocupado, error } = useAccion()
  const c = cuentaVenta(v)
  const [medio, setMedio] = useState<MedioLocal>('efectivo')
  const [monto, setMonto] = useState<number | null>(null)
  const { usuario } = useAuth()
  const [devolver, setDevolver] = useState<Venta | null>(null)
  const saludo = `Hola ${v.cliente_nombre.split(' ')[0]}, te escribimos de Rubia Motors por ${v.origen === 'web' && v.estado === 'presupuesto' ? 'tu pedido' : v.estado === 'presupuesto' ? 'tu presupuesto' : 'tu compra'} ${v.numero}: ${v.items.map((i) => `${i.cantidad} ${i.descripcion}`).join(', ')}. Total: ${formatoMonto(c.total)}.`
  const pedirAnular = () => {
    const motivo = window.prompt(`¿Por qué se anula ${v.numero}? Los artículos vuelven al stock.${c.cobrado ? ` Se devuelven ${formatoMonto(c.cobrado)} de la caja de hoy.` : ''}${v.factura_id ? ' La factura sigue vigente: hay que hacer la nota de crédito aparte.' : ''}`)?.trim()
    if (motivo) correr(() => anular(v, motivo, sesion))
  }
  const facturar = async () => {
    const [{ emitirFacturaDesdeVenta }, { descargarPdfFacturaAfip }, { leerDisenoPdfFactura }] = await Promise.all([
      import('../../utils/emitirFacturaDesdeVenta'), import('../../services/afipApi'), import('../../utils/disenoPdfFactura')
    ])
    const r = await emitirFacturaDesdeVenta(await leerVentaApp(v.venta_id!))
    avisar()
    if (!r.ok || !r.facturaId) throw new Error(r.mensaje || 'No se pudo emitir la factura.')
    await descargarPdfFacturaAfip(r.facturaId, leerDisenoPdfFactura()).catch((e: unknown) => { throw new Error(`La factura se emitió, pero no se pudo descargar: ${errorDe(e)}`) })
  }
  if (devolver) return (
    <Suspense fallback={null}>
      <VentaDevolucionModal venta={devolver} actorId={usuario?.id ?? 0} actorNombre={sesion.quien} esAdmin={sesion.rol === 'administracion'} onClose={() => setDevolver(null)} onDone={(mensaje) => { avisar(); alert(mensaje) }} />
    </Suspense>
  )
  return (
    <Dialogo titulo={`${v.numero} · ${v.cliente_nombre}`} ancho onCerrar={onCerrar}>
      <div className="rm-cuerpo">
        {error && <p className="rm-error" role="alert">{error}</p>}
        <div className="rm-detalle">
          <div>
            <p><Chip tono={TONO[v.estado]}>{ETIQUETA_VENTA[v.estado]}</Chip>{v.origen === 'web' && <> <Chip tono="nueva">Pedido web</Chip></>}</p>
            <dl className="rm-datos">
              <dt>Fecha</dt><dd>{formatoFecha(v.fecha ?? v.creado_en)}</dd>
              {v.cliente_dni && <><dt>DNI o CUIT</dt><dd>{v.cliente_dni}</dd></>}
              {v.cliente_telefono && <><dt>Teléfono</dt><dd>{v.cliente_telefono}</dd></>}
              {v.cliente_email && <><dt>Email</dt><dd>{v.cliente_email}</dd></>}
              {v.condicion && <><dt>Condición</dt><dd>{v.condicion}</dd></>}
              {v.vendedor && <><dt>Vendedor</dt><dd>{v.vendedor}</dd></>}
              {v.orden_id && <><dt>Colocación</dt><dd><Link to={`/equipamiento/colocaciones?id=${encodeURIComponent(v.orden_id)}`}>{v.orden_numero}</Link></dd></>}
              {v.factura_id && <><dt>Factura</dt><dd>{rutaPermitida(sesion, `/erp/facturas/${v.factura_id}`) ? <Link to={`/erp/facturas/${v.factura_id}`}>Ver factura</Link> : 'Emitida'}</dd></>}
            </dl>
            {v.notas && <div className="rm-bloque"><h3>Notas</h3><p>{v.notas}</p></div>}
          </div>
          <div>
            <ul className="lo-movs">
              {v.items.map((i) => <li key={i.id}><span>{i.descripcion}<small>{i.cantidad} × {formatoMonto(i.precio)}</small></span><span>{formatoMonto(i.cantidad * i.precio)}</span></li>)}
            </ul>
            <dl className="rm-datos">
              {v.descuento > 0 && <><dt>Descuento</dt><dd>−{formatoMonto(v.descuento)}</dd></>}
              <dt className="rm-total">Total</dt><dd className="rm-total">{formatoMonto(c.total)}</dd>
              {v.pagos.map((p) => [<dt key={p.id}>{formatoFecha(p.fecha)} · {MEDIOS[p.medio]}{p.monto < 0 && ' · devolución'}</dt>, <dd key={`${p.id}v`}>{p.monto < 0 ? '+' : '−'}{formatoMonto(Math.abs(p.monto))}</dd>])}
              {v.estado === 'confirmada' && c.saldo > 0 && <><dt className="rm-total">Saldo</dt><dd className="rm-total">{formatoMonto(c.saldo)}</dd></>}
            </dl>
            {debe(v) && v.condicion === CUENTA_CORRIENTE && <p className="rm-aviso">Se cobra desde la cuenta corriente del cliente.</p>}
            {debe(v) && v.condicion !== CUENTA_CORRIENTE && (
              <div className="rm-linea">
                <select aria-label="Medio de pago" value={medio} onChange={(e) => setMedio(e.target.value as MedioLocal)}>{aOpciones(MEDIOS).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
                <Cifra label="Monto a cobrar" valor={monto ?? c.saldo} onCambio={setMonto} />
                <span />
                <button type="button" className="rm-btn rm-btn--pri" disabled={ocupado} onClick={() => correr(async () => { await cobrar(v, { medio, monto: monto ?? c.saldo }, sesion); setMonto(null) })}>Cobrar</button>
              </div>
            )}
            <div className="rm-botonera">
              {v.estado === 'presupuesto' && <><button type="button" className="rm-btn rm-btn--pri" onClick={onVender}>Vender</button><button type="button" className="rm-btn" onClick={onEditar}>Editar</button></>}
              {v.estado === 'confirmada' && !v.factura_id && !MODO_DEMO && <button type="button" className="rm-btn" disabled={ocupado} onClick={() => window.confirm(`¿Emitir la factura de ${v.numero} por ${formatoMonto(c.total)} en AFIP?`) && correr(facturar)}>Factura AFIP</button>}
              {v.venta_id && !MODO_DEMO && rutaPermitida(sesion, '/ventas') && <Link className="rm-btn" to={ventasConVentaId(v.venta_id)}>Abrir en Ventas</Link>}
              <button type="button" className="rm-btn" disabled={ocupado} onClick={() => correr(async () => (await import('./pdfVenta')).descargarVenta(v))}>Descargar PDF</button>
              <WhatsApp href={linkWhatsApp(v.cliente_telefono, saludo)}>WhatsApp</WhatsApp>
            </div>
            <div className="rm-botonera">
              {v.estado === 'confirmada' && !MODO_DEMO && <button type="button" className="rm-btn rm-btn--chico" disabled={ocupado} onClick={() => correr(async () => setDevolver(await leerVentaApp(v.venta_id!)))}>Devolución o nota de crédito</button>}
              {v.estado === 'confirmada' && <button type="button" className="rm-btn rm-btn--chico rm-btn--peligro" disabled={ocupado} onClick={pedirAnular}>Anular venta</button>}
              {v.estado === 'presupuesto' && puedeBorrarLocal(sesion) && <button type="button" className="rm-btn rm-btn--chico rm-btn--peligro" disabled={ocupado} onClick={() => window.confirm(`¿Borrar ${v.numero}? No se puede deshacer.`) && correr(async () => { await borrarLocal('ventas', v.id, sesion); onCerrar() })}>Borrar</button>}
            </div>
          </div>
        </div>
      </div>
    </Dialogo>
  )
}
