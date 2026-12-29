import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Clock, Heart, Mail, MapPin, Menu, Phone, Search, Share2, SlidersHorizontal, X } from 'lucide-react'
import { enviarConsulta, enviarTasacion, leerWeb } from '../almacen'
import { filtrarVehiculos, formatoFecha, formatoMonto, linkWhatsApp, nombreVehiculo, type FiltroVehiculos } from '../logica'
import type { EntregaPublica, Moneda, VehiculoPublico } from '../tipos'
import { foto as achicar, useFotosDeRespaldo, useLiviana } from './liviano'
import { BotonCerrar, Dialogo, Galeria, IconoWhatsApp, irAFoto, Visor } from './piezas'
import { Abanico, adelantarFoto, Apertura, Frase, Mitades, recortados, Recorrido, Taller, useBarra, Vitrina } from './Portada'
import { TallerInicio, TallerSeguimiento } from './TallerWeb'
import TiendaWeb from '../../local/TiendaWeb'
import './web.css'

const TELEFONO = '+54 9 264 548-8440'
const MAIL = 'rubiamotors.ventas@gmail.com'
const DIRECCION = 'Av. España Sur 1251, Capital, San Juan'
const HORARIO = 'Todos los días de 9 a 18'
const MAPA = 'https://maps.app.goo.gl/6BdwrzuU1B6Q3X1DA'
const REDES = [
  ['Instagram', 'https://www.instagram.com/rubiamotors/'],
  ['Facebook', 'https://www.facebook.com/people/Rubia-Motors/61576148184764/'],
  ['YouTube', 'https://www.youtube.com/@Rubia.Motors']
] as const
const CLAVE_FAV = 'rubia:favoritos'
const POR_PAGINA = 24
const TITULOS: Record<string, string> = {
  '/web': 'Rubia Motors | Usados y 0 km en San Juan',
  '/web/stock': 'Vehículos en stock | Rubia Motors',
  '/web/0km': 'Catálogo de 0 km | Rubia Motors',
  '/web/favoritos': 'Favoritos | Rubia Motors',
  '/web/entregas': 'Entregas | Rubia Motors',
  '/web/contacto': 'Contacto | Rubia Motors',
  '/web/vende': 'Vendé tu auto | Rubia Motors',
  '/web/taller': 'Taller | Rubia Motors',
  '/web/accesorios': 'Accesorios | Rubia Motors'
}

const wa = (texto: string) => linkWhatsApp(TELEFONO, texto)!
const WA_GENERAL = wa('Hola, quiero hacer una consulta.')
const textoConsulta = (v: VehiculoPublico) => `Hola, quiero consultar por ${nombreVehiculo(v)}.`
const ruta = (v: VehiculoPublico) => `/web/vehiculo/${encodeURIComponent(v.id)}`
const kilometros = (v: VehiculoPublico) => (v.km ? `${v.km.toLocaleString('es-AR')} km` : v.condicion === '0km' ? '0 km' : null)
/** El catálogo viene en mayúsculas: "PICK UP" → "Pick up". Las siglas quedan como están. */
const legible = (s: string | null) => {
  if (!s || s.length <= 3) return s
  const x = s.toLowerCase()
  return x[0].toUpperCase() + x.slice(1).replace(/(\d) ?p\b/g, '$1 puertas').replace(/\((.+)\)/, '$1')
}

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

