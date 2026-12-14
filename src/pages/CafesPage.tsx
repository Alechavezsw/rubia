import { memo, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IconoCafe, iconoDeEmpleado } from '../features/cafes/IconosCafe'
import { ID_CLIENTES } from '../features/cafes/cafesClient'
import { esUsuarioSoloCafes } from '../features/cafes/soloCafes'
import { useCafes } from '../features/cafes/useCafes'
import { diaInicial, diasDeSemana, hoyArgentina, lunesDe, sumarDias, tituloSemana } from '../features/cafes/semana'
import { useAuth } from '../hooks/useAuth'
import { clearStaffSession } from '../services/staffSession'
import './CafesPage.css'

const pesos = (n: number) => `$\u00a0${Math.round(n).toLocaleString('es-AR')}`
const CLIENTES = { id: ID_CLIENTES, nombre: 'Clientes' }
const iconoDe = (id: number) => (id === ID_CLIENTES ? 'paraLlevar' : iconoDeEmpleado(id))
const cafes = (n: number) => (n === 1 ? '1 café' : `${n.toLocaleString('es-AR')} cafés`)

/** Un toque repetido sobre la taza recién marcada no la borra. */
const ESPERA_DESHACER_MS = 600

function usePantallaAncha() {
  const [ancha, setAncha] = useState(() => window.matchMedia('(min-width: 960px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 960px)')
    const alCambiar = () => setAncha(mq.matches)
    mq.addEventListener('change', alCambiar)
    return () => mq.removeEventListener('change', alCambiar)
  }, [])
  return ancha
}

/** Taza vista desde arriba: vacía para sumar, llena y con el check en la espuma cuando ya se tomó. */
function Taza({ llena, numero }: { llena: boolean; numero?: number }) {
  return (
    <svg className="cafes-taza" viewBox="0 0 64 64" aria-hidden="true">
      <rect className="cafes-taza-asa" x="44" y="26" width="19" height="12" rx="6" />
      <circle className="cafes-taza-loza" cx="28" cy="32" r="27" />
      {llena ? (
        <g className="cafes-taza-cafe">
          <circle className="cafes-taza-liquido" cx="28" cy="32" r="21" />
          {numero ? (
            <text className="cafes-taza-numero" x="28" y="33" textAnchor="middle" dominantBaseline="central">
              {numero}
            </text>
          ) : (
            <path className="cafes-taza-check" d="M18.5 32.5l7 7 12.5-14" />
          )}
        </g>
      ) : (
        <path className="cafes-taza-mas" d="M28 23v18M19 32h18" />
      )}
    </svg>
  )
}

type TazasProps = {
  cantidad: number
  quien: string
  dia: string
  fecha: string
  idEmpleado: number
  bloqueado: boolean
  marcar: (accion: 'sumar' | 'deshacer', idUsuario: number, fecha: string) => void
}

const Tazas = memo(function Tazas({ cantidad, quien, dia, fecha, idEmpleado, bloqueado, marcar }: TazasProps) {
  const ultimoToque = useRef(0)
  // Clientes junta muchos por día: una sola taza con el número, en vez de una por café.
  const agrupar = idEmpleado === ID_CLIENTES
  const llenas = agrupar ? Math.min(cantidad, 1) : cantidad
  return (
    <div className="cafes-tazas">
      {Array.from({ length: llenas + 1 }, (_, i) => {
        const llena = i < llenas
        return (
          <button
            key={i}
            type="button"
            className="cafes-taza-boton"
            disabled={bloqueado}
            aria-label={llena ? `Deshacer el café ${agrupar ? cantidad : i + 1} de ${quien}, ${dia}` : `Sumar un café a ${quien}, ${dia}`}
            onClick={() => {
              if (llena && Date.now() - ultimoToque.current < ESPERA_DESHACER_MS) return
              if (!llena) ultimoToque.current = Date.now()
              marcar(llena ? 'deshacer' : 'sumar', idEmpleado, fecha)
            }}
          >
            <Taza llena={llena} numero={agrupar ? cantidad : undefined} />
          </button>
        )
      })}
    </div>
  )
})

