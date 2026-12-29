import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { coincide } from '../buscador/coincidencias'
import { useSesion } from '../concesionaria/almacen'
import { formatoFecha, formatoMonto } from '../concesionaria/logica'
import SelectorFotos from '../concesionaria/SelectorFotos'
import { Chip, Dialogo, Formulario, Kpis, Numero, Opciones, Paginador, Texto, useAccion, usePaginas, Vacio } from '../concesionaria/ui'
import { ajustarStock, guardarArticulo, leerMovimientos, useLocal } from './datos'
import { articuloVacio, faltaStock, puedeCostos, type Articulo, type MovimientoStock } from './logica'
import { MarcoLocal } from './piezas'

type Borrador = ReturnType<typeof articuloVacio> & Partial<Pick<Articulo, 'id' | 'codigo' | 'version'>>

export default function Stock() {
  const { filas, cargando, error } = useLocal('articulos')
  const sesion = useSesion()
  const costos = puedeCostos(sesion)
  const [params, setParams] = useSearchParams()
  const [texto, setTexto] = useState('')
  const [categoria, setCategoria] = useState('')
  const [ver, setVer] = useState<'' | 'faltan' | 'web' | 'inactivos'>('')
  const [nuevo, setNuevo] = useState(false)
  const categorias = useMemo(() => [...new Set(filas.map((a) => a.categoria).filter((x): x is string => !!x))].sort(), [filas])
  const marcas = useMemo(() => [...new Set(filas.map((a) => a.marca).filter((x): x is string => !!x))].sort(), [filas])
  const activos = filas.filter((a) => a.activo)
  const lista = useMemo(
    () => filas
      .filter((a) => a.activo === (ver !== 'inactivos') && (ver !== 'faltan' || faltaStock(a)) && (ver !== 'web' || a.publicado) && (!categoria || a.categoria === categoria) &&
        (!texto.trim() || coincide(texto, [a.codigo, a.nombre, a.marca, a.categoria])))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [filas, texto, categoria, ver]
  )
  const paginas = usePaginas(lista, undefined, `${texto}|${categoria}|${ver}`)
  const cambiar = (x: typeof ver) => setVer(ver === x ? '' : x)
  const faltan = activos.filter(faltaStock).length
  const abierto = filas.find((a) => a.id === params.get('id'))
  return (
    <MarcoLocal error={error} acciones={
      <>
        {costos && faltan > 0 && <Link className="rm-btn" to="/equipamiento/pedidos?faltantes=1">Pedir lo que falta</Link>}
        <button type="button" className="rm-btn rm-btn--pri" onClick={() => setNuevo(true)}>Agregar artículo</button>
      </>
    }>
      <Kpis datos={[
        { label: 'Artículos', valor: activos.length, nota: `${activos.reduce((s, a) => s + a.stock, 0).toLocaleString('es-AR')} unidades` },
        { label: 'Falta reponer', valor: faltan, nota: 'en el mínimo o menos', activo: ver === 'faltan', onClick: () => cambiar('faltan') },
        { label: 'En la tienda web', valor: activos.filter((a) => a.publicado).length, nota: 'publicados', activo: ver === 'web', onClick: () => cambiar('web') },
        costos
          ? { label: 'Stock a costo', valor: formatoMonto(activos.reduce((s, a) => s + a.stock * (a.costo ?? 0), 0)), nota: `${formatoMonto(activos.reduce((s, a) => s + a.stock * (a.precio ?? 0), 0))} a precio de venta` }
          : { label: 'Stock a la venta', valor: formatoMonto(activos.reduce((s, a) => s + a.stock * (a.precio ?? 0), 0)) }
      ]} />
      <div className="rm-filtros">
        <input type="search" aria-label="Buscar artículo" placeholder="Buscar nombre, código o marca" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <select aria-label="Categoría" value={categoria} onChange={(e) => setCategoria(e.target.value)}><option value="">Categorías</option>{categorias.map((c) => <option key={c}>{c}</option>)}</select>
        {filas.length > activos.length && <button type="button" className="rm-btn" aria-pressed={ver === 'inactivos'} onClick={() => cambiar('inactivos')}>{ver === 'inactivos' ? 'Ver activos' : 'Ver desactivados'}</button>}
      </div>
      {cargando ? <Vacio>Cargando el stock…</Vacio> : (
        <div className="rm-lista">
          {paginas.visibles.map((a) => (
            <button key={a.id} type="button" className="rm-fila lo-fila-articulo" onClick={() => setParams({ id: a.id })}>
              {a.fotos[0] ? <img className="lo-foto" src={a.fotos[0]} alt="" loading="lazy" /> : <i className="lo-foto" />}
              <span><b>{a.nombre}</b><small>{[a.codigo, a.marca, a.categoria].filter(Boolean).join(' · ')}</small></span>
              <span className="rm-num">{a.precio == null ? 'Sin precio' : formatoMonto(a.precio)}{costos && a.costo != null && <small>Costo {formatoMonto(a.costo)}</small>}</span>
              <span>{a.tipo === 'servicio' ? 'Servicio' : `${a.stock} en stock`}{a.publicado && <small>En la web</small>}</span>
              {faltaStock(a) ? <Chip tono={a.stock ? 'observado' : 'vencido'}>{a.stock ? 'Queda poco' : 'Sin stock'}</Chip> : <span />}
            </button>
          ))}
          {!lista.length && <Vacio>{filas.length ? 'No hay artículos con ese filtro.' : 'El stock está vacío. Tocá «Agregar artículo» para cargar el primero.'}</Vacio>}
          <Paginador paginas={paginas} nombre={['artículo', 'artículos']} />
        </div>
      )}
      {(nuevo || abierto) && <Ficha key={abierto?.id ?? 'nuevo'} inicial={abierto} categorias={categorias} marcas={marcas} onCerrar={() => { setNuevo(false); setParams({}) }} />}
    </MarcoLocal>
  )
}