/** Página nueva: arranca arriba. Al volver atrás: queda donde estaba, para no perder el lugar en el listado. */
const alturas = new Map<string, number>()
function useAltura() {
  const { key, pathname } = useLocation()
  const tipo = useNavigationType()
  useLayoutEffect(() => {
    if (tipo !== 'POP') window.scrollTo(0, 0)
    else if (alturas.has(key)) window.scrollTo(0, alturas.get(key)!)
    // Solo al cambiar de página: los filtros también cambian la URL y no tienen que mover nada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
  useLayoutEffect(() => {
    const guardar = () => void alturas.set(key, window.scrollY)
    guardar()
    window.addEventListener('scroll', guardar, { passive: true })
    return () => window.removeEventListener('scroll', guardar)
  }, [key])
}

export default function WebRubia() {
  const [c, setC] = useState<Catalogo>({ vehiculos: [], entregas: [], cargando: true, error: false })
  const [favoritos, setFavoritos] = useState(leerFavoritos)
  const [menu, setMenu] = useState(false)
  const { pathname } = useLocation()
  useAltura()
  const portada = /^\/web\/?$/.test(pathname)
  const { oscura, baja } = useBarra(portada)
  if (portada) adelantarFoto()
  useFotosDeRespaldo()

  useEffect(() => {
    leerWeb().then(
      (x) => setC({ ...x, cargando: false, error: false }),
      () => setC((x) => ({ ...x, cargando: false, error: true }))
    )
  }, [])
  useEffect(() => {
    setMenu(false)
    const titulo = TITULOS[pathname.replace(/\/$/, '')]
    if (titulo) document.title = titulo
  }, [pathname])
  // El sistema interno tiene fondo oscuro; la web es clara también al estirar la página.
  useEffect(() => {
    document.documentElement.classList.add('es-web')
    return () => document.documentElement.classList.remove('es-web')
  }, [])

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
  const enlaces = (
    <>
      <NavLink to="/web/stock">En stock</NavLink>
      <NavLink to="/web/0km">0 km</NavLink>
      {d.entregas.length > 0 && <NavLink to="/web/entregas">Entregas</NavLink>}
      <NavLink to="/web/taller">Taller</NavLink>
      <NavLink to="/web/accesorios">Accesorios</NavLink>
      <NavLink to="/web/contacto">Contacto</NavLink>
    </>
  )

  return (
    <div className="rw" data-ficha={pathname.startsWith('/web/vehiculo/')}>
      <a className="rw-saltar" href="#contenido">Ir al contenido</a>
      <header className="rw-barra" data-portada={portada || undefined} data-oscura={oscura || undefined} data-baja={baja || undefined}>
        <Link to="/web" className="rw-logo"><img src={oscura ? '/rubia-logo-blanco.png' : '/rubia-logo.png'} alt="Rubia Motors, inicio" /></Link>
        <nav aria-label="Principal">{enlaces}</nav>
        <NavLink to="/web/favoritos" className="rw-icono rw-barra-fav" aria-label={`Favoritos${vivos ? `: ${vivos}` : ''}`}>
          <Heart size={22} aria-hidden="true" />
          {vivos > 0 && <b>{vivos}</b>}
        </NavLink>
        <Link to="/web/vende" className={portada ? 'rp-boton' : 'rw-btn rw-btn--negro'}>Vendé tu auto</Link>
        <button type="button" className="rw-icono rw-barra-menu" aria-label="Abrir el menú" aria-haspopup="dialog" onClick={() => setMenu(true)}>
          <Menu size={26} aria-hidden="true" />
        </button>
      </header>
      {menu && (
        <Dialogo etiqueta="Menú" clase="rw-menu" onCerrar={() => setMenu(false)}>
          <div className="rw-menu-tope">
            <img src="/rubia-logo-blanco.png" alt="" />
            <BotonCerrar onClick={() => setMenu(false)} />
          </div>
          {/* Si se toca la página en la que ya está, la ruta no cambia y hay que cerrar igual. */}
          <nav aria-label="Menú" onClick={(e) => (e.target as HTMLElement).closest('a') && setMenu(false)}>
            <NavLink end to="/web">Inicio</NavLink>
            {enlaces}
            <NavLink to="/web/favoritos">Favoritos{vivos > 0 && ` (${vivos})`}</NavLink>
            <NavLink to="/web/vende">Vendé tu auto</NavLink>
          </nav>
          <DatosContacto />
          <div className="rw-menu-fotos" aria-hidden="true">
            {d.vehiculos.filter((v) => v.condicion === 'usado' && /\.jpe?g$/i.test(v.fotos[0] ?? '') && !/moto|bici|scooter/i.test(`${v.tipo ?? ''} ${v.modelo}`)).slice(3, 7).map((v) => <img key={v.id} src={achicar(v.fotos[0], 240)} alt="" decoding="async" />)}
          </div>
        </Dialogo>
      )}
      <main id="contenido">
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
          <Route path="accesorios" element={<TiendaWeb whatsapp={wa('Hola, quiero consultar por accesorios.')} />} />
          <Route path="taller/:codigo" element={<TallerSeguimiento />} />
          <Route path="*" element={<Navigate to="/web" replace />} />
        </Routes>
      </main>
      <footer className="rw-pie" data-oscuro>
        <div>
          <img src="/rubia-logo-blanco.png" alt="Rubia Motors" />
          <p>Usados y 0 km de todas las marcas y taller en San Juan.</p>
          <p className="rw-redes">{REDES.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noreferrer">{n}</a>)}</p>
        </div>
        <nav aria-label="Secciones">
          {enlaces}
          <Link to="/web/vende">Vendé tu auto</Link>
        </nav>
        <DatosContacto />
      </footer>
      <a className="rw-flotante" href={WA_GENERAL} target="_blank" rel="noreferrer" aria-label="Escribir por WhatsApp">
        <IconoWhatsApp tam={26} /><span>WhatsApp</span>
      </a>
    </div>
  )
}

/** Dirección, horario, teléfono y mail. */
const DatosContacto = () => (
  <ul className="rw-datos">
    <li><MapPin size={20} aria-hidden="true" /><a href={MAPA} target="_blank" rel="noreferrer">{DIRECCION}</a></li>
    <li><Clock size={20} aria-hidden="true" />{HORARIO}</li>
    <li><Phone size={20} aria-hidden="true" /><a href={`tel:${TELEFONO.replace(/[^+\d]/g, '')}`}>{TELEFONO}</a></li>
    <li><Mail size={20} aria-hidden="true" /><a href={`mailto:${MAIL}`}>{MAIL}</a></li>
  </ul>
)

function Tarjeta({ v, d }: { v: VehiculoPublico; d: Datos }) {
  const fav = d.favoritos.includes(v.id)
  return (
    <article className="rw-tarjeta">
      <Link to={ruta(v)}>
        <div className="rw-foto">
          {v.fotos[0] ? <img src={achicar(v.fotos[0], 400)} alt="" loading="lazy" decoding="async" /> : <span>Foto a pedido</span>}
          {v.estado === 'reservado' && <b>Reservado</b>}
        </div>
        <h3><small>{v.marca}</small> {v.modelo}</h3>
        <p className="rw-mini">{[v.anio, kilometros(v), legible(v.tipo)].filter(Boolean).join(' · ')}</p>
        <p className="rw-precio">{formatoMonto(v.precio, v.moneda)}</p>
      </Link>
      <button
        type="button"
        className="rw-fav"
        aria-pressed={fav}
        aria-label={fav ? `Quitar ${v.modelo} de favoritos` : `Guardar ${v.modelo} en favoritos`}
        onClick={() => d.alternar(v.id)}
      >
        <Heart size={20} fill={fav ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
    </article>
  )
}

const Grilla = ({ lista, d }: { lista: VehiculoPublico[]; d: Datos }) => (
  <div className="rw-grilla">{lista.map((v) => <Tarjeta key={v.id} v={v} d={d} />)}</div>
)

/** Siluetas con la medida de las tarjetas, para que la página no salte cuando llega el catálogo. */
const Cargando = ({ cantidad = 8 }: { cantidad?: number }) => (
  <div className="rw-grilla" role="status" aria-label="Cargando vehículos">
    {Array.from({ length: cantidad }, (_, i) => <div key={i} className="rw-tarjeta rw-silueta" aria-hidden="true"><div className="rw-foto" /><i /><i /><i /></div>)}
  </div>
)

const Seccion = ({ titulo, enlace, children }: { titulo: string; enlace?: [string, string]; children: ReactNode }) => (
  <section className="rw-seccion">
    <header>
      <h2>{titulo}</h2>
      {enlace && <Link className="rw-enlace" to={enlace[0]}>{enlace[1]} <ArrowRight size={18} aria-hidden="true" /></Link>}
    </header>
    {children}
  </section>
)

function Inicio({ d }: { d: Datos }) {
  const { liviana, aliviada } = useLiviana()
  const usados = d.vehiculos.filter((v) => v.condicion === 'usado')
  const ordenados = [...usados.filter((v) => v.destacado), ...usados.filter((v) => !v.destacado)]
  // Las escenas ocupan la pantalla: solo autos con foto propia (las placas de «ingresando» son .png).
  const fotogenicos = ordenados.filter(
    (v) => v.fotos[0] && !/\.png($|\?)/i.test(v.fotos[0]) && !/moto|bici|scooter/i.test(`${v.tipo ?? ''} ${v.modelo}`)
  )
  const cortes = recortados(d.vehiculos)
  const contar = (de: (v: VehiculoPublico) => string | null, lista: VehiculoPublico[]) => {
    const n = new Map<string, number>()
    for (const v of lista) {
      const k = de(v)
      if (k) n.set(k, (n.get(k) ?? 0) + 1)
    }
    return [...n].sort((a, b) => b[1] - a[1])
  }
  const marcas = contar((v) => v.marca, d.vehiculos).slice(0, 8).map(([m]) => m)
  return (
    <div className="rp" data-liviana={liviana || undefined} data-aliviada={aliviada || undefined}>
      <Apertura
        liviana={liviana}
        aliviada={aliviada}
        auto={cortes[0] ?? fotogenicos[0]}
        ruta={ruta}
        marcas={marcas.length ? `${marcas.join(' · ')} ·` : 'San Juan ·'}
        cantidades={usados.length ? `${usados.length} usados en stock · ${d.vehiculos.length - usados.length} modelos 0 km ·` : 'Usados y 0 km ·'}
      />
      <Frase liviana={liviana} pie={contar((v) => v.tipo, usados).slice(0, 5).map(([t, n]) => <Link key={t} to={`/web/stock?tipo=${encodeURIComponent(t)}`}>{legible(t)} <span>{n}</span></Link>)}>
        *Usados* y 0 km de todas las marcas. Tomamos tu auto en *parte* *de* *pago.*
      </Frase>
      {fotogenicos.length > 0 && <Recorrido liviana={liviana} aliviada={aliviada} autos={fotogenicos.slice(0, 9)} ruta={ruta} total={usados.length} />}
      <Mitades liviana={liviana} autos={cortes} />
      <Taller liviana={liviana} auto={fotogenicos[2] ?? fotogenicos[0]} />
      {cortes.length > 0 && <Vitrina autos={cortes.slice(0, 12)} ruta={ruta} total={d.vehiculos.length - usados.length} />}
      <Abanico liviana={liviana} fotos={d.entregas.length >= 5 ? d.entregas.map((e) => e.foto) : fotogenicos.slice(3, 10).map((v) => v.fotos[0])} href={REDES[0][1]} />
    </div>
  )
}

function Listado({ d, condicion, titulo }: { d: Datos; condicion: 'usado' | '0km'; titulo: string }) {
  const [params, setParams] = useSearchParams()
  const [abiertos, setAbiertos] = useState(false)
  const base = useMemo(() => d.vehiculos.filter((v) => v.condicion === condicion), [d.vehiculos, condicion])
  const valor = (k: string) => params.get(k) ?? ''
  // Los filtros y cuántos se ven viven en la URL: se pueden compartir y sobreviven al volver de una ficha.
  const cantidad = Math.max(POR_PAGINA, Number(valor('ver')) || 0)
  const poner = (k: string, x: string) => {
    const p = new URLSearchParams(params)
    if (x) p.set(k, x)
    else p.delete(k)
    if (k !== 'ver') p.delete('ver')
    setParams(p, { replace: true })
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
  const etiquetas: Array<[string, string]> = [
    ['marca', valor('marca')], ['tipo', legible(valor('tipo')) ?? ''], ['anio', `Desde ${valor('anio')}`], ['km', `Hasta ${conPuntos('km')} km`],
    ['moneda', valor('moneda') === 'USD' ? 'En dólares' : 'En pesos'], ['hasta', `Hasta ${valor('moneda') === 'USD' ? 'USD' : '$'} ${conPuntos('hasta')}`]
  ]
  const puestos = etiquetas.filter(([k]) => valor(k))
  const limpiar = () => setParams({}, { replace: true })
  const cuantos = `${lista.length} ${lista.length === 1 ? 'vehículo' : 'vehículos'}`
  const campos = (
    <>
      <label>Marca
        <select value={valor('marca')} onChange={(e) => poner('marca', e.target.value)}>
          <option value="">Todas</option>
          {unicos('marca').map((m) => <option key={m}>{m}</option>)}
        </select>
      </label>
      {unicos('tipo').length > 1 && (
        <label>Tipo
          <select value={valor('tipo')} onChange={(e) => poner('tipo', e.target.value)}>
            <option value="">Todos</option>
            {unicos('tipo').map((m) => <option key={m} value={m}>{legible(m)}</option>)}
          </select>
        </label>
      )}
      {usado && <label>Año desde<input inputMode="numeric" placeholder="2015" value={valor('anio')} onChange={(e) => poner('anio', digitos(e.target.value, 4))} /></label>}
      {usado && <label>Km hasta<input inputMode="numeric" placeholder="100.000" value={conPuntos('km')} onChange={(e) => poner('km', digitos(e.target.value, 7))} /></label>}
      <label>Moneda
        <select value={valor('moneda')} onChange={(e) => poner('moneda', e.target.value)}>
          <option value="">Todas</option><option value="ARS">Pesos</option><option value="USD">Dólares</option>
        </select>
      </label>
      <label>Precio hasta
        <input inputMode="numeric" placeholder={valor('moneda') === 'USD' ? 'USD' : '$'} value={conPuntos('hasta')} onChange={(e) => poner('hasta', digitos(e.target.value, 11))} />
      </label>
    </>
  )
  return (
    <section className="rw-seccion rw-listado">
      <h1>{titulo}</h1>
      <div className="rw-buscador">
        <label>
          <Search size={20} aria-hidden="true" />
          <input type="search" enterKeyHint="search" aria-label="Buscar" placeholder="Marca, modelo o año" value={valor('q')} onChange={(e) => poner('q', e.target.value)} />
        </label>
        <button type="button" className="rw-btn rw-solo-movil" aria-haspopup="dialog" onClick={() => setAbiertos(true)}>
          <SlidersHorizontal size={20} aria-hidden="true" /> Filtros{puestos.length > 0 && <b>{puestos.length}</b>}
        </button>
      </div>
      <div className="rw-filtros rw-solo-ancho">{campos}</div>
      {abiertos && (
        <Dialogo etiqueta="Filtros" clase="rw-hoja" onCerrar={() => setAbiertos(false)}>
          <header><h2>Filtros</h2><BotonCerrar onClick={() => setAbiertos(false)} /></header>
          <div className="rw-filtros">{campos}</div>
          <footer>
            <button type="button" className="rw-btn" disabled={!puestos.length && !valor('q')} onClick={limpiar}>Limpiar</button>
            <button type="button" className="rw-btn rw-btn--azul" onClick={() => setAbiertos(false)}>Ver {cuantos}</button>
          </footer>
        </Dialogo>
      )}
      <div className="rw-resultados">
        <p role="status">{d.cargando ? 'Cargando…' : cuantos}</p>
        {puestos.map(([k, t]) => (
          <button key={k} type="button" className="rw-puesto" aria-label={`Quitar filtro: ${t}`} onClick={() => poner(k, '')}>{t}<X size={16} aria-hidden="true" /></button>
        ))}
        {puestos.length > 1 && <button type="button" className="rw-limpiar" onClick={limpiar}>Limpiar todo</button>}
        <select aria-label="Ordenar" value={valor('orden')} onChange={(e) => poner('orden', e.target.value)}>
          <option value="">Más recientes</option><option value="precio_asc">Menor precio</option><option value="precio_desc">Mayor precio</option>
          {usado && <option value="km_asc">Menos km</option>}
        </select>
      </div>
      {d.cargando ? <Cargando /> : lista.length ? <Grilla lista={lista.slice(0, cantidad)} d={d} /> : !d.error && (
        <div className="rw-vacio">
          <h2>No tenemos uno así en este momento</h2>
          <p>Contanos qué buscás y te escribimos cuando entre.</p>
          <div className="rw-botones">
            <a className="rw-btn rw-btn--wa" href={wa(`Hola, busco ${valor('q') || 'un auto'}. ¿Me avisan si entra alguno?`)} target="_blank" rel="noreferrer"><IconoWhatsApp /> Avisame cuando entre</a>
            <button type="button" className="rw-btn" onClick={limpiar}>Quitar los filtros</button>
          </div>
        </div>
      )}
      {lista.length > cantidad && (
        <div className="rw-mas">
          <p>Viste {cantidad} de {lista.length}</p>
          <button type="button" className="rw-btn" onClick={() => poner('ver', String(cantidad + POR_PAGINA))}>Ver más</button>
        </div>
      )}
    </section>
  )
}

function Ficha({ d }: { d: Datos }) {
  const { id } = useParams()
  const v = d.vehiculos.find((x) => x.id === id)
  if (d.cargando) return <section className="rw-ficha" role="status" aria-label="Cargando vehículo"><div className="rw-galeria rw-silueta" /></section>
  if (!v)
    return (
      <div className="rw-vacio">
        <h1>Este vehículo ya no está publicado</h1>
        <p>Puede que se haya vendido. Mirá los que tenemos disponibles.</p>
        <Link className="rw-btn rw-btn--azul" to="/web/stock">Ver el stock</Link>
      </div>
    )
  return <FichaVehiculo key={v.id} v={v} d={d} />
}

function FichaVehiculo({ v, d }: { v: VehiculoPublico; d: Datos }) {
  const pista = useRef<HTMLDivElement>(null)
  const [foto, setFoto] = useState(0)
  const [ampliada, setAmpliada] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const nombre = nombreVehiculo(v)
  useEffect(() => {
    document.title = `${nombre} | Rubia Motors`
  }, [nombre])
  // La galería sigue en la foto que quedó en el visor. Recién cuando se cerró: al devolver el foco la corre.
  const cerrarVisor = (i: number) => {
    setAmpliada(false)
    window.setTimeout(() => {
      irAFoto(pista.current, i, false)
      ;(pista.current?.children[i] as HTMLElement | undefined)?.focus({ preventScroll: true })
    })
  }
  const compartir = async () => {
    try {
      if (navigator.share) return await navigator.share({ title: nombre, url: window.location.href })
      await navigator.clipboard.writeText(window.location.href)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2500)
    } catch {
      // Cerró el menú de compartir o el navegador no deja copiar.
    }
  }
  const similares = d.vehiculos
    .filter((x) => x.id !== v.id && x.condicion === v.condicion && x.fotos.length && (v.tipo ? x.tipo === v.tipo : x.marca === v.marca))
    .slice(0, 4)
  const datos: Array<[string, string | number | null]> = [
    ['Año', v.anio], ['Kilómetros', v.km ? v.km.toLocaleString('es-AR') : null], ['Condición', v.condicion === '0km' ? '0 km' : 'Usado'],
    ['Tipo', legible(v.tipo)], ['Color', legible(v.color)], ['Combustible', legible(v.combustible)], ['Transmisión', legible(v.transmision)]
  ]
  const fav = d.favoritos.includes(v.id)
  const precio = formatoMonto(v.precio, v.moneda)
  const [rutaLista, nombreLista] = v.condicion === '0km' ? ['/web/0km', 'Catálogo de 0 km'] : ['/web/stock', 'Vehículos en stock']
  return (
    <>
      <nav className="rw-migas" aria-label="Estás en"><Link to={rutaLista}>{nombreLista}</Link><span aria-hidden="true">/</span><span>{v.marca} {v.modelo}</span></nav>
      <section className="rw-ficha">
        <div>
          {v.fotos.length ? (
            <Galeria fotos={v.fotos} nombre={nombre} indice={foto} onIndice={setFoto} pista={pista} onAmpliar={() => setAmpliada(true)} />
          ) : <div className="rw-foto rw-galeria"><span>Pedinos las fotos por WhatsApp</span></div>}
          {v.fotos.length > 1 && (
            <div className="rw-miniaturas">
              {v.fotos.map((f, i) => (
                <button key={f} type="button" aria-label={`Ver foto ${i + 1}`} aria-current={i === foto} onClick={() => irAFoto(pista.current, i)}>
                  <img src={achicar(f, 120)} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="rw-ficha-datos">
          <h1><small>{v.marca}</small> {v.modelo}</h1>
          <p className="rw-precio">{precio}</p>
          {v.estado === 'reservado' && <p className="rw-aviso">Está reservado. Escribinos y te avisamos si se libera.</p>}
          <dl>{datos.filter(([, x]) => x).map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>
          {v.descripcion && <p className="rw-descripcion">{v.descripcion}</p>}
          <div className="rw-botones">
            <a className="rw-btn rw-btn--wa" href={wa(textoConsulta(v))} target="_blank" rel="noreferrer"><IconoWhatsApp /> Consultar por WhatsApp</a>
            <button type="button" className="rw-btn" aria-pressed={fav} onClick={() => d.alternar(v.id)}>
              <Heart size={20} fill={fav ? 'currentColor' : 'none'} aria-hidden="true" /> {fav ? 'Guardado' : 'Guardar'}
            </button>
            <button type="button" className="rw-btn" onClick={compartir}><Share2 size={20} aria-hidden="true" /> <span role="status">{copiado ? 'Link copiado' : 'Compartir'}</span></button>
          </div>
          <FormConsulta vehiculo={v} />
        </div>
      </section>
      {similares.length > 0 && <Seccion titulo="Parecidos"><Grilla lista={similares} d={d} /></Seccion>}
      <div className="rw-fija">
        <p><span>{v.marca} {v.modelo}</span><b>{precio}</b></p>
        <a className="rw-btn rw-btn--wa" href={wa(textoConsulta(v))} target="_blank" rel="noreferrer"><IconoWhatsApp /> Consultar</a>
      </div>
      {ampliada && (
        <Visor fotos={v.fotos} nombre={nombre} inicial={foto} onCerrar={cerrarVisor} />
      )}
    </>
  )
}

function Favoritos({ d }: { d: Datos }) {
  const lista = d.vehiculos.filter((v) => d.favoritos.includes(v.id))
  return (
    <section className="rw-seccion">
      <header><h1>Favoritos</h1></header>
      {d.cargando ? <Cargando cantidad={4} /> : lista.length ? <Grilla lista={lista} d={d} /> : !d.error && (
        <div className="rw-vacio">
          <h2>Todavía no guardaste ninguno</h2>
          <p>Tocá el corazón de un auto para guardarlo acá.</p>
          <Link className="rw-btn rw-btn--azul" to="/web/stock">Ver el stock</Link>
        </div>
      )}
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
              <div className="rw-foto"><img src={achicar(e.foto, 400)} alt={`Entrega de ${e.vehiculo}`} loading="lazy" decoding="async" /></div>
              <figcaption><h3>{e.vehiculo}</h3><p className="rw-mini">{formatoFecha(e.fecha)}</p></figcaption>
            </figure>
          ))}
        </div>
      ) : d.cargando ? <Cargando cantidad={4} /> : <p className="rw-vacio">Pronto vas a ver acá las entregas.</p>}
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

/** numerico: el valor es el máximo de cifras; con más de 4 se muestran los puntos de miles. */
type PropsCampo = { label: string; name: string; tipo?: string; requerido?: boolean; auto?: string; numerico?: number; ancho?: boolean }
const Campo = ({ label, name, tipo = 'text', requerido, auto, numerico, ancho }: PropsCampo) => (
  <label className={ancho ? 'rw-ancho' : undefined}>
    {label}
    <input
      name={name} type={tipo} required={requerido} autoComplete={auto} inputMode={numerico ? 'numeric' : undefined} maxLength={120}
      onInput={numerico ? (e) => {
        const x = e.currentTarget.value.replace(/\D/g, '').slice(0, numerico)
        e.currentTarget.value = x && numerico > 4 ? Number(x).toLocaleString('es-AR') : x
      } : undefined}
    />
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
      <Campo label="Email (opcional)" name="email" tipo="email" auto="email" ancho />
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
        <p>Pasá por el salón a ver los autos, o escribinos y te respondemos.</p>
        <DatosContacto />
        <div className="rw-botones">
          <a className="rw-btn rw-btn--wa" href={WA_GENERAL} target="_blank" rel="noreferrer"><IconoWhatsApp /> Escribir por WhatsApp</a>
          <a className="rw-btn" href={MAPA} target="_blank" rel="noreferrer"><MapPin size={20} aria-hidden="true" /> Cómo llegar</a>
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
        <p>Lo vendemos por vos o lo tomamos como parte de pago.</p>
        <ol className="rw-pasos">
          <li><b>Completás los datos</b><span>De tu auto y un teléfono para ubicarte.</span></li>
          <li><b>Coordinamos la tasación</b><span>Te contactamos para ver el auto.</span></li>
          <li><b>Elegís qué hacer</b><span>Venderlo o entregarlo por otro.</span></li>
        </ol>
      </div>
      {estado === 'listo' ? <p className="rw-gracias" role="status">Recibimos los datos de tu auto. Te contactamos para coordinar la tasación.</p> : (
        <form className="rw-form" onSubmit={onSubmit}>
          <h2>Tu auto</h2>
          <Campo label="Marca" name="marca" requerido />
          <Campo label="Modelo y versión" name="modelo" requerido />
          <Campo label="Año" name="anio" requerido numerico={4} />
          <Campo label="Kilómetros" name="km" requerido numerico={7} />
          <label>Moneda<select name="moneda"><option value="ARS">Pesos</option><option value="USD">Dólares</option></select></label>
          <Campo label="Precio que pedís" name="precio" requerido numerico={11} />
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
