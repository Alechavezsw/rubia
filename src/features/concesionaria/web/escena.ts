import { useEffect, useRef, type RefObject } from 'react'
import { sinMovimiento } from '../../../animaciones/motor'

/** Piezas de movimiento de la portada: rastro del puntero sobre un lienzo y avance de una escena con el scroll. */

export type Punto = { x: number; y: number; r: number; nace: number; giro: number }
export type Cuadro = { ctx: CanvasRenderingContext2D; ancho: number; alto: number; ahora: number; puntos: Punto[] }

/** Cuánto dura el paseo del rastro, en ms. */
const PASEO = 7000

/** Mancha de borde irregular. Con la misma semilla sale siempre la misma forma. */
export function mancha(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, giro: number) {
  ctx.beginPath()
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2
    const radio = r * (1 + 0.16 * Math.sin(a * 3 + giro) + 0.09 * Math.sin(a * 5 - giro * 2))
    ctx.lineTo(x + Math.cos(a) * radio, y + Math.sin(a) * radio)
  }
  ctx.fill()
}

/** Dibuja la foto en el lugar exacto donde la muestra la página (`object-fit: contain`). */
export function calcar(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  if (!img.naturalWidth) return
  const e = Math.min(img.offsetWidth / img.naturalWidth, img.offsetHeight / img.naturalHeight)
  const w = img.naturalWidth * e
  const h = img.naturalHeight * e
  ctx.drawImage(img, img.offsetLeft + (img.offsetWidth - w) / 2, img.offsetTop + (img.offsetHeight - h) / 2, w, h)
}

/** Cuánto vive el rastro en este momento: crece rápido, se sostiene y se cierra. */
export const tamanio = (p: Punto, ahora: number, vida: number): number => {
  const t = (ahora - p.nace) / vida
  if (t >= 1) return 0
  return p.r * Math.min(1, t * 14) * (t > 0.6 ? 1 - ((t - 0.6) / 0.4) ** 2 : 1)
}

/**
 * Lienzo que sigue al puntero. Solo trabaja mientras está a la vista, y deja de dibujar cuando no cambia nada.
 * Cuando `solo` pasa a verdadero, el rastro da un paseo por su cuenta para mostrar qué se puede hacer, y para.
 * Con `activo` en falso queda el dibujo quieto, sin rastro.
 * `dibujar` devuelve true si necesita otro cuadro aunque no haya rastro.
 */
export function useRastro(lienzo: RefObject<HTMLCanvasElement | null>, { radio, vida, solo, activo = true, dibujar }: {
  radio: number; vida: number; solo?: RefObject<boolean>; activo?: boolean; dibujar: (c: Cuadro) => boolean
}) {
  const pintar = useRef(dibujar)
  useEffect(() => {
    pintar.current = dibujar
  })
  useEffect(() => {
    const cv = lienzo.current
    const ctx = cv?.getContext('2d')
    const zona = cv?.parentElement
    if (!cv || !ctx || !zona) return
    let puntos: Punto[] = []
    let ultimo: { x: number; y: number } | null = null
    let pedido = 0
    let visible = false
    let tocado = -Infinity
    const paseo = Boolean(solo) && activo && !sinMovimiento()
    let empezo = 0
    let ancho = 0
    let alto = 0

    const cuadro = (ahora: number) => {
      pedido = 0
      puntos = puntos.filter((p) => ahora - p.nace < vida)
      if (solo?.current) empezo ||= ahora
      const pasea = paseo && tocado < 0 && (!empezo || ahora - empezo < PASEO)
      if (pasea && empezo) {
        const t = ahora / 1900
        agregar(ancho * (0.5 + 0.3 * Math.sin(t)), alto * (0.6 + 0.15 * Math.sin(t * 1.7 + 1)))
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, ancho, alto)
      const sigue = pintar.current({ ctx, ancho, alto, ahora, puntos })
      if ((sigue || pasea || puntos.length) && visible) pedido = requestAnimationFrame(cuadro)
    }
    const pedir = () => {
      if (!pedido && visible) pedido = requestAnimationFrame(cuadro)
    }
    const medir = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      ancho = zona.clientWidth
      alto = zona.clientHeight
      cv.width = Math.round(ancho * dpr)
      cv.height = Math.round(alto * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      pedir()
    }
    const agregar = (x: number, y: number) => {
      const r = radio * Math.min(1, ancho / 700 + 0.25)
      const paso = r * 0.22
      const d = ultimo ? Math.hypot(x - ultimo.x, y - ultimo.y) : Infinity
      if (d < paso) return
      // Un movimiento rápido deja huecos: se completan con puntos intermedios.
      const cuantos = ultimo && d < r * 8 ? Math.ceil(d / paso) : 1
      const desde = cuantos > 1 ? ultimo! : { x, y }
      for (let i = 1; i <= cuantos; i++) {
        const px = desde.x + ((x - desde.x) * i) / cuantos
        const py = desde.y + ((y - desde.y) * i) / cuantos
        // La forma cambia de a poco con la posición: así el borde del rastro sale continuo.
        const giro = (px + py) / 140
        puntos.push({ x: px, y: py, r: r * (1 + 0.2 * Math.sin(giro * 1.7)), nace: performance.now(), giro })
      }
      if (puntos.length > 260) puntos = puntos.slice(-260)
      ultimo = { x, y }
    }
    const mover = (e: PointerEvent) => {
      const c = zona.getBoundingClientRect()
      if (performance.now() - tocado > 2500) ultimo = null
      tocado = performance.now()
      // La escena puede estar achicada: se pasa a medidas del lienzo.
      agregar(((e.clientX - c.left) * ancho) / c.width, ((e.clientY - c.top) * alto) / c.height)
      pedir()
    }
    const salir = () => {
      ultimo = null
    }

    const tam = new ResizeObserver(medir)
    tam.observe(zona)
    const vista = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      pedir()
    })
    vista.observe(zona)
    if (activo) zona.addEventListener('pointermove', mover, { passive: true })
    zona.addEventListener('pointerleave', salir)
    zona.addEventListener('load', pedir, true)
    return () => {
      cancelAnimationFrame(pedido)
      tam.disconnect()
      vista.disconnect()
      zona.removeEventListener('pointermove', mover)
      zona.removeEventListener('pointerleave', salir)
      zona.removeEventListener('load', pedir, true)
    }
  }, [lienzo, radio, vida, solo, activo])
}

