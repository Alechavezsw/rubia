import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { preload } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Search } from 'lucide-react'
import { sinMovimiento } from '../../../animaciones/motor'
import { formatoMonto, nombreVehiculo } from '../logica'
import type { VehiculoPublico } from '../tipos'
import { calcar, mancha, tamanio, useAvance, useRastro, useVelocidad } from './escena'
import { foto } from './liviano'
import './portada.css'

/**
 * Escenas de la portada, con los autos del catálogo.
 *
 * RECORTES: fotos de 0 km sobre blanco liso, revisadas a ojo (el servidor de imágenes no deja leer los píxeles para
 * detectarlo solo). La primera que siga en el catálogo abre la portada. Si una foto cambia de nombre, deja de usarse.
 */
const RECORTES = [
  '1781615581.png', '1786376352.jpg', '1774647642.jpg', '1776273841.jpg', '1774616261.webp', '1776273358.jpg', '1775853318.png',
  '1776273539.jpg', '1784762116.webp', '1789769758.png', '1776266208.png', '1782237350.jpg', '1794572801.png'
]
const fotoApertura = (url: string) => foto(url, Math.min(1200, window.innerWidth))
/** La foto que abre la portada se pide ya, sin esperar a que responda el catálogo. */
export const adelantarFoto = () =>
  preload(fotoApertura(`https://gestion.rubiamotors.com/images/catalogo/${RECORTES[0]}`), { as: 'image', fetchPriority: 'high' })

/** Mira hacia la derecha: es el que entra desde la izquierda en la escena de dos mitades. */
const MIRA_DERECHA = '1794572801.png'
const archivo = (v: VehiculoPublico) => v.fotos[0]?.split('/').pop() ?? ''

export function recortados(vehiculos: VehiculoPublico[]): VehiculoPublico[] {
  const por = new Map(vehiculos.filter((v) => v.condicion === '0km').map((v) => [archivo(v), v]))
  return RECORTES.flatMap((f) => por.get(f) ?? [])
}

type Ruta = (v: VehiculoPublico) => string
const precio = (v: VehiculoPublico) => formatoMonto(v.precio, v.moneda)
/** «TITANO RANCH 2.2 TD AWD AT8» → «TITANO RANCH»: el nombre sin la ficha técnica. */
const corto = (v: VehiculoPublico) => v.modelo.split(/\s(?=\d\.\d|GS\b|T\d{3}|HIGH|\dWD)/)[0]

/** Título en dos voces: palo seco y serif. */
export const Titulo = ({ sans, serif }: { sans: string; serif: string }) => <h2 className="rp-titulo">{sans} <em>{serif}</em></h2>

const Marquesina = ({ children, inversa }: { children: string; inversa?: boolean }) => (
  <p data-cinta data-inversa={inversa || undefined}><span>{children}&nbsp;</span><span>{children}&nbsp;</span></p>
)

