import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { borrarDemo, MODO_DEMO, useSesion } from './almacen'
import { rutaPermitida } from '../../utils/accesoAreas'
import { puedeLeer } from './permisos'
import type { Coleccion } from './tipos'
import './concesionaria.css'
import { PistaCarrera } from '../../animaciones/PistaCarrera'

const SECCIONES: Array<{ ruta: string; label: string; col: Coleccion }> = [
  { ruta: '/vehiculos', label: 'Vehículos', col: 'vehiculos' },
  { ruta: '/operaciones', label: 'Operaciones', col: 'operaciones' },
  { ruta: '/consultas', label: 'Consultas', col: 'consultas' },
  { ruta: '/tasaciones', label: 'Tasaciones', col: 'tasaciones' },
  { ruta: '/taller', label: 'Taller', col: 'ordenes' },
  { ruta: '/equipamiento', label: 'Equipamiento', col: 'ordenes' },
  { ruta: '/gestoria', label: 'Gestoría', col: 'tramites' },
  { ruta: '/agenda', label: 'Agenda', col: 'agenda' },
  // La calculadora no guarda nada: la ve quien puede ver las operaciones.
  { ruta: '/financiacion', label: 'Financiación', col: 'operaciones' }
]

export function Pagina({ titulo, acciones, error, children }: { titulo: string; acciones?: ReactNode; error?: string; children: ReactNode }) {
  const sesion = useSesion()
  const nav = useRef<HTMLElement>(null)
  // En el celular las secciones no entran: la barra se corre hasta la actual.
  useEffect(() => {
    const actual = nav.current?.querySelector<HTMLElement>('.active')
    if (nav.current && actual) nav.current.scrollLeft = actual.offsetLeft - (nav.current.clientWidth - actual.clientWidth) / 2
  }, [])
  return (
    <div className="rm-pagina">
      <nav ref={nav} className="rm-nav" aria-label="Concesionaria">
        {SECCIONES.filter((s) => puedeLeer(s.col, sesion) && rutaPermitida(sesion, s.ruta)).map((s) => (
          <NavLink key={s.ruta} to={s.ruta} className="rm-nav-item">
            {s.label}
          </NavLink>
        ))}
        <a className="rm-nav-item rm-nav-web" href="/web" target="_blank" rel="noreferrer">
          Ver la web ↗
        </a>
      </nav>
      {MODO_DEMO && (
        <p className="rm-demo">
          Demostración: lo que cargues queda solo en este navegador.
          <button type="button" onClick={() => window.confirm('Se borra todo lo cargado en la demostración y vuelve el catálogo original. ¿Seguir?') && borrarDemo()}>
            Reiniciar
          </button>
        </p>
      )}
      <header className="rm-cabecera">
        <div className="rm-titulo">
          <h1>{titulo}</h1>
          <PistaCarrera className="pista-carrera--cabecera" />
        </div>
        <div className="rm-acciones">{acciones}</div>
      </header>
      {error && <p className="rm-error" role="alert">{error}</p>}
      {children}
    </div>
  )
}

export function Kpis({ datos }: { datos: Array<{ label: string; valor: ReactNode; nota?: string; activo?: boolean; onClick?: () => void }> }) {
  return (
    <div className="rm-kpis">
      {datos.map((d) => {
        const contenido = (
          <>
            <span>{d.label}</span>
            <strong>{d.valor}</strong>
            {d.nota && <small>{d.nota}</small>}
          </>
        )
        return d.onClick ? (
          <button key={d.label} type="button" className="rm-kpi" aria-pressed={!!d.activo} onClick={d.onClick}>{contenido}</button>
        ) : (
          <div key={d.label} className="rm-kpi">{contenido}</div>
        )
      })}
    </div>
  )
}

/** Diálogo nativo: foco atrapado, Esc y fondo los maneja el navegador. */
export function Dialogo({ titulo, onCerrar, ancho, clase, children }: { titulo: string; onCerrar: () => void; ancho?: boolean; clase?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className={`rm-dialogo${ancho ? ' rm-dialogo--ancho' : ''}${clase ? ` ${clase}` : ''}`}
      aria-label={titulo}
      onCancel={(e) => {
        // «cancel» de un selector de archivos burbujea hasta acá: solo interesa el del propio diálogo.
        if (e.target !== ref.current) return
        e.preventDefault()
        onCerrar()
      }}
    >
      <header>
        <h2>{titulo}</h2>
        <button type="button" className="rm-cerrar" aria-label="Cerrar" onClick={onCerrar}>×</button>
      </header>
      {children}
    </dialog>
  )
}