export default function CafesPage() {
  const navigate = useNavigate()
  const { usuario } = useAuth()
  const ancha = usePantallaAncha()
  const [hoy, setHoy] = useState(hoyArgentina)
  const [lunes, setLunes] = useState(() => lunesDe(hoy))
  const [elegido, setElegido] = useState(() => diaInicial(lunes, hoy))
  const { empleados, precio, precioClientes, celda, marcar, cargando, error, sesionVencida, reintentar } = useCafes(lunes)

  const dias = diasDeSemana(lunes)
  const semanaActual = lunesDe(hoy)
  const esActual = lunes === semanaActual

  const irASemana = (nueva: string) => {
    setLunes(nueva)
    setElegido(diaInicial(nueva, hoy))
  }

  useEffect(() => {
    const antes = document.title
    document.title = 'Cafés · Rubia Motors'
    return () => {
      document.title = antes
    }
  }, [])

  // Tablet que queda prendida: al cambiar el día, la pantalla pasa sola a hoy si estaba en la semana en curso.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const ahora = hoyArgentina()
      if (ahora === hoy) return
      setHoy(ahora)
      if (lunes === lunesDe(hoy)) {
        setLunes(lunesDe(ahora))
        setElegido(diaInicial(lunesDe(ahora), ahora))
      }
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [hoy, lunes])

  const salir = () => {
    clearStaffSession()
    navigate('/login?next=/cafes', { replace: true })
    window.location.reload()
  }

  if (sesionVencida) {
    return (
      <main className="cafes cafes-aviso-pantalla">
        <IconoCafe nombre="pocillo" className="cafes-icono-grande" />
        <h1 className="cafes-titulo">Cafés</h1>
        <p>Tu sesión venció. Entrá de nuevo para seguir contando.</p>
        <button
          type="button"
          className="cafes-boton"
          onClick={salir}
        >
          Entrar
        </button>
      </main>
    )
  }

  const filas = (empleados ? [CLIENTES, ...empleados] : []).map((e) => {
    const porDia = dias.map((d) => celda(e.id, d.fecha))
    return {
      ...e,
      porDia,
      cantidad: porDia.reduce((t, c) => t + c.cantidad, 0),
      monto: porDia.reduce((t, c) => t + c.monto, 0)
    }
  })
  const totalCafes = filas.reduce((t, f) => t + f.cantidad, 0)
  const totalPesos = filas.reduce((t, f) => t + f.monto, 0)
  const diaElegido = dias.find((d) => d.fecha === elegido) ?? dias[0]

  return (
    <main className="cafes">
      <div className="cafes-tope">
        <h1 className="cafes-titulo">Cafés</h1>
        <div className="cafes-mesa">
          <IconoCafe nombre="pocillo" />
          <IconoCafe nombre="latte" />
          <IconoCafe nombre="paraLlevar" />
          <IconoCafe nombre="capuchino" />
        </div>
        <p className="cafes-total" aria-live="polite">
          <strong>{cargando ? '…' : pesos(totalPesos)}</strong>
          <span>{cargando ? 'Cargando' : `${cafes(totalCafes)} en la semana`}</span>
        </p>
      </div>

      <nav className="cafes-semana" aria-label="Semana">
        <button type="button" className="cafes-flecha" onClick={() => irASemana(sumarDias(lunes, -7))} aria-label="Semana anterior">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <h2>{tituloSemana(lunes)}</h2>
        <button type="button" className="cafes-flecha" onClick={() => irASemana(sumarDias(lunes, 7))} disabled={esActual} aria-label="Semana siguiente">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
        {esActual ? (
          <span className="cafes-precio">Equipo {pesos(precio)} · Clientes {pesos(precioClientes)}</span>
        ) : (
          <button type="button" className="cafes-boton" onClick={() => irASemana(semanaActual)}>
            Volver a esta semana
          </button>
        )}
      </nav>

      {error ? (
        <div className="cafes-error" role="alert">
          <span>{error}</span>
          <button type="button" className="cafes-boton" onClick={reintentar}>
            Reintentar
          </button>
        </div>
      ) : null}

      {ancha ? (
        <table className={`cafes-grilla${cargando ? ' cafes-cargando' : ''}`}>
          <thead>
            <tr>
              <th scope="col">Quién</th>
              {dias.map((d) => (
                <th key={d.fecha} scope="col" className={d.fecha === hoy ? 'cafes-hoy' : undefined} aria-current={d.fecha === hoy ? 'date' : undefined}>
                  {d.nombre} <b>{d.numero}</b>
                </th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id}>
                <th scope="row">
                  <div className="cafes-quien">
                    <IconoCafe nombre={iconoDe(f.id)} />
                    {f.nombre}
                  </div>
                </th>
                {dias.map((d, i) => (
                  <td key={d.fecha} className={d.fecha === hoy ? 'cafes-hoy' : undefined}>
                    {d.fecha <= hoy ? (
                      <Tazas cantidad={f.porDia[i].cantidad} quien={f.nombre} dia={`${d.nombre} ${d.numero}`} fecha={d.fecha} idEmpleado={f.id} bloqueado={cargando} marcar={marcar} />
                    ) : null}
                  </td>
                ))}
                <td className="cafes-fila-total">
                  {f.cantidad ? (
                    <>
                      <b>{f.cantidad}</b>
                      <span>{pesos(f.monto)}</span>
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <div className="cafes-dias" role="group" aria-label="Día">
            {dias.map((d) => (
              <button key={d.fecha} type="button" aria-pressed={d.fecha === diaElegido.fecha} aria-label={`${d.nombre} ${d.numero}`} disabled={d.fecha > hoy} onClick={() => setElegido(d.fecha)}>
                <span>{d.corto}</span>
                <b>{d.numero}</b>
              </button>
            ))}
          </div>
          <ul className={`cafes-lista${cargando ? ' cafes-cargando' : ''}`}>
            {filas.map((f) => (
              <li key={f.id}>
                <IconoCafe nombre={iconoDe(f.id)} />
                <div className="cafes-persona">
                  <h3>{f.nombre}</h3>
                  {f.cantidad ? (
                    <p>
                      Semana: {f.cantidad} · {pesos(f.monto)}
                    </p>
                  ) : null}
                </div>
                <Tazas key={diaElegido.fecha} cantidad={celda(f.id, diaElegido.fecha).cantidad} quien={f.nombre} dia={`${diaElegido.nombre} ${diaElegido.numero}`} fecha={diaElegido.fecha} idEmpleado={f.id} bloqueado={cargando} marcar={marcar} />
              </li>
            ))}
          </ul>
        </>
      )}
      {esUsuarioSoloCafes(usuario) ? (
        <p className="cafes-salir">
          <button type="button" className="cafes-boton" onClick={salir}>
            Cerrar sesión
          </button>
        </p>
      ) : null}
      {cargando && !empleados && !error ? (
        <p className="cafes-espera">
          <IconoCafe nombre="cafetera" className="cafes-icono-grande" />
          Preparando las tazas…
        </p>
      ) : null}
    </main>
  )
}
