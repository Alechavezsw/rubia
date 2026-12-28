import { useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { resolveModuleNavigatePath, type AdminModuleDef } from './adminModuleCatalog'
import { anchoArea, type GrupoModulos } from './gruposModulos'
import { abreAparte, iconoDepartamento, iconoModulo } from './iconosModulos'
import type { Aviso } from './pendientes'

export type Accion = { hacer?: () => void; ocupado?: boolean }
type Props = {
  grupos: GrupoModulos[]
  avisos: Map<string, Aviso>
  acciones: Partial<Record<NonNullable<AdminModuleDef['action']>, Accion>>
}

const CLAVE = 'rubia:inicio:departamento'
const recordado = () => {
  try {
    return localStorage.getItem(CLAVE)
  } catch {
    return null
  }
}

/** Acceso a un módulo, con lo que tiene para resolver. */
function Modulo({ m, aviso, accion }: { m: AdminModuleDef; aviso?: Aviso; accion?: Accion }) {
  const Icono = iconoModulo(m.id)
  const aparte = abreAparte(m)
  if (m.action) {
    return (
      <button type="button" title={m.description} disabled={!accion?.hacer || accion.ocupado} onClick={() => accion?.hacer?.()}>
        <Icono size={20} aria-hidden="true" /><span>{accion?.ocupado ? 'Preparando…' : m.title}</span>
      </button>
    )
  }
  return (
    <Link to={aparte ? m.path : resolveModuleNavigatePath(m)} title={m.description} reloadDocument={aparte} target={aparte ? '_blank' : undefined} rel={aparte ? 'noreferrer' : undefined}>
      <Icono size={20} aria-hidden="true" /><span>{m.title}</span>
      {aviso && <b data-urgente={aviso.urgente || undefined} aria-label={`${aviso.cantidad} para resolver`}>{aviso.cantidad}</b>}
    </Link>
  )
}

/** Un departamento por vez: a la izquierda se elige y a la derecha están sus áreas. Se recuerda el último. */
export default function Departamentos({ grupos, avisos, acciones }: Props) {
  const [elegido, setElegido] = useState(recordado)
  const lista = useRef<HTMLDivElement>(null)
  const actual = grupos.find((g) => g.id === elegido) ?? grupos[0]
  if (!actual) return null

  const elegir = (id: string) => {
    setElegido(id)
    try {
      localStorage.setItem(CLAVE, id)
    } catch {
      // Navegación privada: vale para esta visita.
    }
  }
  const teclas = (e: KeyboardEvent) => {
    const i = grupos.indexOf(actual)
    const j = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: grupos.length - 1 }[e.key]
    if (j == null) return
    e.preventDefault()
    const k = (j + grupos.length) % grupos.length
    elegir(grupos[k].id)
    lista.current?.querySelectorAll<HTMLElement>('[role=tab]')[k]?.focus()
  }
  const deptoAvisos = (g: GrupoModulos) => {
    const suyos = g.subgrupos.flatMap((s) => s.items).flatMap((m) => avisos.get(m.path) ?? [])
    return { cantidad: suyos.reduce((n, a) => n + a.cantidad, 0), urgente: suyos.some((a) => a.urgente) }
  }

  return (
    <div className="ini-tarjeta ini-deptos">
      <div ref={lista} className="ini-lista" role="tablist" aria-label="Departamentos" onKeyDown={teclas}>
        {grupos.map((g) => {
          const Icono = iconoDepartamento(g.id)
          const a = deptoAvisos(g)
          return (
            <button key={g.id} type="button" role="tab" id={`depto-${g.id}`} aria-selected={g === actual} aria-controls="depto-panel" tabIndex={g === actual ? 0 : -1} onClick={() => elegir(g.id)}>
              <Icono size={21} aria-hidden="true" /><span>{g.titulo}</span>
              {a.cantidad > 0 && <b data-urgente={a.urgente || undefined} aria-label={`${a.cantidad} para resolver`}>{a.cantidad}</b>}
            </button>
          )
        })}
      </div>
      <div className="ini-areas" role="tabpanel" id="depto-panel" aria-labelledby={`depto-${actual.id}`}>
        <div key={actual.id}>
          {actual.subgrupos.map((s) => (
            <div key={s.id} data-ancho={anchoArea(s.items.length, actual.subgrupos.length)}>
              {s.titulo && <h3>{s.titulo}</h3>}
              <ul>
                {s.items.map((m) => <li key={m.id}><Modulo m={m} aviso={avisos.get(m.path)} accion={m.action && acciones[m.action]} /></li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