/** Formulario con guardado, error y bloqueo mientras guarda. */
export function Formulario({ onGuardar, onCerrar, texto = 'Guardar', extra, children }: {
  onGuardar: () => Promise<unknown>; onCerrar: () => void; texto?: string; extra?: ReactNode; children: ReactNode
}) {
  const { correr, ocupado, error } = useAccion()
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    void correr(async () => {
      await onGuardar()
      onCerrar()
    })
  }
  return (
    <form className="rm-form" onSubmit={enviar}>
      <div className="rm-form-cuerpo">{children}</div>
      {error && <p className="rm-error" role="alert">{error}</p>}
      <footer>
        {extra}
        <span className="rm-sep" />
        <button type="button" className="rm-btn" onClick={onCerrar}>Cancelar</button>
        <button type="submit" className="rm-btn rm-btn--pri" disabled={ocupado}>{ocupado ? 'Guardando…' : texto}</button>
      </footer>
    </form>
  )
}

export function useAccion() {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const enCurso = useRef(false)
  const correr = async (f: () => Promise<unknown>) => {
    if (enCurso.current) return
    enCurso.current = true
    setOcupado(true)
    setError('')
    try {
      await f()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }
  return { correr, ocupado, error }
}

type CampoBase = { label: string; ancho?: boolean; ayuda?: string }
export function Texto({ label, valor, onCambio, ancho, ayuda, tipo = 'text', requerido, lista, filas }: CampoBase & {
  valor: string | null; onCambio: (v: string) => void; tipo?: string; requerido?: boolean; lista?: string[]; filas?: number
}) {
  const id = `l-${label.replace(/\W/g, '')}`
  return (
    <label className={`rm-campo${ancho || filas ? ' rm-campo--ancho' : ''}`}>
      <span>{label}{requerido && ' *'}</span>
      {filas ? (
        <textarea rows={filas} value={valor ?? ''} required={requerido} onChange={(e) => onCambio(e.target.value)} />
      ) : (
        <input type={tipo} value={valor ?? ''} required={requerido} list={lista && id} onChange={(e) => onCambio(e.target.value)} />
      )}
      {lista && <datalist id={id}>{lista.map((x) => <option key={x} value={x} />)}</datalist>}
      {ayuda && <small>{ayuda}</small>}
    </label>
  )
}

/** Número entero con puntos de miles mientras se escribe: «39.500.000». */
export function Numero({ label, valor, onCambio, ancho, ayuda, requerido, sinMiles }: CampoBase & {
  valor: number | null; onCambio: (v: number | null) => void; requerido?: boolean; sinMiles?: boolean
}) {
  const texto = valor == null ? '' : sinMiles ? String(valor) : valor.toLocaleString('es-AR')
  return (
    <label className={`rm-campo${ancho ? ' rm-campo--ancho' : ''}`}>
      <span>{label}{requerido && ' *'}</span>
      <input
        type="text"
        inputMode="numeric"
        required={requerido}
        value={texto}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, '').slice(0, 13)
          onCambio(d ? Number(d) : null)
        }}
      />
      {ayuda && <small>{ayuda}</small>}
    </label>
  )
}

/** Porcentaje con decimales. Guarda el texto propio para poder escribir la coma. */
export function Porcentaje({ label, valor, onCambio, ayuda }: CampoBase & { valor: number | null; onCambio: (v: number | null) => void }) {
  const [texto, setTexto] = useState(valor == null ? '' : String(valor).replace('.', ','))
  return (
    <label className="rm-campo">
      <span>{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={texto}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,]/g, '').slice(0, 7)
          setTexto(t)
          const n = Number(t.replace(',', '.'))
          onCambio(t && Number.isFinite(n) ? n : null)
        }}
      />
      {ayuda && <small>{ayuda}</small>}
    </label>
  )
}