/** El auto al centro; el puntero abre ventanas a su plano. Al bajar se achica sobre los carteles y se dibuja la estrella. */
export function Apertura({ auto, ruta, marcas, cantidades, liviana, aliviada }: { auto?: VehiculoPublico; ruta: Ruta; marcas: string; cantidades: string; liviana: boolean; aliviada: boolean }) {
  const navigate = useNavigate()
  const [texto, setTexto] = useState('')
  const escena = useRef<HTMLElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const imagen = useRef<HTMLImageElement>(null)
  const largada = useRef(0)
  const llego = useRef(false)

  useVelocidad(escena, !liviana && !aliviada)
  useAvance(escena, {
    activo: !liviana,
    alAvanzar: (p, el) => {
      // Los carteles están tapados por el panel hasta que empieza a achicarse: recién ahí corren.
      el.toggleAttribute('data-corre', p > 0.05 && p < 1)
      el.toggleAttribute('data-oscuro', p > 0.24)
      el.toggleAttribute('data-pasada', p > 0.12)
    }
  })
  useRastro(lienzo, {
    radio: 105,
    vida: 2400,
    solo: llego,
    activo: !liviana && !aliviada,
    dibujar: ({ ctx, ancho, alto, ahora, puntos }) => {
      const img = imagen.current
      ctx.fillStyle = '#f5f6fa'
      ctx.fillRect(0, 0, ancho, alto)
      lienzo.current?.parentElement?.setAttribute('data-listo', '')
      if (!img?.complete || !img.naturalWidth) return false
      for (const [escala, color] of [[2, '#eceef6'], [1.5, '#dfe3f0']] as const) {
        ctx.fillStyle = color
        for (const p of puntos) mancha(ctx, p.x, p.y, tamanio(p, ahora, 2400) * escala, p.giro + escala)
      }
      // Entra a fondo desde la derecha, con estela, y frena en su lugar.
      largada.current ||= ahora
      const t = sinMovimiento() ? 1 : Math.min(1, (ahora - largada.current) / 850)
      llego.current = t === 1
      const falta = (1 - t) ** 4
      const impulso = (1 - t) ** 2
      ctx.globalCompositeOperation = 'multiply'
      if (t < 1) {
        ctx.fillStyle = '#d3212f'
        for (let i = 0; i < 9; i++) {
          ctx.globalAlpha = impulso * 0.8
          ctx.fillRect(ancho * (0.62 + falta + (i % 3) * 0.05), alto * (0.46 + i * 0.04), ancho * impulso * (0.5 + (i % 4) * 0.2), i % 2 ? 2 : 5)
        }
        for (let k = 5; k > 0; k--) {
          ctx.save()
          ctx.globalAlpha = 0.16 * impulso
          ctx.translate(ancho * (falta + k * 0.045 * impulso), 0)
          calcar(ctx, img)
          ctx.restore()
        }
        ctx.globalAlpha = 1
      }
      ctx.save()
      ctx.translate(ancho * falta, 0)
      calcar(ctx, img)
      ctx.restore()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = '#000'
      for (const p of puntos) mancha(ctx, p.x, p.y, tamanio(p, ahora, 2400), p.giro)
      return t < 1
    }
  })
  const buscar = (e: FormEvent) => {
    e.preventDefault()
    navigate(`/web/stock?q=${encodeURIComponent(texto.trim())}`)
  }
  return (
    <section ref={escena} className="rp-apertura">
      {!liviana && <svg className="rp-filtro" aria-hidden="true">
        <filter id="rp-lineas" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feGaussianBlur stdDeviation="0.8" />
          <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  6 6 6 0 -.3" />
        </filter>
      </svg>}
      <div className="rp-fija">
        <div className="rp-carteles" aria-hidden="true">
          <Marquesina>{marcas}</Marquesina>
          <Marquesina inversa>{cantidades}</Marquesina>
        </div>
        <div className="rp-panel">
          {auto && <img ref={imagen} src={fotoApertura(auto.fotos[0])} alt="" decoding="async" fetchPriority="high" />}
          {!liviana && <canvas ref={lienzo} aria-hidden="true" />}
          <i className="rp-curvas" />
        </div>
        <svg className="rp-estrella" viewBox="0 0 620 330" aria-hidden="true">
          <path pathLength="1" d="M262 118 L196 116 L170 14 L118 116 L18 112 L84 186 L22 312 L150 226 Q300 150 606 168 Q330 186 214 300" />
        </svg>
        <div className="rp-frente">
          <h1>Tu próximo auto <em>está en San Juan</em></h1>
          <form onSubmit={buscar} role="search">
            <input type="search" enterKeyHint="search" aria-label="Buscar por marca, modelo o año" placeholder="Marca, modelo o año" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <button className="rp-boton" aria-label="Buscar"><Search size={20} aria-hidden="true" /></button>
          </form>
          {auto && (
            <Link className="rp-chapa" to={ruta(auto)}>
              <small>{auto.marca}</small>
              <b>{corto(auto)}</b>
              <span>{precio(auto)}</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}

/** Frase grande que se enciende palabra por palabra. Entre asteriscos, lo que va en serif. */
export function Frase({ children, pie, liviana }: { children: string; pie: ReactNode; liviana: boolean }) {
  const ref = useRef<HTMLElement>(null)
  useAvance(ref, { paso: true, activo: !liviana })
  const palabras = children.split(' ')
  return (
    <section ref={ref} className="rp-frase" data-oscuro>
      <i className="rp-curvas" />
      <p>
        {palabras.map((w, i) => {
          const t = w.replace(/\*/g, '')
          return <span key={i} style={{ '--i': ((i / palabras.length) * 0.85).toFixed(3) } as CSSProperties}>{t === w ? t : <em>{t}</em>} </span>
        })}
      </p>
      <div>{pie}</div>
    </section>
  )
}

/** Los usados pasan de costado mientras se baja; el fondo va de azul a papel. En celular se desliza con el dedo. */
export function Recorrido({ autos, ruta, total, liviana, aliviada }: { autos: VehiculoPublico[]; ruta: Ruta; total: number; liviana: boolean; aliviada: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const carril = useRef<HTMLDivElement>(null)
  useAvance(ref, { activo: !liviana, alAvanzar: (p, el) => el.toggleAttribute('data-oscuro', p < 0.5) })
  useVelocidad(ref, !liviana && !aliviada)
  useEffect(() => {
    const c = carril.current
    if (!c) return
    let pedido = 0
    const medir = () => ref.current?.style.setProperty('--largo', `${Math.max(0, c.scrollWidth - window.innerWidth)}px`)
    // En el cuadro siguiente: cambia el alto de la sección, que también se está midiendo.
    const tam = new ResizeObserver(() => {
      cancelAnimationFrame(pedido)
      pedido = requestAnimationFrame(medir)
    })
    tam.observe(c)
    for (const h of c.children) tam.observe(h)
    return () => {
      cancelAnimationFrame(pedido)
      tam.disconnect()
    }
  }, [autos.length])
  /** Con el teclado, la página baja hasta donde el auto enfocado queda a la vista. */
  const enfocar = (el: HTMLElement) => {
    const s = ref.current!
    const largo = parseFloat(s.style.getPropertyValue('--largo'))
    if (!largo || !el.matches(':focus-visible') || s.offsetHeight < window.innerHeight * 1.5) return
    const x = Math.min(largo, Math.max(0, el.offsetLeft + el.offsetWidth / 2 - window.innerWidth / 2))
    // La página baja menos de lo que corre el carril: se convierte.
    window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY + (x * (s.offsetHeight - window.innerHeight)) / largo })
  }
  return (
    <section ref={ref} className="rp-recorrido" data-oscuro>
      <div className="rp-fija">
        <i className="rp-curvas" />
        <i className="rp-rafaga" />
        <div ref={carril} className="rp-carril">
          <header><Titulo sans="Recién" serif="llegados" /></header>
          {autos.map((v) => (
            <Link key={v.id} to={ruta(v)} onFocus={(e) => enfocar(e.currentTarget)}>
              <small>{nombreVehiculo(v)}</small>
              <span><img src={foto(v.fotos[0], window.innerWidth > 860 ? 640 : 300)} alt="" loading="lazy" decoding="async" /></span>
              <b>{precio(v)}</b>
            </Link>
          ))}
          <Link className="rp-todos" to="/web/stock" onFocus={(e) => enfocar(e.currentTarget)}>
            <Titulo sans={`Ver los ${total}`} serif="en stock" />
            <span className="rp-boton"><ArrowRight size={22} aria-hidden="true" /></span>
          </Link>
        </div>
      </div>
    </section>
  )
}

/** Dos caminos enfrentados, cada uno con su auto entrando desde el borde. */
export function Mitades({ autos, liviana }: { autos: VehiculoPublico[]; liviana: boolean }) {
  const ref = useRef<HTMLElement>(null)
  useAvance(ref, { paso: true, activo: !liviana })
  const izq = autos.find((v) => archivo(v) === MIRA_DERECHA)
  const der = autos.find((v, i) => i > 0 && v !== izq)
  return (
    <section ref={ref} className="rp-mitades">
      <i className="rp-curvas" />
      <Link to="/web/vende">
        {izq && <img src={foto(izq.fotos[0], window.innerWidth > 860 ? 700 : 400)} alt="" loading="lazy" decoding="async" />}
        <div>
          <Titulo sans="Vendé" serif="tu usado" />
          <p>Contanos qué auto tenés y te pasamos una tasación.</p>
          <span className="rp-boton"><ArrowRight size={20} aria-hidden="true" /></span>
        </div>
      </Link>
      <Link to="/web/0km">
        {der && <img src={foto(der.fotos[0], window.innerWidth > 860 ? 700 : 400)} alt="" loading="lazy" decoding="async" />}
        <div>
          <Titulo sans="Estrená" serif="un 0 km" />
          <p>Mirá los modelos del catálogo y consultanos por el tuyo.</p>
          <span className="rp-boton"><ArrowRight size={20} aria-hidden="true" /></span>
        </div>
      </Link>
    </section>
  )
}

/** Vitrina de 0 km: fichas con muesca, en columnas corridas. */
export function Vitrina({ autos, ruta, total }: { autos: VehiculoPublico[]; ruta: Ruta; total: number }) {
  return (
    <section className="rp-vitrina" data-oscuro>
      <header>
        <Titulo sans="0 km" serif="del catálogo" />
        <p>{total} modelos de todas las marcas.</p>
      </header>
      <ul>
        {autos.map((v) => (
          <li key={v.id}>
            <Link to={ruta(v)} aria-label={`${nombreVehiculo(v)}, ${precio(v)}`}>
              <span><img src={foto(v.fotos[0], window.innerWidth > 860 ? 320 : 180)} alt="" loading="lazy" decoding="async" /></span>
              <small>{corto(v)} <b>{precio(v)}</b></small>
            </Link>
          </li>
        ))}
      </ul>
      <Link className="rp-boton" to="/web/0km">Ver el catálogo completo <ArrowRight size={18} aria-hidden="true" /></Link>
    </section>
  )
}

/** Fotos en abanico, camino a Instagram. */
export function Abanico({ fotos, href, liviana }: { fotos: string[]; href: string; liviana: boolean }) {
  const ref = useRef<HTMLElement>(null)
  useAvance(ref, { paso: true, activo: !liviana })
  return (
    <section ref={ref} className="rp-abanico">
      <i className="rp-curvas" />
      <a href={href} target="_blank" rel="noreferrer">
        <Titulo sans="Seguinos" serif="en Instagram" />
        <div aria-hidden="true">
          {fotos.slice(0, 7).map((f, i, t) => <img key={f} src={foto(f, 480)} alt="" loading="lazy" decoding="async" style={{ '--n': i - (t.length - 1) / 2, zIndex: 9 - Math.abs(Math.round(i - (t.length - 1) / 2)) } as CSSProperties} />)}
        </div>
      </a>
    </section>
  )
}

/** Polvo de ruta, dibujado una vez por tamaño. */
function polvo(ancho: number, alto: number): HTMLCanvasElement {
  const cv = document.createElement('canvas')
  cv.width = Math.max(1, Math.round(ancho))
  cv.height = Math.max(1, Math.round(alto))
  const c = cv.getContext('2d')!
  c.fillStyle = 'rgba(158, 138, 112, .8)'
  c.fillRect(0, 0, ancho, alto)
  const tonos = ['rgba(120, 101, 78, .3)', 'rgba(196, 178, 150, .3)', 'rgba(94, 78, 60, .24)']
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * ancho
    const y = Math.random() * alto
    const r = 60 + Math.random() * 180
    const nube = c.createRadialGradient(x, y, 0, x, y, r)
    nube.addColorStop(0, tonos[i % 3])
    nube.addColorStop(1, 'rgba(158, 138, 112, 0)')
    c.fillStyle = nube
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  for (let i = 0; i < 5000; i++) {
    c.fillStyle = tonos[i % 3]
    const s = 0.6 + Math.random() * 1.8
    c.fillRect(Math.random() * ancho, Math.random() * alto, s, s)
  }
  return cv
}

/** El taller: un auto con polvo que se limpia pasando el mouse o el dedo. */
export function Taller({ auto, liviana }: { auto?: VehiculoPublico; liviana: boolean }) {
  const lienzo = useRef<HTMLCanvasElement>(null)
  const capa = useRef<HTMLCanvasElement | null>(null)
  const [tocado, setTocado] = useState(false)
  const quieto = liviana
  useRastro(lienzo, {
    radio: 80,
    vida: 20_000,
    activo: !liviana,
    dibujar: ({ ctx, ancho, alto, ahora, puntos }) => {
      if (quieto || !ancho || !alto) return false
      if (capa.current?.width !== Math.round(ancho) || capa.current.height !== Math.round(alto)) capa.current = polvo(ancho, alto)
      ctx.drawImage(capa.current, 0, 0, ancho, alto)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = '#000'
      // Una pasada de entrada ya deja ver el auto y muestra qué se puede hacer.
      for (let i = 0; i < 26; i++) mancha(ctx, ancho * (0.42 + i * 0.013), alto * (0.72 - i * 0.014 + Math.sin(i / 2) * 0.03), Math.min(ancho, alto) * 0.1, i)
      for (const p of puntos) mancha(ctx, p.x, p.y, tamanio(p, ahora, 20_000), p.giro)
      return false
    }
  })
  useEffect(() => {
    const zona = lienzo.current?.parentElement
    const marcar = () => setTocado(true)
    zona?.addEventListener('pointermove', marcar, { once: true })
    return () => zona?.removeEventListener('pointermove', marcar)
  }, [])
  return (
    <section className="rp-taller" data-oscuro>
      <div className="rp-lavado">
        {auto && <img src={foto(auto.fotos[0], window.innerWidth > 860 ? window.innerWidth : 600)} alt="" loading="lazy" decoding="async" />}
        {!liviana && <canvas ref={lienzo} aria-hidden="true" />}
        {!quieto && auto && <p data-tocado={tocado || undefined} aria-hidden="true">Limpialo vos</p>}
      </div>
      <Link to="/web/taller">
        <Titulo sans="Traelo" serif="al taller" />
        <p>Pedí turno online y seguí la reparación desde el celular.</p>
        <span>Pedir turno <ArrowRight size={20} aria-hidden="true" /></span>
      </Link>
    </section>
  )
}

/** La barra se adapta a la escena que tiene debajo, y esconde el logo mientras se baja. */
export function useBarra(activa: boolean): { oscura: boolean; baja: boolean } {
  const [oscura, setOscura] = useState(false)
  const [baja, setBaja] = useState(false)
  useEffect(() => {
    if (!activa) return
    let pedido = 0
    let antes = window.scrollY
    const mirar = () => {
      pedido = 0
      setOscura([...document.querySelectorAll('[data-oscuro]')].some((e) => {
        const c = e.getBoundingClientRect()
        return c.top <= 40 && c.bottom > 40
      }))
      const y = window.scrollY
      if (y < 200) setBaja(false)
      else if (Math.abs(y - antes) > 6) setBaja(y > antes)
      antes = y
    }
    const pedir = () => {
      // Un cuadro después, cuando las escenas ya avisaron si están oscuras.
      pedido ||= requestAnimationFrame(() => {
        pedido = requestAnimationFrame(mirar)
      })
    }
    pedir()
    window.addEventListener('scroll', pedir, { passive: true })
    return () => {
      cancelAnimationFrame(pedido)
      window.removeEventListener('scroll', pedir)
      setOscura(false)
      setBaja(false)
    }
  }, [activa])
  return { oscura, baja }
}
