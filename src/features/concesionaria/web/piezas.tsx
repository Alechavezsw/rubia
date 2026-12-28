import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { foto } from './liviano'

/** Piezas compartidas por las páginas de la web pública. */

export const IconoWhatsApp = ({ tam = 22 }: { tam?: number }) => (
  <svg viewBox="0 0 24 24" width={tam} height={tam} fill="currentColor" aria-hidden="true">
    <path d="M12 2a9.9 9.9 0 0 0-8.5 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3.1.8.8-3-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.6-6.1c-.3-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.800 6.800 0 0 1-3.400-3c-.3-.4.3-.4.700-1.300a.5.5 0 0 0 0-.4l-.8-1.900c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 2.900 2.900 0 0 0-.9 2.200 5 5 0 0 0 1.100 2.700 11.500 11.500 0 0 0 4.400 3.900c1.600.7 2.300.8 3.100.600a2.600 2.600 0 0 0 1.700-1.200 2.100 2.100 0 0 0 .2-1.200c-.1-.1-.3-.2-.700-.300Z" />
  </svg>
)

type PropsDialogo = { etiqueta: string; clase: string; onCerrar: () => void; onKeyDown?: (e: KeyboardEvent) => void; children: ReactNode }

/** Ventana modal nativa: atrapa el foco, cierra con Escape o tocando afuera y devuelve el foco al salir. */
export function Dialogo({ etiqueta, clase, onCerrar, onKeyDown, children }: PropsDialogo) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current!
    const raiz = document.documentElement
    const antes = raiz.style.overflow
    d.showModal()
    raiz.style.overflow = 'hidden'
    return () => {
      raiz.style.overflow = antes
      d.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={`rw-dialogo ${clase}`}
      aria-label={etiqueta}
      onKeyDown={onKeyDown}
      onCancel={(e) => { e.preventDefault(); onCerrar() }}
      onClick={(e) => e.target === e.currentTarget && onCerrar()}
    >
      {children}
    </dialog>
  )
}

export const BotonCerrar = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="rw-icono" aria-label="Cerrar" onClick={onClick}><X size={24} aria-hidden="true" /></button>
)

export function irAFoto(pista: HTMLElement | null, i: number, suave = true) {
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  pista?.scrollTo({ left: i * pista.clientWidth, behavior: suave && !quieto ? 'smooth' : 'instant' })
}

type PropsGaleria = {
  fotos: string[]
  nombre: string
  indice: number
  onIndice: (i: number) => void
  pista: RefObject<HTMLDivElement | null>
  onAmpliar?: () => void
}

/** Fotos que se pasan deslizando con el dedo, con las flechas o desde afuera con irAFoto(). */
export function Galeria({ fotos, nombre, indice, onIndice, pista, onAmpliar }: PropsGaleria) {
  return (
    <div className="rw-galeria">
      <div
        ref={pista}
        className="rw-galeria-pista"
        onScroll={(e) => onIndice(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {fotos.map((f, i) => {
          const img = <img src={foto(f, Math.min(window.innerWidth, onAmpliar ? 800 : 1920))} alt={`${nombre}, foto ${i + 1}`} loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />
          return onAmpliar
            ? <button key={f} type="button" tabIndex={i === indice ? 0 : -1} aria-label={`Ampliar foto ${i + 1}`} onClick={onAmpliar}>{img}</button>
            : <div key={f}>{img}</div>
        })}
      </div>
      {fotos.length > 1 && (
        <>
          <button type="button" className="rw-icono rw-galeria-flecha" data-lado="antes" aria-label="Foto anterior" disabled={indice === 0} onClick={() => irAFoto(pista.current, indice - 1)}>
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
          <button type="button" className="rw-icono rw-galeria-flecha" data-lado="despues" aria-label="Foto siguiente" disabled={indice >= fotos.length - 1} onClick={() => irAFoto(pista.current, indice + 1)}>
            <ChevronRight size={24} aria-hidden="true" />
          </button>
          <span className="rw-galeria-cuenta">{indice + 1} / {fotos.length}</span>
        </>
      )}
    </div>
  )
}

/** Fotos a pantalla completa. Al cerrar avisa en cuál quedó. */
export function Visor({ fotos, nombre, inicial, onCerrar }: { fotos: string[]; nombre: string; inicial: number; onCerrar: (i: number) => void }) {
  const pista = useRef<HTMLDivElement>(null)
  const [indice, setIndice] = useState(inicial)
  // Después de que el diálogo (hijo) se abrió: antes la pista no tiene ancho.
  useLayoutEffect(() => irAFoto(pista.current, inicial, false), [inicial])
  const teclas = (e: KeyboardEvent) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!paso) return
    e.preventDefault()
    irAFoto(pista.current, Math.min(fotos.length - 1, Math.max(0, indice + paso)))
  }
  return (
    <Dialogo etiqueta={`Fotos de ${nombre}`} clase="rw-visor" onCerrar={() => onCerrar(indice)} onKeyDown={teclas}>
      <BotonCerrar onClick={() => onCerrar(indice)} />
      <Galeria fotos={fotos} nombre={nombre} indice={indice} onIndice={setIndice} pista={pista} />
    </Dialogo>
  )
}
