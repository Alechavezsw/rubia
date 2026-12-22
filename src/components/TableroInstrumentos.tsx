import { useLayoutEffect, useRef } from 'react'
import { animate, stagger } from 'animejs'
import { sinMovimiento } from '../animaciones/motor'
import { HeaderNavGlyph, type HeaderGlyphId } from './HeaderNavGlyph'
import './TableroInstrumentos.css'

export type Instrumento = {
  id: string
  label: string
  /** Texto chico debajo del nombre en los relojes grandes. */
  detalle?: string
  glyph: HeaderGlyphId
  /** Color de la zona marcada del reloj y de la luz de la tecla. */
  color: string
  atajo?: string
  title: string
  /** Dónde queda la aguja, de 0 (mínimo) a 1 (máximo). Es decorativo. */
  nivel: number
  onClick: () => void
}

/** La escala del reloj va de -120° a +120°: abierta abajo, como en un tablero de auto. */
const GIRO = 120
const anguloDe = (nivel: number) => -GIRO + 2 * GIRO * Math.min(1, Math.max(0, nivel))

/** Rayitas de la escala: cada décima, las enteras más largas. */
function Escala({ grande }: { grande: boolean }) {
  const marcas = grande ? 21 : 11
  return (
    <g className="ti-escala">
      {Array.from({ length: marcas }, (_, i) => {
        const angulo = -GIRO + (2 * GIRO * i) / (marcas - 1)
        const larga = grande ? i % 2 === 0 : true
        return (
          <line
            key={i}
            x1="50"
            y1={larga ? 13 : 15.5}
            x2="50"
            y2="19.5"
            transform={`rotate(${angulo} 50 52)`}
            className={larga ? 'ti-marca ti-marca--larga' : 'ti-marca'}
          />
        )
      })}
    </g>
  )
}

/** Arco de la escala, de `desde` a `hasta` (en grados, 0 = arriba). */
function arco(desde: number, hasta: number, radio = 40) {
  const punto = (a: number) => {
    const rad = ((a - 90) * Math.PI) / 180
    return `${50 + radio * Math.cos(rad)} ${52 + radio * Math.sin(rad)}`
  }
  const grande = hasta - desde > 180 ? 1 : 0
  return `M ${punto(desde)} A ${radio} ${radio} 0 ${grande} 1 ${punto(hasta)}`
}

function Reloj({ item, grande }: { item: Instrumento; grande: boolean }) {
  const aguja = useRef<SVGGElement>(null)
  const reposo = anguloDe(item.nivel)
  // Al pasar el mouse (o llegar con el teclado) la aguja sube casi al máximo, como al acelerar,
  // y al salir vuelve a su lugar con un rebote corto.
  const acelerar = () => {
    if (!aguja.current || sinMovimiento()) return
    animate(aguja.current, { rotate: GIRO - 10, duration: 520, ease: 'outBack(1.7)' })
  }
  const soltar = () => {
    if (!aguja.current || sinMovimiento()) return
    animate(aguja.current, { rotate: reposo, duration: 900, ease: 'outElastic(1, .55)' })
  }
  return (
    <button
      type="button"
      className={`ti-reloj${grande ? ' ti-reloj--grande' : ''}`}
      onClick={item.onClick}
      onPointerEnter={acelerar}
      onPointerLeave={soltar}
      onFocus={acelerar}
      onBlur={soltar}
      title={item.title}
      style={{ ['--ti-color' as string]: item.color }}
    >
      <span className="ti-esfera">
        <svg viewBox="0 0 100 100" aria-hidden focusable="false">
          <circle className="ti-bisel" cx="50" cy="52" r="47" />
          <path className="ti-pista" d={arco(-GIRO, GIRO)} />
          {/* Zona marcada: el último tercio de la escala, como la zona roja de un cuentavueltas. */}
          <path className="ti-zona" d={arco(GIRO / 3, GIRO)} />
          <Escala grande={grande} />
          <g ref={aguja} className="ti-aguja" style={{ transform: `rotate(${reposo}deg)` }}>
            <path d="M48.6 54 L50 17 L51.4 54 Z" />
          </g>
          <circle className="ti-eje" cx="50" cy="52" r={grande ? 5 : 6} />
        </svg>
        <span className="ti-icono" aria-hidden>
          <HeaderNavGlyph id={item.glyph} size={grande ? 18 : 13} />
        </span>
        {item.atajo && (
          <kbd className="ti-luz" aria-hidden>
            {item.atajo.toUpperCase()}
          </kbd>
        )}
      </span>
      <span className="ti-nombre">
        {item.label}
        {grande && item.detalle && <small>{item.detalle}</small>}
      </span>
    </button>
  )
}

/**
 * Accesos rápidos como el tablero de un auto: los principales son relojes grandes a los costados
 * y el resto, relojes chicos en el medio. Al entrar a la pantalla las agujas hacen el barrido de
 * encendido (van al máximo y vuelven a su lugar) y se encienden las luces de las teclas.
 */
export function TableroInstrumentos({
  principales,
  secundarios
}: {
  principales: Instrumento[]
  secundarios: Instrumento[]
}) {
  const raiz = useRef<HTMLDivElement>(null)
  const izquierda = principales.slice(0, 1)
  const derecha = principales.slice(1)

  // Antes de pintar: las agujas arrancan en cero y no se ven un instante en su lugar.
  useLayoutEffect(() => {
    const el = raiz.current
    if (!el || sinMovimiento()) return
    const relojes = [...el.querySelectorAll<HTMLElement>('.ti-reloj')]
    const agujas = relojes.map((r) => r.querySelector<SVGGElement>('.ti-aguja')!)
    const reposo = agujas.map((a) => Number(/-?[\d.]+/.exec(a.style.transform)?.[0] ?? 0))

    const animaciones = [
      animate(relojes, {
        opacity: [0, 1],
        scale: [0.8, 1],
        delay: stagger(45, { from: 'center', start: 120 }),
        duration: 600,
        ease: 'outBack(1.6)'
      }),
      ...agujas.map((aguja, i) =>
        animate(aguja, {
          rotate: [-GIRO, GIRO, reposo[i]],
          delay: 420 + i * 30,
          duration: 1500,
          ease: 'inOutCubic'
        })
      ),
      animate(el.querySelectorAll('.ti-zona'), {
        opacity: [0, 1],
        delay: stagger(40, { start: 900 }),
        duration: 500,
        ease: 'outQuad'
      }),
      animate(el.querySelectorAll('.ti-luz'), {
        opacity: [0, 1, 0.35, 1],
        delay: stagger(40, { start: 1300 }),
        duration: 700,
        ease: 'linear'
      })
    ]
    return () => animaciones.forEach((a) => a.revert())
  }, [principales.length, secundarios.length])

  if (!principales.length && !secundarios.length) return null

  return (
    <div className="ti-tablero" ref={raiz} role="toolbar" aria-label="Acciones rápidas">
      {izquierda.map((item) => (
        <Reloj key={item.id} item={item} grande />
      ))}
      {secundarios.length > 0 && (
        <div className="ti-centro">
          {secundarios.map((item) => (
            <Reloj key={item.id} item={item} grande={false} />
          ))}
        </div>
      )}
      {derecha.map((item) => (
        <Reloj key={item.id} item={item} grande />
      ))}
    </div>
  )
}
