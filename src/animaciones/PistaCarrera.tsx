import { useLayoutEffect, useRef } from 'react'
import { createDrawable, createMotionPath, createTimeline, set } from 'animejs'
import { sinMovimiento } from './motor'
import './pista.css'

const RUTA = 'M6 20 C 70 20, 90 8, 150 10 S 236 22, 284 14'

/**
 * Pista decorativa que entra en escena una sola vez: la ruta se dibuja, el auto la recorre
 * y al llegar aparece la bandera a cuadros. Después queda quieta.
 */
export function PistaCarrera({ className = '' }: { className?: string }) {
  const raiz = useRef<SVGSVGElement>(null)

  // Antes de pintar, para que la pista no se vea completa un instante antes de dibujarse.
  useLayoutEffect(() => {
    const svg = raiz.current
    if (!svg || sinMovimiento()) return
    const ruta = svg.querySelector<SVGPathElement>('.pista-ruta')!
    const borde = svg.querySelector<SVGPathElement>('.pista-borde')!
    const auto = svg.querySelector<SVGGElement>('.pista-auto')!
    const bandera = svg.querySelector<SVGGElement>('.pista-bandera')!

    // Punto de partida: ruta sin dibujar y bandera escondida, mientras corre la demora inicial.
    const trazo = createDrawable(ruta)
    set(borde, { opacity: 0 })
    set(trazo, { draw: '0 0' })
    set(bandera, { scale: 0 })

    const entrada = createTimeline({ delay: 250 })
      .add(borde, { opacity: [0, 1], duration: 400, ease: 'outQuad' })
      .add(trazo, { draw: ['0 0', '0 1'], duration: 1100, ease: 'inOutCubic' }, '<<')
      .add(auto, { opacity: [0, 1], duration: 200, ease: 'outQuad' }, '<<+=150')
      .add(auto, { ...createMotionPath(ruta), duration: 1100, ease: 'inOutCubic' }, '<<')
      .add(bandera, { scale: [0, 1], rotate: [-25, 0], duration: 650, ease: 'outBack(2.2)' }, '-=200')

    return () => {
      entrada.revert()
    }
  }, [])

  return (
    <svg ref={raiz} className={`pista-carrera ${className}`} viewBox="0 0 320 28" aria-hidden focusable="false">
      <path className="pista-borde" d={RUTA} />
      <path className="pista-ruta" d={RUTA} />
      {/* La posición va en el grupo de afuera: anime.js anima el de adentro sin pisarla. */}
      <g transform="translate(298 1)">
        <g className="pista-bandera">
          <line x1="0" y1="0" x2="0" y2="20" />
          <g className="pista-tela">
            <rect x="0" y="0" width="14" height="10" />
            <path d="M0 0h3.5v3.33H0zM7 0h3.5v3.33H7zM3.5 3.33H7v3.34H3.5zM10.5 3.33H14v3.34h-3.5zM0 6.67h3.5V10H0zM7 6.67h3.5V10H7z" />
          </g>
        </g>
      </g>
      <g className="pista-auto">
        <rect className="pista-auto-cuerpo" x="-10" y="-4.5" width="20" height="9" rx="3.5" />
        <rect className="pista-auto-cabina" x="-2.5" y="-3" width="6" height="6" rx="1.8" />
        <rect className="pista-auto-rueda" x="-7.5" y="-6.5" width="4.5" height="2.4" rx="1" />
        <rect className="pista-auto-rueda" x="3" y="-6.5" width="4.5" height="2.4" rx="1" />
        <rect className="pista-auto-rueda" x="-7.5" y="4.1" width="4.5" height="2.4" rx="1" />
        <rect className="pista-auto-rueda" x="3" y="4.1" width="4.5" height="2.4" rx="1" />
      </g>
    </svg>
  )
}
