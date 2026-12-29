import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MODO_DEMO, useSesion } from '../concesionaria/almacen'
import { formatoFecha, formatoMonto, nuevoId } from '../concesionaria/logica'
import { Chip, Dialogo, Formulario, Kpis, Paginador, Texto, useAccion, usePaginas, Vacio } from '../concesionaria/ui'
import { borrarLocal, guardarCompra, pasarPedido, useLocal } from './datos'
import { cantidadAPedir, compraVacia, diaArgentina, ETIQUETA_COMPRA, faltaStock, proximosCompra, puedeBorrarLocal, totalCompra, type Articulo, type CompraLocal, type EstadoCompra } from './logica'
import { BuscarArticulo, Cifra, MarcoLocal } from './piezas'

const TONO: Record<EstadoCompra, string> = { borrador: 'reservada', pedido: 'nueva', recibido: 'listo', cancelado: 'cancelado' }
const ACCION: Partial<Record<EstadoCompra, string>> = { pedido: 'Marcar como pedido', recibido: 'Llegó: sumar al stock', cancelado: 'Cancelar pedido' }
type Borrador = ReturnType<typeof compraVacia> & Partial<Pick<CompraLocal, 'id' | 'numero' | 'version'>>
type Proveedor = { id: number; nombre: string }
const renglon = (a: Articulo) => ({ id: nuevoId(), articulo_id: a.id, descripcion: a.nombre, cantidad: cantidadAPedir(a), costo: a.costo ?? 0 })

export default function Compras() {
  const { filas, cargando, error } = useLocal('compras')
  const articulos = useLocal('articulos')
  const [params, setParams] = useSearchParams()
  const [editando, setEditando] = useState<Borrador | null>(null)
  const [estado, setEstado] = useState<EstadoCompra | ''>('')
  const lista = filas.filter((c) => !estado || c.estado === estado)
  const paginas = usePaginas(lista, undefined, estado)
  const abierta = filas.find((c) => c.id === params.get('id'))
  const abrir = (id?: string) => setParams(id ? { id } : {})
  const faltan = articulos.filas.filter(faltaStock)
  const conFaltantes = () => setEditando({ ...compraVacia(), items: faltan.map(renglon) })
  // Desde Stock, «Pedir lo que falta».
  useEffect(() => {
    if (!params.has('faltantes') || articulos.cargando) return
    conFaltantes()
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, articulos.cargando])
  const mes = diaArgentina().slice(0, 7)
  const kpi = (e: EstadoCompra, label: string, nota: string) => ({ label, nota, valor: filas.filter((c) => c.estado === e).length, activo: estado === e, onClick: () => setEstado(estado === e ? '' : e) })
  return (
    <MarcoLocal error={error || articulos.error} acciones={
      <>
        {faltan.length > 0 && <button type="button" className="rm-btn" onClick={conFaltantes}>Pedir lo que falta ({faltan.length})</button>}
        <button type="button" className="rm-btn rm-btn--pri" onClick={() => setEditando(compraVacia())}>Nuevo pedido</button>
      </>
    }>
      <Kpis datos={[
        kpi('borrador', 'Borradores', 'sin enviar'), kpi('pedido', 'En camino', 'esperan llegar'),
        { label: 'Comprado este mes', valor: formatoMonto(filas.filter((c) => c.fecha_recibido?.startsWith(mes)).reduce((s, c) => s + totalCompra(c), 0)), nota: 'pedidos recibidos' }
      ]} />
      {cargando ? <Vacio>Cargando los pedidos…</Vacio> : (
        <div className="rm-lista">
          {paginas.visibles.map((c) => (
            <button key={c.id} type="button" className="rm-fila" onClick={() => abrir(c.id)}>
              <span><b>{c.proveedor_nombre}</b><small>{c.numero} · {formatoFecha(c.fecha_recibido ?? c.fecha_pedido ?? c.creado_en)}</small></span>
              <span>{c.items[0]?.descripcion}{c.items.length > 1 && ` y ${c.items.length - 1} más`}</span>
              <span className="rm-num">{formatoMonto(totalCompra(c))}</span>
              <Chip tono={TONO[c.estado]}>{ETIQUETA_COMPRA[c.estado]}</Chip>
            </button>
          ))}
          {!lista.length && <Vacio>{filas.length ? 'No hay pedidos en ese estado.' : 'Todavía no hay pedidos. Tocá «Nuevo pedido» para reponer stock.'}</Vacio>}
          <Paginador paginas={paginas} nombre={['pedido', 'pedidos']} />
        </div>
      )}
      {abierta && !editando && <Detalle c={abierta} onCerrar={() => abrir()} onEditar={() => setEditando(abierta)} />}
      {editando && <Edicion inicial={editando} articulos={articulos.filas} onCerrar={() => setEditando(null)} onListo={abrir} />}
    </MarcoLocal>
  )
}

