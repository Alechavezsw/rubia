import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Search } from 'lucide-react'
import { coincide } from '../buscador/coincidencias'
import { formatoMonto } from '../concesionaria/logica'
import { enviarPedidoTienda, leerTienda } from './datos'
import type { ArticuloPublico } from './logica'
import './tienda.css'

const CLAVE = 'rubia:tienda'
function leerCarrito(): Record<string, number> {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? '{}')
    return x && typeof x === 'object' && !Array.isArray(x) ? x : {}
  } catch {
    return {}
  }
}

/** Tienda pública de accesorios. El pedido no se paga acá: llega al local, que lo confirma con el cliente. */
export default function TiendaWeb({ whatsapp }: { whatsapp: string }) {
  const [articulos, setArticulos] = useState<ArticuloPublico[] | null>(null)
  const [falla, setFalla] = useState(false)
  const [q, setQ] = useState('')
  const [categoria, setCategoria] = useState('')
  const [carrito, setCarrito] = useState(leerCarrito)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [listo, setListo] = useState<string | null>(null)
  useEffect(() => {
    leerTienda().then(setArticulos, () => setFalla(true))
  }, [])
  const categorias = useMemo(() => [...new Set((articulos ?? []).map((a) => a.categoria).filter((x): x is string => !!x))].sort(), [articulos])
  const lista = (articulos ?? []).filter((a) => (!categoria || a.categoria === categoria) && (!q.trim() || coincide(q, [a.nombre, a.marca, a.categoria, a.descripcion])))
  const pedido = (articulos ?? []).filter((a) => carrito[a.id] > 0)
  const total = pedido.reduce((s, a) => s + a.precio! * carrito[a.id], 0)
  const poner = (id: string, n: number) => {
    const c = { ...carrito, [id]: Math.min(99, n) }
    if (n <= 0) delete c[id]
    guardar(c)
    setListo(null)
  }
  const guardar = (c: Record<string, number>) => {
    setCarrito(c)
    try {
      localStorage.setItem(CLAVE, JSON.stringify(c))
    } catch {
      // Navegación privada: dura lo que la visita.
    }
  }
  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (enviando) return
    const f = new FormData(e.currentTarget)
    const t = (k: string) => String(f.get(k) ?? '').trim()
    if (t('telefono').replace(/\D/g, '').length < 8) return setError('Revisá el teléfono: faltan números.')
    setEnviando(true)
    setError('')
    try {
      setListo(await enviarPedidoTienda({ nombre: t('nombre'), telefono: t('telefono'), email: t('email'), mensaje: t('mensaje'), sitio: t('sitio'), items: pedido.map((a) => ({ id: a.id, cantidad: carrito[a.id] })) }))
      guardar({})
    } catch (x) {
      setError((x as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="rw-seccion rw-listado">
      <h1>Accesorios</h1>
      {falla ? <p className="rw-vacio">No pudimos cargar los accesorios. <a href={whatsapp}>Escribinos por WhatsApp</a> o probá de nuevo en un rato.</p>
        : !articulos ? <p className="rw-vacio">Cargando…</p>
        : !articulos.length ? <p className="rw-vacio">Pronto vas a ver acá nuestros accesorios. <a href={whatsapp}>Consultanos por WhatsApp</a>.</p>
        : (
          <>
            <div className="rw-buscador">
              <label><Search size={20} aria-hidden="true" /><input type="search" enterKeyHint="search" aria-label="Buscar" placeholder="Alarma, polarizado, audio…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            </div>
            {categorias.length > 1 && (
              <div className="rw-filtros"><label>Categoría<select value={categoria} onChange={(e) => setCategoria(e.target.value)}><option value="">Todas</option>{categorias.map((c) => <option key={c}>{c}</option>)}</select></label></div>
            )}
            <div className="rw-resultados"><p aria-live="polite">{lista.length} {lista.length === 1 ? 'accesorio' : 'accesorios'}</p></div>
            <div className="rw-grilla">
              {lista.map((a) => (
                <article key={a.id} className="rw-tarjeta rt-articulo">
                  <div className="rw-foto">
                    {a.fotos[0] ? <img src={a.fotos[0]} alt="" loading="lazy" decoding="async" /> : <span>Foto a pedido</span>}
                    {!a.hay && <b>A pedido</b>}
                  </div>
                  <h3>{a.marca && <small>{a.marca}</small>} {a.nombre}</h3>
                  {a.descripcion && <p className="rw-mini">{a.descripcion}</p>}
                  <p className="rw-precio">{formatoMonto(a.precio)}</p>
                  {carrito[a.id] ? <Cantidad a={a} n={carrito[a.id]} poner={poner} /> : <button type="button" className="rw-btn" onClick={() => poner(a.id, 1)}>Agregar al pedido</button>}
                </article>
              ))}
            </div>
            {!lista.length && <p className="rw-vacio">No encontramos accesorios con esa búsqueda.</p>}
          </>
        )}
      {pedido.length > 0 && <a className="rw-btn rw-btn--azul rt-ir" href="#pedido">Ver pedido · {formatoMonto(total)}</a>}
      {listo !== null && <p className="rw-gracias" role="status">Recibimos tu pedido{listo && ` ${listo}`}. Te escribimos para confirmar disponibilidad, pago y entrega.</p>}
      {pedido.length > 0 && (
        <div id="pedido" className="rw-contacto rt-pedido">
          <div>
            <h2>Tu pedido</h2>
            <ul className="rw-taller-items">
              {pedido.map((a) => <li key={a.id}><span>{a.nombre}<Cantidad a={a} n={carrito[a.id]} poner={poner} /></span><span>{formatoMonto(a.precio! * carrito[a.id])}</span></li>)}
              <li><b>Total</b><span><b>{formatoMonto(total)}</b></span></li>
            </ul>
            <p>No se paga ahora: te contactamos para confirmar y coordinar.</p>
          </div>
          <form className="rw-form" onSubmit={enviar}>
            <label>Nombre<input name="nombre" required minLength={2} maxLength={80} autoComplete="name" /></label>
            <label>Teléfono<input name="telefono" type="tel" required maxLength={30} autoComplete="tel" /></label>
            <label className="rw-ancho">Email (opcional)<input name="email" type="email" maxLength={120} autoComplete="email" /></label>
            <label className="rw-ancho">Mensaje (opcional)<textarea name="mensaje" rows={3} maxLength={1500} placeholder="Contanos para qué auto es" /></label>
            <input className="rw-trampa" name="sitio" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {error && <p className="rw-error" role="alert">{error}</p>}
            <button className="rw-btn rw-btn--azul" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar pedido'}</button>
          </form>
        </div>
      )}
    </section>
  )
}

const Cantidad = ({ a, n, poner }: { a: ArticuloPublico; n: number; poner: (id: string, n: number) => void }) => (
  <span className="rt-cantidad" role="group" aria-label={`Cantidad de ${a.nombre}`}>
    <button type="button" aria-label="Quitar uno" onClick={() => poner(a.id, n - 1)}>−</button>
    <b aria-live="polite">{n}</b>
    <button type="button" aria-label="Agregar uno" onClick={() => poner(a.id, n + 1)}>+</button>
  </span>
)
