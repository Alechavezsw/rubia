import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { enviarConsulta, enviarTasacion, leerWeb } from '../almacen'
import { filtrarVehiculos, formatoFecha, formatoMonto, linkWhatsApp, nombreVehiculo, type FiltroVehiculos } from '../logica'
import type { EntregaPublica, Moneda, VehiculoPublico } from '../tipos'
import { TallerInicio, TallerSeguimiento } from './TallerWeb'
import './web.css'

const TELEFONO = '+54 9 264 548-8440'
const MAIL = 'rubiamotors.ventas@gmail.com'
const DIRECCION = 'Av. España Sur 1251, Capital, San Juan'
const MAPA = 'https://maps.app.goo.gl/6BdwrzuU1B6Q3X1DA'
const REDES = [
  ['Instagram', 'https://www.instagram.com/rubiamotors/'],
  ['Facebook', 'https://www.facebook.com/people/Rubia-Motors/61576148184764/'],
  ['YouTube', 'https://www.youtube.com/@Rubia.Motors']
] as const
const CLAVE_FAV = 'rubia:favoritos'
const POR_PAGINA = 24

const wa = (texto: string) => linkWhatsApp(TELEFONO, texto)!
const textoConsulta = (v: VehiculoPublico) => `Hola, quiero consultar por ${nombreVehiculo(v)}.`
const ruta = (v: VehiculoPublico) => `/web/vehiculo/${encodeURIComponent(v.id)}`

type Catalogo = { vehiculos: VehiculoPublico[]; entregas: EntregaPublica[]; cargando: boolean; error: boolean }
type Datos = Catalogo & { favoritos: string[]; alternar: (id: string) => void }

function leerFavoritos(): string[] {
  try {
    const f = JSON.parse(localStorage.getItem(CLAVE_FAV) ?? '[]')
    return Array.isArray(f) ? f : []
  } catch {
    return []
  }
}

export default function WebRubia() {
  const [c, setC] = useState<Catalogo>({ vehiculos: [], entregas: [], cargando: true, error: false })
  const [favoritos, setFavoritos] = useState(leerFavoritos)
  const { pathname } = useLocation()

  useEffect(() => {
    leerWeb().then(
      (x) => setC({ ...x, cargando: false, error: false }),
      () => setC((x) => ({ ...x, cargando: false, error: true }))
    )
  }, [])
  // Con llaves: en Chrome nuevo scrollTo devuelve una promesa y React la tomaría como limpieza.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  const d: Datos = {
    ...c,
    favoritos,
    alternar: (id) => {
      const f = favoritos.includes(id) ? favoritos.filter((x) => x !== id) : [...favoritos, id]
      setFavoritos(f)
      try {
        localStorage.setItem(CLAVE_FAV, JSON.stringify(f))
      } catch {
        // Navegación privada: duran lo que la visita.
      }
    }
  }
  const vivos = d.vehiculos.filter((v) => favoritos.includes(v.id)).length

  return (
    <div className="rw">
      <header className="rw-barra">
        <Link to="/web" className="rw-logo"><img src="/rubia-logo.png" alt="Rubia Motors" /></Link>
        <nav aria-label="Principal">
          <NavLink end to="/web">Inicio</NavLink>
          <NavLink to="/web/stock">Vehículos en stock</NavLink>
          <NavLink to="/web/0km">Catálogo de 0 km</NavLink>
          {d.entregas.length > 0 && <NavLink to="/web/entregas">Entregas</NavLink>}
          <NavLink to="/web/taller">Taller</NavLink>
          <NavLink to="/web/contacto">Contacto</NavLink>
          <NavLink to="/web/favoritos">Favoritos{vivos > 0 && ` (${vivos})`}</NavLink>
        </nav>
        <Link to="/web/vende" className="rw-btn rw-btn--negro">Vendé tu auto</Link>
      </header>
      <main>
        {d.error && (
          <p className="rw-vacio">
            No pudimos cargar el catálogo. <a href={wa('Hola, quiero consultar por un vehículo.')}>Escribinos por WhatsApp</a> o probá de nuevo en un rato.
          </p>
        )}
        <Routes>
          <Route index element={<Inicio d={d} />} />
          <Route path="stock" element={<Listado key="usado" d={d} condicion="usado" titulo="Vehículos en stock" />} />
          <Route path="0km" element={<Listado key="0km" d={d} condicion="0km" titulo="Catálogo de 0 km" />} />
          <Route path="favoritos" element={<Favoritos d={d} />} />
          <Route path="entregas" element={<Entregas d={d} />} />
          <Route path="contacto" element={<Contacto />} />
          <Route path="vende" element={<Vende />} />
          <Route path="vehiculo/:id" element={<Ficha d={d} />} />
          <Route path="taller" element={<TallerInicio />} />
          <Route path="taller/:codigo" element={<TallerSeguimiento />} />
          <Route path="*" element={<Navigate to="/web" replace />} />
        </Routes>
      </main>
      <footer className="rw-pie">
        <div>
          <img src="/rubia-logo-blanco.png" alt="Rubia Motors" />
          <p>
            <a href={MAPA} target="_blank" rel="noreferrer">{DIRECCION}</a><br />
            Todos los días de 9 a 18
          </p>
        </div>
        <p>
          <a href={wa('Hola, quiero hacer una consulta.')}>{TELEFONO}</a><br />
          <a href={`mailto:${MAIL}`}>{MAIL}</a>
        </p>
        <p>{REDES.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noreferrer">{n}</a>)}</p>
      </footer>
      <a className="rw-flotante" href={wa('Hola, quiero hacer una consulta.')} target="_blank" rel="noreferrer">WhatsApp</a>
    </div>
  )
}