/**
 * Avance de 0 a 1 en la variable CSS `--p`. Por defecto, el de una escena fija más alta que la pantalla;
 * con `paso`, el de un bloque común desde que asoma hasta que llega al centro.
 */
export function useAvance(ref: RefObject<HTMLElement | null>, { paso = false, activo = true, alAvanzar }: { paso?: boolean; activo?: boolean; alAvanzar?: (p: number, el: HTMLElement) => void } = {}) {
  const avisar = useRef(alAvanzar)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!activo || sinMovimiento()) {
      el.style.setProperty('--p', '1')
      return
    }
    let pedido = 0
    let puesto = -1
    const medir = () => {
      pedido = 0
      const c = el.getBoundingClientRect()
      const vh = window.innerHeight
      const tramo = c.height - vh
      const crudo = paso ? (vh * 0.95 - c.top) / (vh * 0.45 + c.height / 2) : tramo > 0 ? -c.top / tramo : 1
      const p = Math.min(1, Math.max(0, crudo))
      // Una escena fuera de pantalla queda en 0 o en 1: no se recalcula su estilo en cada paso del scroll.
      if (p === puesto) return
      puesto = p
      el.style.setProperty('--p', p.toFixed(4))
      avisar.current?.(p, el)
    }
    const pedir = () => {
      pedido ||= requestAnimationFrame(medir)
    }
    medir()
    window.addEventListener('scroll', pedir, { passive: true })
    const tam = new ResizeObserver(pedir)
    tam.observe(el)
    return () => {
      cancelAnimationFrame(pedido)
      window.removeEventListener('scroll', pedir)
      tam.disconnect()
    }
  }, [ref, paso, activo])
}

/**
 * Velocidad del scroll: deja en la escena `--v` (−1 a 1, con signo) y `--u` (0 a 1), y acelera las cintas
 * marcadas con `data-cinta`. Se apaga sola al frenar.
 */
export function useVelocidad(ref: RefObject<HTMLElement | null>, activo = true) {
  useEffect(() => {
    const el = ref.current
    if (!el || !activo || sinMovimiento()) return
    let visible = false
    let pedido = 0
    let v = 0
    let y = window.scrollY
    let antes = 0
    const cuadro = (ahora: number) => {
      const dt = Math.min(50, Math.max(8, ahora - antes))
      const meta = Math.max(-1, Math.min(1, (window.scrollY - y) / dt / 3.5))
      y = window.scrollY
      antes = ahora
      v += (meta - v) * (Math.abs(meta) > Math.abs(v) ? 0.35 : 0.12)
      const quieto = Math.abs(v) < 0.004 && !meta
      if (quieto) v = 0
      el.style.setProperty('--v', v.toFixed(3))
      el.style.setProperty('--u', Math.abs(v).toFixed(3))
      for (const c of el.querySelectorAll('[data-cinta]')) for (const a of c.getAnimations()) a.playbackRate = 1 + Math.abs(v) * 9
      pedido = quieto ? 0 : requestAnimationFrame(cuadro)
    }
    const pedir = () => {
      if (pedido || !visible) return
      antes = performance.now()
      y = window.scrollY
      pedido = requestAnimationFrame(cuadro)
    }
    window.addEventListener('scroll', pedir, { passive: true })
    const vista = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
    })
    vista.observe(el)
    return () => {
      cancelAnimationFrame(pedido)
      vista.disconnect()
      window.removeEventListener('scroll', pedir)
      el.style.removeProperty('--v')
      el.style.removeProperty('--u')
    }
  }, [ref, activo])
}