function Ficha({ inicial, categorias, marcas, onCerrar }: { inicial?: Articulo; categorias: string[]; marcas: string[]; onCerrar: () => void }) {
  const sesion = useSesion()
  const costos = puedeCostos(sesion)
  const [a, setA] = useState<Borrador>(inicial ?? articuloVacio())
  const poner = (x: Partial<Borrador>) => setA((v) => ({ ...v, ...x }))
  const margen = a.costo && a.precio ? Math.round((a.precio / a.costo - 1) * 100) : null
  const producto = a.tipo === 'producto'
  return (
    <Dialogo titulo={inicial ? `${inicial.codigo} · ${inicial.nombre}` : 'Agregar artículo'} ancho onCerrar={onCerrar}>
      <Formulario onGuardar={() => guardarArticulo(a, sesion)} onCerrar={onCerrar}>
        <Texto label="Nombre" requerido ancho valor={a.nombre} onCambio={(nombre) => poner({ nombre })} />
        {!inicial && <Opciones<Articulo['tipo']> label="Tipo" valor={a.tipo} onCambio={(tipo) => poner({ tipo })} opciones={[{ id: 'producto', label: 'Producto con stock' }, { id: 'servicio', label: 'Servicio o colocación' }]} />}
        <Texto label="Código" ayuda={inicial ? undefined : 'Vacío: se pone solo'} valor={a.codigo ?? ''} onCambio={(codigo) => poner({ codigo })} />
        <Texto label="Categoría" valor={a.categoria} lista={categorias} onCambio={(x) => poner({ categoria: x || null })} />
        <Texto label="Marca" valor={a.marca} lista={marcas} onCambio={(x) => poner({ marca: x || null })} />
        <Numero label="Precio de venta" ayuda="IVA incluido" valor={a.precio} onCambio={(precio) => poner({ precio })} />
        {costos && <Numero label="Costo" ayuda={margen == null ? undefined : `Margen: ${margen} %`} valor={a.costo} onCambio={(costo) => poner({ costo })} />}
        {producto && !inicial && <Numero label="Stock inicial" valor={a.stock || null} onCambio={(x) => poner({ stock: x ?? 0 })} />}
        {producto && <Numero label="Stock mínimo" ayuda="Avisa cuando llega a esta cantidad" valor={a.stock_minimo || null} onCambio={(x) => poner({ stock_minimo: x ?? 0 })} />}
        <Texto label="Descripción" filas={3} valor={a.descripcion} onCambio={(x) => poner({ descripcion: x || null })} />
        <div className="rm-checks">
          <label className="rm-check"><input type="checkbox" checked={a.publicado} onChange={(e) => poner({ publicado: e.target.checked })} /> Mostrar en la tienda web</label>
          {inicial && <label className="rm-check"><input type="checkbox" checked={a.activo} onChange={(e) => poner({ activo: e.target.checked })} /> Se sigue vendiendo</label>}
        </div>
        <h3>Fotos</h3>
        <div className="rm-ancho"><SelectorFotos fotos={a.fotos} onCambio={(fotos) => poner({ fotos })} /></div>
        {inicial && producto && <Existencias a={inicial} />}
      </Formulario>
    </Dialogo>
  )
}

/** Conteo a mano e historial. Se guarda aparte de la ficha. */
function Existencias({ a }: { a: Articulo }) {
  const sesion = useSesion()
  const { correr, ocupado, error } = useAccion()
  const [movs, setMovs] = useState<MovimientoStock[]>([])
  const [cantidad, setCantidad] = useState<number | null>(a.stock)
  const [motivo, setMotivo] = useState('')
  useEffect(() => {
    setCantidad(a.stock)
    leerMovimientos(a.id).then(setMovs, () => setMovs([]))
  }, [a.id, a.stock])
  return (
    <>
      <h3>Stock: {a.stock}</h3>
      <Numero label="Cantidad contada" valor={cantidad} onCambio={setCantidad} />
      <Texto label="Por qué cambia" valor={motivo} lista={['Conteo', 'Rotura', 'Uso interno', 'Devolución']} onCambio={setMotivo} />
      <div className="rm-ancho">
        <button type="button" className="rm-btn rm-btn--chico" disabled={ocupado || cantidad == null || cantidad === a.stock || !motivo.trim()} onClick={() => correr(async () => { await ajustarStock(a, cantidad!, motivo, sesion); setMotivo('') })}>Corregir stock</button>
        {error && <p className="rm-error" role="alert">{error}</p>}
        <ul className="lo-movs">
          {movs.slice(0, 20).map((m) => <li key={m.id}><span>{m.motivo}<small>{formatoFecha(m.creado_en)}</small></span><span>{m.cantidad > 0 ? '+' : ''}{m.cantidad} · quedan {m.stock}</span></li>)}
        </ul>
      </div>
    </>
  )
}
