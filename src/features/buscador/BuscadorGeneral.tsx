import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useSesion } from '../concesionaria/almacen'
import { limpiarConsulta, MINIMO_BUSQUEDA } from './coincidencias'
import { fuentesPara, type Resultado } from './fuentes'
import './BuscadorGeneral.css'

const POR_GRUPO = 5
type Grupo = { filas: Resultado[]; error?: boolean }

type Props = {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  inputRef?: RefObject<HTMLInputElement | null>
}

/** Buscador único: filtra el tablero y muestra abajo lo que aparece en el resto del sistema. */
export default function BuscadorGeneral({ id, value, onChange, placeholder, inputRef }: Props) {
  const navigate = useNavigate()
  const { usuario, isAdmin, isPresupuestos, isOperarioExterno, canManageCompras } = useAuth()
  const { rol, quien, areas } = useSesion()
  const claveAreas = areas?.join() ?? ''
  const idUsuario = usuario?.id
  const fuentes = useMemo(
    () => (idUsuario == null || isOperarioExterno ? [] : fuentesPara({
      rol, quien, areas, idUsuario, esAdmin: isAdmin, esPresupuestos: isPresupuestos, verCompras: canManageCompras
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `areas` puede ser otro array con lo mismo: vale su clave.
    [rol, quien, claveAreas, idUsuario, isAdmin, isPresupuestos, isOperarioExterno, canManageCompras]
  )

  const [abierto, setAbierto] = useState(false)
  const [grupos, setGrupos] = useState<Record<string, Grupo>>({})
  const [completos, setCompletos] = useState<string[]>([])
  const [activo, setActivo] = useState(-1)
  const cajaRef = useRef<HTMLDivElement>(null)
  const consulta = limpiarConsulta(value)
  const buscando = abierto && fuentes.length > 0 && consulta.length >= MINIMO_BUSQUEDA

  useEffect(() => {
    setGrupos({})
    setCompletos([])
    setActivo(-1)
    if (!buscando) return
    let vigente = true
    const espera = window.setTimeout(() => {
      for (const f of fuentes)
        f.buscar(consulta).then(
          (filas) => vigente && setGrupos((g) => ({ ...g, [f.id]: { filas } })),
          () => vigente && setGrupos((g) => ({ ...g, [f.id]: { filas: [], error: true } }))
        )
    }, 300)
    return () => {
      vigente = false
      window.clearTimeout(espera)
    }
  }, [buscando, consulta, fuentes])

  useEffect(() => {
    if (!abierto) return
    const afuera = (e: PointerEvent) => !cajaRef.current?.contains(e.target as Node) && setAbierto(false)
    document.addEventListener('pointerdown', afuera)
    return () => document.removeEventListener('pointerdown', afuera)
  }, [abierto])

  const visibles = fuentes.flatMap((f) => {
    const filas = grupos[f.id]?.filas ?? []
    return filas.length ? [{ ...f, total: filas.length, filas: completos.includes(f.id) ? filas : filas.slice(0, POR_GRUPO) }] : []
  })
  const enlaces = visibles.flatMap((g) => g.filas.filter((r) => r.ruta).map((r) => ({ clave: `${g.id}-${r.id}`, ruta: r.ruta! })))
  const claveActiva = enlaces[activo]?.clave
  const falta = fuentes.some((f) => !grupos[f.id])
  const fallaron = fuentes.filter((f) => grupos[f.id]?.error).map((f) => f.titulo)

  useEffect(() => {
    if (claveActiva) document.getElementById(`bg-${claveActiva}`)?.scrollIntoView({ block: 'nearest' })
  }, [claveActiva])

  const abrir = (ruta: string) => {
    setAbierto(false)
    navigate(ruta)
  }

  const alTeclear = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && abierto) {
      // El primer Escape solo cierra la lista: el navegador además borraría lo escrito.
      e.preventDefault()
      e.stopPropagation()
      setAbierto(false)
    } else if (buscando && enlaces.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      const paso = e.key === 'ArrowDown' ? 1 : -1
      setActivo((i) => (i < 0 ? (paso > 0 ? 0 : enlaces.length - 1) : (i + paso + enlaces.length) % enlaces.length))
    } else if (e.key === 'Enter' && buscando && enlaces[activo]) {
      e.preventDefault()
      abrir(enlaces[activo].ruta)
    }
  }

  return (
    <div className="buscador-general" ref={cajaRef} onKeyDown={alTeclear}>
      <input
        id={id}
        type="search"
        aria-label="Buscar en todo el sistema"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setAbierto(true)
        }}
        onFocus={() => setAbierto(true)}
        ref={inputRef}
        enterKeyHint="search"
        autoComplete="off"
      />
      {buscando && (
        <div className="buscador-general__panel" role="region" aria-label="Resultados de la búsqueda">
          {visibles.map((g) => (
            <section key={g.id}>
              <h3>{g.titulo} <span>{g.total}</span></h3>
              <ul>
                {g.filas.map((r) => {
                  const clave = `${g.id}-${r.id}`
                  const cuerpo = (
                    <>
                      <span className="buscador-general__texto">
                        <strong>{r.titulo}</strong>
                        {r.detalle && <small>{r.detalle}</small>}
                      </span>
                      {r.valor && <b>{r.valor}</b>}
                    </>
                  )
                  return (
                    <li key={clave} id={`bg-${clave}`}>
                      {r.ruta ? (
                        <button type="button" className={clave === claveActiva ? 'is-activo' : undefined} onClick={() => abrir(r.ruta!)}>{cuerpo}</button>
                      ) : <div>{cuerpo}</div>}
                    </li>
                  )
                })}
              </ul>
              {g.total > g.filas.length && (
                <button type="button" className="buscador-general__mas" onClick={() => setCompletos((c) => [...c, g.id])}>
                  Ver {g.total - g.filas.length} más
                </button>
              )}
            </section>
          ))}
          <p className="buscador-general__estado" role="status">
            {falta ? 'Buscando…' : !visibles.length && !fallaron.length ? `Nada coincide con «${value.trim()}».` : ''}
            {fallaron.length > 0 && ` No se pudo buscar en: ${fallaron.join(', ')}.`}
          </p>
        </div>
      )}
    </div>
  )
}