function Edicion({ inicial, articulos, onCerrar, onListo }: { inicial: Borrador; articulos: Articulo[]; onCerrar: () => void; onListo: (id: string) => void }) {
  const sesion = useSesion()
  const [c, setC] = useState(inicial)
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  useEffect(() => {
    if (!MODO_DEMO) void import('../../services/api').then(({ default: api }) => api.getProveedores(true)).then((r) => setProveedores(r.data ?? []), () => undefined)
  }, [])
  const poner = (x: Partial<Borrador>) => setC((a) => ({ ...a, ...x }))
  const item = (id: string, x: Partial<CompraLocal['items'][number]>) => poner({ items: c.items.map((i) => (i.id === id ? { ...i, ...x } : i)) })
  const agregar = (a: Articulo) => {
    const ya = c.items.find((i) => i.articulo_id === a.id)
    if (ya) item(ya.id, { cantidad: ya.cantidad + 1 })
    else poner({ items: [...c.items, renglon(a)] })
  }
  return (
    <Dialogo titulo={c.id ? `Pedido ${c.numero}` : 'Nuevo pedido'} ancho onCerrar={onCerrar}>
      <Formulario onGuardar={async () => onListo((await guardarCompra(c, sesion)).id)} onCerrar={onCerrar}>
        <Texto label="Proveedor" requerido ancho valor={c.proveedor_nombre} lista={proveedores.map((p) => p.nombre)} onCambio={(x) => poner({ proveedor_nombre: x, proveedor_id: proveedores.find((p) => p.nombre === x)?.id ?? null })} />
        <h3>Artículos</h3>
        <BuscarArticulo articulos={articulos} soloProductos onElegir={agregar} />
        <div className="rm-ancho">
          {c.items.map((i) => (
            <div key={i.id} className="lo-item">
              <span>{i.descripcion}</span>
              <Cifra label="Cantidad" valor={i.cantidad} onCambio={(cantidad) => item(i.id, { cantidad })} />
              <Cifra label="Costo" valor={i.costo} onCambio={(costo) => item(i.id, { costo })} />
              <span className="rm-num">{formatoMonto(i.cantidad * i.costo)}</span>
              <button type="button" className="rm-btn rm-btn--chico" aria-label={`Quitar ${i.descripcion}`} onClick={() => poner({ items: c.items.filter((x) => x.id !== i.id) })}>Quitar</button>
            </div>
          ))}
        </div>
        <p className="lo-total rm-ancho"><span>Total</span><span>{formatoMonto(totalCompra(c))}</span></p>
        <Texto label="Notas" filas={2} valor={c.notas} onCambio={(x) => poner({ notas: x || null })} />
      </Formulario>
    </Dialogo>
  )
}

function Detalle({ c, onCerrar, onEditar }: { c: CompraLocal; onCerrar: () => void; onEditar: () => void }) {
  const sesion = useSesion()
  const { correr, ocupado, error } = useAccion()
  const [copiado, setCopiado] = useState(false)
  const abierta = proximosCompra(c.estado).length > 0
  const texto = `Pedido ${c.numero} de Rubia Motors:\n${c.items.map((i) => `- ${i.cantidad} × ${i.descripcion}`).join('\n')}`
  const pasar = (e: EstadoCompra) => (e === 'pedido' || window.confirm(e === 'recibido' ? '¿Llegó todo? Las cantidades se suman al stock y se actualiza el costo.' : `¿Cancelar ${c.numero}?`)) && void correr(() => pasarPedido(c.id, e, sesion))
  return (
    <Dialogo titulo={`${c.numero} · ${c.proveedor_nombre}`} onCerrar={onCerrar}>
      <div className="rm-cuerpo">
        {error && <p className="rm-error" role="alert">{error}</p>}
        <p><Chip tono={TONO[c.estado]}>{ETIQUETA_COMPRA[c.estado]}</Chip></p>
        <ul className="lo-movs">{c.items.map((i) => <li key={i.id}><span>{i.descripcion}<small>{i.cantidad} × {formatoMonto(i.costo)}</small></span><span>{formatoMonto(i.cantidad * i.costo)}</span></li>)}</ul>
        <dl className="rm-datos">
          <dt className="rm-total">Total</dt><dd className="rm-total">{formatoMonto(totalCompra(c))}</dd>
          {c.fecha_pedido && <><dt>Pedido el</dt><dd>{formatoFecha(c.fecha_pedido)}</dd></>}
          {c.fecha_recibido && <><dt>Recibido el</dt><dd>{formatoFecha(c.fecha_recibido)}</dd></>}
        </dl>
        {c.notas && <div className="rm-bloque"><h3>Notas</h3><p>{c.notas}</p></div>}
        {c.estado === 'pedido' && <p className="rm-aviso">Si llegó una cantidad distinta, editá el pedido antes de sumarlo al stock.</p>}
        <div className="rm-botonera">
          {proximosCompra(c.estado).map((e) => <button key={e} type="button" className={`rm-btn ${e === 'cancelado' ? 'rm-btn--peligro' : 'rm-btn--pri'}`} disabled={ocupado} onClick={() => pasar(e)}>{ACCION[e]}</button>)}
          {abierta && <button type="button" className="rm-btn" onClick={onEditar}>Editar</button>}
          <button type="button" className="rm-btn" onClick={() => void navigator.clipboard?.writeText(texto).then(() => setCopiado(true))}>{copiado ? 'Texto copiado' : 'Copiar para enviar'}</button>
          {(c.estado === 'borrador' || c.estado === 'cancelado') && puedeBorrarLocal(sesion) && <button type="button" className="rm-btn rm-btn--peligro" disabled={ocupado} onClick={() => window.confirm(`¿Borrar ${c.numero}? No se puede deshacer.`) && correr(async () => { await borrarLocal('compras', c.id, sesion); onCerrar() })}>Borrar</button>}
        </div>
      </div>
    </Dialogo>
  )
}