function Tarjeta({ v, d }: { v: VehiculoPublico; d: Datos }) {
  const fav = d.favoritos.includes(v.id)
  return (
    <article className="rw-tarjeta">
      <Link to={ruta(v)}>
        <div className="rw-foto">
          {v.fotos[0] ? <img src={v.fotos[0]} alt={nombreVehiculo(v)} loading="lazy" /> : <span>Foto a pedido</span>}
          {v.estado === 'reservado' && <b>Reservado</b>}
        </div>
        <h3>{v.marca} {v.modelo}</h3>
        <p className="rw-precio">{formatoMonto(v.precio, v.moneda)}</p>
        <p className="rw-mini">
          {[v.anio, v.km ? `${v.km.toLocaleString('es-AR')} km` : v.condicion === '0km' && '0 km', v.tipo].filter(Boolean).join(' · ')}
        </p>
      </Link>
      <button
        type="button"
        className="rw-fav"
        aria-pressed={fav}
        aria-label={fav ? `Quitar ${v.modelo} de favoritos` : `Guardar ${v.modelo} en favoritos`}
        onClick={() => d.alternar(v.id)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M12 20.5 4.2 12.9a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1z" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </button>
    </article>
  )
}

const Grilla = ({ lista, d }: { lista: VehiculoPublico[]; d: Datos }) => (
  <div className="rw-grilla">{lista.map((v) => <Tarjeta key={v.id} v={v} d={d} />)}</div>
)

const Seccion = ({ titulo, enlace, children }: { titulo: string; enlace?: [string, string]; children: ReactNode }) => (
  <section className="rw-seccion">
    <header>
      <h2>{titulo}</h2>
      {enlace && <Link to={enlace[0]}>{enlace[1]}</Link>}
    </header>
    {children}
  </section>
)

function Inicio({ d }: { d: Datos }) {
  const navigate = useNavigate()
  const [texto, setTexto] = useState('')
  const usados = d.vehiculos.filter((v) => v.condicion === 'usado')
  const ceros = d.vehiculos.filter((v) => v.condicion === '0km' && v.fotos.length)
  const destacados = [...usados.filter((v) => v.destacado), ...usados.filter((v) => !v.destacado)].slice(0, 8)
  const portada = destacados.find((v) => v.fotos[0])
  const buscar = (e: FormEvent) => {
    e.preventDefault()
    navigate(`/web/stock?q=${encodeURIComponent(texto.trim())}`)
  }
  return (
    <>
      <section className="rw-portada">
        <div>
          <h1>Tu próximo auto está en San Juan</h1>
          <p>Usados y 0 km de todas las marcas. Tomamos tu usado en parte de pago.</p>
          <form onSubmit={buscar} role="search">
            <input type="search" aria-label="Buscar por marca o modelo" placeholder="Marca, modelo o año" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <button className="rw-btn rw-btn--negro">Buscar</button>
          </form>
        </div>
        {portada && (
          <Link to={ruta(portada)} className="rw-portada-foto">
            <img src={portada.fotos[0]} alt={nombreVehiculo(portada)} />
            <span>{nombreVehiculo(portada)} <b>{formatoMonto(portada.precio, portada.moneda)}</b></span>
          </Link>
        )}
      </section>
      {d.cargando ? <p className="rw-vacio">Cargando vehículos…</p> : (
        <>
          <Seccion titulo="Recién llegados" enlace={['/web/stock', `Ver los ${usados.length} del stock`]}>
            <Grilla lista={destacados} d={d} />
          </Seccion>
          <section className="rw-vende-tira">
            <div>
              <h2>¿Querés vender o cambiar tu usado?</h2>
              <p>Contanos qué auto tenés y te pasamos una tasación.</p>
            </div>
            <Link to="/web/vende" className="rw-btn rw-btn--blanco">Tasar mi auto</Link>
          </section>
          {ceros.length > 0 && (
            <Seccion titulo="0 km" enlace={['/web/0km', 'Ver el catálogo completo']}>
              <Grilla lista={ceros.slice(0, 4)} d={d} />
            </Seccion>
          )}
        </>
      )}
    </>
  )
}

function Listado({ d, condicion, titulo }: { d: Datos; condicion: 'usado' | '0km'; titulo: string }) {
  const [params, setParams] = useSearchParams()
  const [cantidad, setCantidad] = useState(POR_PAGINA)
  const [abiertos, setAbiertos] = useState(false)
  const base = useMemo(() => d.vehiculos.filter((v) => v.condicion === condicion), [d.vehiculos, condicion])
  const valor = (k: string) => params.get(k) ?? ''
  // Los filtros viven en la URL: se pueden compartir y sobreviven al volver de una ficha.
  const poner = (k: string, x: string) => {
    const p = new URLSearchParams(params)
    if (x) p.set(k, x)
    else p.delete(k)
    setParams(p, { replace: true })
    setCantidad(POR_PAGINA)
  }
  const digitos = (x: string, max: number) => x.replace(/\D/g, '').slice(0, max)
  const conPuntos = (k: string) => (valor(k) ? Number(valor(k)).toLocaleString('es-AR') : '')
  const lista = filtrarVehiculos(base, {
    texto: valor('q'), marca: valor('marca'), tipo: valor('tipo'), anioDesde: Number(valor('anio')) || null,
    kmHasta: Number(valor('km')) || null, moneda: valor('moneda'), precioHasta: Number(valor('hasta')) || null,
    orden: (valor('orden') || 'recientes') as FiltroVehiculos['orden']
  })
  const unicos = (k: 'marca' | 'tipo') => [...new Set(base.map((v) => v[k]).filter(Boolean) as string[])].sort()
  const usado = condicion === 'usado'
  const puestos = ['marca', 'tipo', 'anio', 'km', 'moneda', 'hasta'].filter(valor).length
  return (
    <section className="rw-seccion">
      <header>
        <h1>{titulo}</h1>
        {!d.cargando && <span>{lista.length} vehículos</span>}
      </header>
      <div className="rw-filtros">
        <input type="search" aria-label="Buscar" placeholder="Marca, modelo o año" value={valor('q')} onChange={(e) => poner('q', e.target.value)} />
        <button type="button" className="rw-btn rw-btn--azul rw-solo-movil" aria-expanded={abiertos} onClick={() => setAbiertos(!abiertos)}>
          Filtros{puestos > 0 && ` (${puestos})`}
        </button>
        <div className="rw-filtros-resto" data-abierto={abiertos}>
          <select aria-label="Marca" value={valor('marca')} onChange={(e) => poner('marca', e.target.value)}>
            <option value="">Marca</option>
            {unicos('marca').map((m) => <option key={m}>{m}</option>)}
          </select>
          {unicos('tipo').length > 1 && (
            <select aria-label="Tipo" value={valor('tipo')} onChange={(e) => poner('tipo', e.target.value)}>
              <option value="">Tipo</option>
              {unicos('tipo').map((m) => <option key={m}>{m}</option>)}
            </select>
          )}
          {usado && <input inputMode="numeric" aria-label="Año desde" placeholder="Año desde" value={valor('anio')} onChange={(e) => poner('anio', digitos(e.target.value, 4))} />}
          {usado && <input inputMode="numeric" aria-label="Kilómetros hasta" placeholder="Km hasta" value={conPuntos('km')} onChange={(e) => poner('km', digitos(e.target.value, 7))} />}
          <select aria-label="Moneda" value={valor('moneda')} onChange={(e) => poner('moneda', e.target.value)}>
            <option value="">Pesos y dólares</option><option value="ARS">En pesos</option><option value="USD">En dólares</option>
          </select>
          <input inputMode="numeric" aria-label="Precio hasta" placeholder={valor('moneda') === 'USD' ? 'Hasta USD' : 'Hasta $'} value={conPuntos('hasta')} onChange={(e) => poner('hasta', digitos(e.target.value, 11))} />
          <select aria-label="Ordenar" value={valor('orden')} onChange={(e) => poner('orden', e.target.value)}>
            <option value="">Más recientes</option><option value="precio_asc">Menor precio</option><option value="precio_desc">Mayor precio</option>
            {usado && <option value="km_asc">Menos km</option>}
          </select>
          {(puestos > 0 || valor('q')) && <button type="button" className="rw-limpiar" onClick={() => setParams({}, { replace: true })}>Limpiar</button>}
        </div>
      </div>
      {d.cargando ? <p className="rw-vacio">Cargando vehículos…</p> : lista.length ? <Grilla lista={lista.slice(0, cantidad)} d={d} /> : !d.error && (
        <p className="rw-vacio">
          No tenemos uno así en este momento. <a href={wa(`Hola, busco ${valor('q') || 'un auto'}. ¿Me avisan si entra alguno?`)}>Contanos qué buscás</a> y te escribimos cuando entre.
        </p>
      )}
      {lista.length > cantidad && <button type="button" className="rw-btn rw-btn--azul rw-mas" onClick={() => setCantidad(cantidad + POR_PAGINA)}>Ver más</button>}
    </section>
  )
}

function Ficha({ d }: { d: Datos }) {
  const { id } = useParams()
  const [foto, setFoto] = useState(0)
  useEffect(() => setFoto(0), [id])
  const v = d.vehiculos.find((x) => x.id === id)
  useEffect(() => {
    if (!v) return
    const antes = document.title
    document.title = `${nombreVehiculo(v)} | Rubia Motors`
    return () => {
      document.title = antes
    }
  }, [v])
  if (d.cargando) return <p className="rw-vacio">Cargando…</p>
  if (!v) return <p className="rw-vacio">Este vehículo ya no está publicado. <Link to="/web/stock">Ver los disponibles</Link></p>
  const similares = d.vehiculos
    .filter((x) => x.id !== v.id && x.condicion === v.condicion && x.fotos.length && (v.tipo ? x.tipo === v.tipo : x.marca === v.marca))
    .slice(0, 4)
  const datos: Array<[string, string | number | null]> = [
    ['Año', v.anio], ['Kilómetros', v.km ? v.km.toLocaleString('es-AR') : null], ['Condición', v.condicion === '0km' ? '0 km' : 'Usado'],
    ['Tipo', v.tipo], ['Color', v.color], ['Combustible', v.combustible], ['Transmisión', v.transmision]
  ]
  const fav = d.favoritos.includes(v.id)
  return (
    <>
      <section className="rw-ficha">
        <div>
          <div className="rw-foto rw-foto--grande">
            {v.fotos.length ? <img src={v.fotos[foto] ?? v.fotos[0]} alt={`${nombreVehiculo(v)}, foto ${foto + 1}`} /> : <span>Pedinos las fotos por WhatsApp</span>}
          </div>
          {v.fotos.length > 1 && (
            <div className="rw-miniaturas">
              {v.fotos.map((f, i) => (
                <button key={f} type="button" aria-label={`Ver foto ${i + 1}`} aria-current={i === foto} onClick={() => setFoto(i)}>
                  <img src={f} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          {v.descripcion && <p className="rw-descripcion">{v.descripcion}</p>}
        </div>
        <div>
          <h1>{v.marca} {v.modelo}</h1>
          <p className="rw-precio">{formatoMonto(v.precio, v.moneda)}</p>
          {v.estado === 'reservado' && <p>Está reservado. Escribinos y te avisamos si se libera.</p>}
          <dl>{datos.filter(([, x]) => x).map(([k, x]) => [<dt key={k}>{k}</dt>, <dd key={`${k}v`}>{x}</dd>])}</dl>
          <div className="rw-botones">
            <a className="rw-btn rw-btn--wa" href={wa(textoConsulta(v))} target="_blank" rel="noreferrer">Consultar por WhatsApp</a>
            <button type="button" className="rw-btn" aria-pressed={fav} onClick={() => d.alternar(v.id)}>{fav ? 'En favoritos' : 'Guardar'}</button>
          </div>
          <FormConsulta key={v.id} vehiculo={v} />
        </div>
      </section>
      {similares.length > 0 && <Seccion titulo="Parecidos"><Grilla lista={similares} d={d} /></Seccion>}
    </>
  )
}

function Favoritos({ d }: { d: Datos }) {
  const lista = d.vehiculos.filter((v) => d.favoritos.includes(v.id))
  return (
    <section className="rw-seccion">
      <header><h1>Favoritos</h1></header>
      {lista.length ? <Grilla lista={lista} d={d} /> : <p className="rw-vacio">Tocá el corazón de un auto para guardarlo acá. <Link to="/web/stock">Ver el stock</Link></p>}
    </section>
  )
}

function Entregas({ d }: { d: Datos }) {
  return (
    <section className="rw-seccion">
      <header><h1>Entregas</h1></header>
      {d.entregas.length ? (
        <div className="rw-grilla">
          {d.entregas.map((e) => (
            <figure key={e.id} className="rw-tarjeta">
              <div className="rw-foto"><img src={e.foto} alt={`Entrega de ${e.vehiculo}`} loading="lazy" /></div>
              <figcaption><h3>{e.vehiculo}</h3><p className="rw-mini">{formatoFecha(e.fecha)}</p></figcaption>
            </figure>
          ))}
        </div>
      ) : !d.cargando && <p className="rw-vacio">Pronto vas a ver acá las entregas.</p>}
    </section>
  )
}

/** Envío de un formulario público: bloquea el doble clic, muestra el error y agradece al terminar. */
function useEnvio(enviar: (f: FormData) => Promise<void>) {
  const [estado, setEstado] = useState<'' | 'enviando' | 'listo'>('')
  const [error, setError] = useState('')
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (estado === 'enviando') return
    const f = new FormData(e.currentTarget)
    if (texto(f, 'telefono').replace(/\D/g, '').length < 8) return setError('Revisá el teléfono: faltan números.')
    setEstado('enviando')
    setError('')
    try {
      await enviar(f)
      setEstado('listo')
    } catch (x) {
      setEstado('')
      setError((x as Error).message)
    }
  }
  return { estado, error, onSubmit }
}
const texto = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const numero = (f: FormData, k: string) => {
  const d = texto(f, k).replace(/\D/g, '')
  return d ? Number(d) : null
}

type PropsCampo = { label: string; name: string; tipo?: string; requerido?: boolean; auto?: string; numerico?: boolean }
const Campo = ({ label, name, tipo = 'text', requerido, auto, numerico }: PropsCampo) => (
  <label>
    {label}
    <input name={name} type={tipo} required={requerido} autoComplete={auto} inputMode={numerico ? 'numeric' : undefined} maxLength={120} />
  </label>
)
/** Trampa para robots: las personas no lo ven. */
const Trampa = () => <input className="rw-trampa" name="sitio" tabIndex={-1} autoComplete="off" aria-hidden="true" />

function FormConsulta({ vehiculo }: { vehiculo?: VehiculoPublico }) {
  const { estado, error, onSubmit } = useEnvio((f) =>
    enviarConsulta({ nombre: texto(f, 'nombre'), telefono: texto(f, 'telefono'), email: texto(f, 'email'), mensaje: texto(f, 'mensaje'), sitio: texto(f, 'sitio'), vehiculo })
  )
  if (estado === 'listo') return <p className="rw-gracias" role="status">Recibimos tu consulta. Te escribimos a la brevedad.</p>
  return (
    <form className="rw-form" onSubmit={onSubmit}>
      <h2>{vehiculo ? 'O dejanos tu teléfono' : 'Dejanos tu consulta'}</h2>
      <Campo label="Nombre" name="nombre" requerido auto="name" />
      <Campo label="Teléfono" name="telefono" tipo="tel" requerido auto="tel" />
      <Campo label="Email (opcional)" name="email" tipo="email" auto="email" />
      <label className="rw-ancho">Mensaje<textarea name="mensaje" rows={3} maxLength={1500} required={!vehiculo} /></label>
      <Trampa />
      {error && <p className="rw-error" role="alert">{error}</p>}
      <button className="rw-btn rw-btn--azul" disabled={estado === 'enviando'}>{estado ? 'Enviando…' : 'Enviar consulta'}</button>
    </form>
  )
}

function Contacto() {
  return (
    <section className="rw-seccion rw-contacto">
      <div>
        <h1>Vení a vernos</h1>
        <p><a href={MAPA} target="_blank" rel="noreferrer">{DIRECCION}</a></p>
        <p>Abrimos todos los días de 9 a 18.</p>
        <p><a href={wa('Hola, quiero hacer una consulta.')}>{TELEFONO}</a><br /><a href={`mailto:${MAIL}`}>{MAIL}</a></p>
        <div className="rw-botones">
          <a className="rw-btn rw-btn--wa" href={wa('Hola, quiero hacer una consulta.')} target="_blank" rel="noreferrer">Escribir por WhatsApp</a>
          <a className="rw-btn" href={MAPA} target="_blank" rel="noreferrer">Cómo llegar</a>
        </div>
      </div>
      <FormConsulta />
    </section>
  )
}

function Vende() {
  const { estado, error, onSubmit } = useEnvio((f) =>
    enviarTasacion({
      nombre: texto(f, 'nombre'), telefono: texto(f, 'telefono'), email: texto(f, 'email') || null, direccion: texto(f, 'direccion') || null,
      marca: texto(f, 'marca').toUpperCase(), modelo: texto(f, 'modelo').toUpperCase(), anio: numero(f, 'anio'), km: numero(f, 'km'),
      moneda: texto(f, 'moneda') as Moneda, precio_pretendido: numero(f, 'precio'), notas: texto(f, 'notas') || null
    }, texto(f, 'sitio'))
  )
  return (
    <section className="rw-seccion rw-contacto">
      <div>
        <h1>Vendé con nosotros</h1>
        <p>Completá los datos de tu auto. Te contactamos para coordinar la tasación, para venderlo o tomarlo como parte de pago.</p>
      </div>
      {estado === 'listo' ? <p className="rw-gracias" role="status">Recibimos los datos de tu auto. Te contactamos para coordinar la tasación.</p> : (
        <form className="rw-form" onSubmit={onSubmit}>
          <h2>Tu auto</h2>
          <Campo label="Marca" name="marca" requerido />
          <Campo label="Modelo y versión" name="modelo" requerido />
          <Campo label="Año" name="anio" requerido numerico />
          <Campo label="Kilómetros" name="km" requerido numerico />
          <label>Moneda<select name="moneda"><option value="ARS">Pesos</option><option value="USD">Dólares</option></select></label>
          <Campo label="Precio que pedís" name="precio" requerido numerico />
          <label className="rw-ancho">Estado del auto<textarea name="notas" rows={3} maxLength={1500} /></label>
          <h2>Tus datos</h2>
          <Campo label="Nombre" name="nombre" requerido auto="name" />
          <Campo label="Teléfono" name="telefono" tipo="tel" requerido auto="tel" />
          <Campo label="Email (opcional)" name="email" tipo="email" auto="email" />
          <Campo label="Dirección" name="direccion" requerido auto="street-address" />
          <Trampa />
          {error && <p className="rw-error" role="alert">{error}</p>}
          <button className="rw-btn rw-btn--azul" disabled={estado === 'enviando'}>{estado ? 'Enviando…' : 'Pedir tasación'}</button>
        </form>
      )}
    </section>
  )
}