export function Opciones<T extends string>({ label, valor, onCambio, opciones, vacio, ancho }: CampoBase & {
  valor: T | null | ''; onCambio: (v: T) => void; opciones: ReadonlyArray<{ id: T; label: string }>; vacio?: string
}) {
  return (
    <label className={`rm-campo${ancho ? ' rm-campo--ancho' : ''}`}>
      <span>{label}</span>
      <select value={valor ?? ''} onChange={(e) => onCambio(e.target.value as T)}>
        {vacio !== undefined && <option value="">{vacio}</option>}
        {opciones.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  )
}

export const aOpciones = <T extends string>(r: Record<T, string>): Array<{ id: T; label: string }> =>
  (Object.entries(r) as Array<[T, string]>).map(([id, label]) => ({ id, label }))

export const Chip = ({ tono, children }: { tono: string; children: ReactNode }) => <span className={`rm-chip rm-chip--${tono}`}>{children}</span>

export const Vacio = ({ children }: { children: ReactNode }) => <p className="rm-vacio">{children}</p>

export function WhatsApp({ href, children = 'WhatsApp' }: { href: string | null; children?: ReactNode }) {
  return href ? <a className="rm-btn rm-btn--wa" href={href} target="_blank" rel="noreferrer">{children}</a> : null
}

/** Cuántos elementos muestra cada página de los listados. */
export const POR_PAGINA_LISTA = 20

/**
 * Pagina una lista. Vuelve a la primera página cuando cambia `clave` (los filtros o la búsqueda)
 * y nunca queda en una página que ya no existe (por ejemplo, después de borrar algo).
 */
export function usePaginas<T>(items: T[], porPagina = POR_PAGINA_LISTA, clave = '') {
  const [pagina, setPagina] = useState(1)
  useEffect(() => setPagina(1), [clave])
  const total = Math.max(1, Math.ceil(items.length / porPagina))
  const actual = Math.min(pagina, total)
  const desde = (actual - 1) * porPagina
  return {
    pagina: actual,
    total,
    cantidad: items.length,
    desde: items.length ? desde + 1 : 0,
    hasta: Math.min(desde + porPagina, items.length),
    visibles: items.slice(desde, desde + porPagina),
    irA: setPagina
  }
}

/** Números de página a mostrar: siempre la primera, la última y las vecinas de la actual. */
function numerosDePagina(actual: number, total: number): Array<number | '…'> {
  const set = new Set([1, total, actual - 1, actual, actual + 1].filter((n) => n >= 1 && n <= total))
  const orden = [...set].sort((a, b) => a - b)
  return orden.flatMap((n, i) => (i > 0 && n - orden[i - 1] > 1 ? (['…', n] as const) : [n]))
}

export function Paginador({ paginas, nombre }: { paginas: ReturnType<typeof usePaginas<unknown>>; nombre: [string, string] }) {
  const ancla = useRef<HTMLElement>(null)
  const { pagina, total, cantidad, desde, hasta, irA } = paginas
  if (!cantidad) return null
  const ir = (n: number) => {
    irA(n)
    // Vuelve al principio de la lista, no al de la pantalla.
    const lista =
      ancla.current?.closest('.rm-lista, .rm-grilla') ??
      ancla.current?.parentElement?.querySelector('.rm-lista, .rm-grilla') ??
      ancla.current
    lista?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <nav ref={ancla} className="rm-paginador" aria-label={`Páginas de ${nombre[1]}`}>
      <p className="rm-paginador-cuenta">
        {total > 1 ? <>Mostrando <b>{desde}–{hasta}</b> de <b>{cantidad.toLocaleString('es-AR')}</b> {nombre[1]}</> : <><b>{cantidad.toLocaleString('es-AR')}</b> {cantidad === 1 ? nombre[0] : nombre[1]}</>}
      </p>
      {total > 1 && (
        <div className="rm-paginador-botones">
          <button type="button" className="rm-pag rm-pag--flecha" disabled={pagina === 1} onClick={() => ir(pagina - 1)} aria-label="Página anterior">‹ Anterior</button>
          {numerosDePagina(pagina, total).map((n, i) =>
            n === '…' ? (
              <span key={`h${i}`} className="rm-pag-hueco" aria-hidden>…</span>
            ) : (
              <button key={n} type="button" className="rm-pag" aria-current={n === pagina ? 'page' : undefined} onClick={() => ir(n)} aria-label={`Página ${n}`}>
                {n}
              </button>
            )
          )}
          <button type="button" className="rm-pag rm-pag--flecha" disabled={pagina === total} onClick={() => ir(pagina + 1)} aria-label="Página siguiente">Siguiente ›</button>
        </div>
      )}
    </nav>
  )
}
