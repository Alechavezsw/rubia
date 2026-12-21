import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { aprobarPresupuesto, leerSeguimiento, pedirTurnoTaller } from '../almacen'
import { formatoFecha, formatoMonto, hoy, linkWhatsApp } from '../logica'
import { CODIGO_VALIDO, cuentaOrden, ETIQUETA_ORDEN, PASOS_ORDEN, pasoOrden, subtotalItem, TEXTO_CLIENTE } from '../taller'
import type { EstadoOrden, OrdenPublica } from '../tipos'

/** Páginas públicas del taller: /web/taller (turnos y búsqueda) y /web/taller/:codigo (seguimiento). */

const TELEFONO = '+54 9 264 548-8440'
const CLAVE_ORDENES = 'rubia:mis-ordenes'
const wa = (texto: string) => linkWhatsApp(TELEFONO, texto)!

const SERVICIOS = [
  ['Service y mantenimiento', 'Aceite, filtros y control general según el manual de tu vehículo.'],
  ['Frenos y suspensión', 'Pastillas, discos, amortiguadores y tren delantero.'],
  ['Diagnóstico computarizado', 'Escaneo de fallas con equipo para todas las marcas.'],
  ['Aire acondicionado', 'Carga de gas, control de pérdidas y limpieza.'],
  ['Distribución', 'Kit completo y bomba de agua, con garantía.'],
  ['Preparación para VTV', 'Revisión previa para que apruebes a la primera.']
] as const

/** Órdenes que se vieron en este navegador, para volver sin buscar el link. */
type Recordada = { codigo: string; numero: string; vehiculo: string }
function leerRecordadas(): Recordada[] {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE_ORDENES) ?? '[]')
    return Array.isArray(x) ? x.filter((r) => r && CODIGO_VALIDO.test(r.codigo)).slice(0, 5) : []
  } catch {
    return []
  }
}
function recordar(r: Recordada) {
  try {
    localStorage.setItem(CLAVE_ORDENES, JSON.stringify([r, ...leerRecordadas().filter((x) => x.codigo !== r.codigo)].slice(0, 5)))
  } catch {
    // Navegación privada: no se recuerda.
  }
}

/** Acepta el código solo o el link entero que llegó por WhatsApp. */
export function extraerCodigo(entrada: string): string | null {
  const t = entrada.trim().toLowerCase()
  const m = /([0-9a-z]{12})\/?$/.exec(t)
  return m && CODIGO_VALIDO.test(m[1]) ? m[1] : null
}

export function TallerInicio() {
  const navigate = useNavigate()
  const [buscar, setBuscar] = useState('')
  const [errorBuscar, setErrorBuscar] = useState('')
  const [codigo, setCodigo] = useState('')
  const [estado, setEstado] = useState<'' | 'enviando'>('')
  const [error, setError] = useState('')
  const recordadas = useMemo(leerRecordadas, [])

  const seguir = (e: FormEvent) => {
    e.preventDefault()
    const c = extraerCodigo(buscar)
    if (!c) return setErrorBuscar('Ese código no es válido. Son 12 letras y números: está al final del link que te mandamos.')
    navigate(`/web/taller/${c}`)
  }
  const pedirTurno = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (estado) return
    const f = new FormData(e.currentTarget)
    const t = (k: string) => String(f.get(k) ?? '').trim()
    const n = (k: string) => (t(k).replace(/\D/g, '') ? Number(t(k).replace(/\D/g, '')) : null)
    if (t('telefono').replace(/\D/g, '').length < 8) return setError('Revisá el teléfono: faltan números.')
    setEstado('enviando')
    setError('')
    try {
      const c = await pedirTurnoTaller({
        nombre: t('nombre'), telefono: t('telefono'), email: t('email') || null, marca: t('marca').toUpperCase(), modelo: t('modelo').toUpperCase(),
        anio: n('anio'), km: n('km'), dominio: t('dominio').toUpperCase() || null, motivo: t('motivo'), fecha: t('fecha') || null
      }, t('sitio'))
      setCodigo(c)
    } catch (x) {
      setError((x as Error).message)
    } finally {
      setEstado('')
    }
  }

  return (
    <>
      <section className="rw-taller-portada">
        <div>
          <p className="rw-taller-sobre">Taller Rubia Motors</p>
          <h1>Tu auto en buenas manos, y vos siempre al tanto.</h1>
          <p>Pedí turno online, aprobá el presupuesto desde el celular y seguí el avance de la reparación paso a paso.</p>
          <div className="rw-botones">
            <a className="rw-btn rw-btn--rojo" href="#turno">Pedir turno</a>
            <a className="rw-btn rw-btn--blanco" href="#seguir">Seguir mi vehículo</a>
          </div>
        </div>
        <ol className="rw-taller-pasos" aria-label="Cómo funciona">
          <li><b>Pedís turno</b><span>Elegís el día y nos contás qué necesita tu vehículo.</span></li>
          <li><b>Aprobás el presupuesto</b><span>Te llega por WhatsApp. Elegís qué hacer y qué no, sin llamadas.</span></li>
          <li><b>Seguís el avance</b><span>Ves en qué etapa está, las fotos y cuándo pasar a retirarlo.</span></li>
        </ol>
      </section>

      <section className="rw-seccion" id="seguir">
        <div className="rw-taller-buscar">
          <div>
            <h2>Seguí tu vehículo</h2>
            <p>Pegá el link o el código que te mandamos por WhatsApp.</p>
          </div>
          <form onSubmit={seguir}>
            <input aria-label="Código de seguimiento" placeholder="Ej.: b7k2m9x4q8zt" value={buscar} onChange={(e) => { setBuscar(e.target.value); setErrorBuscar('') }} />
            <button className="rw-btn rw-btn--azul">Ver estado</button>
          </form>
          {errorBuscar && <p className="rw-error" role="alert">{errorBuscar}</p>}
          {recordadas.length > 0 && (
            <ul className="rw-taller-recordadas">
              {recordadas.map((r) => <li key={r.codigo}><Link to={`/web/taller/${r.codigo}`}>{r.numero} · {r.vehiculo}</Link></li>)}
            </ul>
          )}
        </div>
      </section>

      <section className="rw-seccion">
        <header><h2>Qué hacemos</h2></header>
        <div className="rw-taller-servicios">
          {SERVICIOS.map(([t, d], i) => (
            <article key={t}><span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><h3>{t}</h3><p>{d}</p></article>
          ))}
        </div>
      </section>

      <section className="rw-seccion rw-contacto" id="turno">
        <div>
          <h2>Pedí tu turno</h2>
          <p>Te confirmamos el día por WhatsApp. Si es urgente, <a href={wa('Hola, necesito un turno de taller urgente.')} target="_blank" rel="noreferrer">escribinos directo</a>.</p>
        </div>
        {codigo ? (
          <div className="rw-gracias" role="status">
            <p>¡Listo! Recibimos tu pedido. Te escribimos para confirmar el día.</p>
            <p>Guardá este link para seguir tu vehículo:</p>
            <Link className="rw-btn rw-btn--azul" to={`/web/taller/${codigo}`}>Ver mi turno</Link>
          </div>
        ) : (
          <form className="rw-form" onSubmit={pedirTurno}>
            <h2>Tu vehículo</h2>
            <label>Marca<input name="marca" required maxLength={40} /></label>
            <label>Modelo<input name="modelo" required maxLength={80} /></label>
            <label>Año<input name="anio" inputMode="numeric" maxLength={4} /></label>
            <label>Dominio (patente)<input name="dominio" maxLength={12} /></label>
            <label className="rw-ancho">¿Qué necesita?<textarea name="motivo" rows={3} required minLength={3} maxLength={1500} placeholder="Ej.: service de los 60.000 km y ruido al frenar" /></label>
            <label>Día que preferís<input name="fecha" type="date" min={hoy()} /></label>
            <label>Kilómetros<input name="km" inputMode="numeric" maxLength={9} /></label>
            <h2>Tus datos</h2>
            <label>Nombre<input name="nombre" required autoComplete="name" maxLength={80} /></label>
            <label>Teléfono (WhatsApp)<input name="telefono" type="tel" required autoComplete="tel" maxLength={30} /></label>
            <label className="rw-ancho">Email (opcional)<input name="email" type="email" autoComplete="email" maxLength={120} /></label>
            <input className="rw-trampa" name="sitio" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {error && <p className="rw-error" role="alert">{error}</p>}
            <button className="rw-btn rw-btn--azul" disabled={!!estado}>{estado ? 'Enviando…' : 'Pedir turno'}</button>
          </form>
        )}
      </section>
    </>
  )
}

const PASO_CORTO: Partial<Record<EstadoOrden, string>> = { presupuesto: 'Presupuesto', reparacion: 'Reparación', control: 'Control', listo: 'Listo' }

export function TallerSeguimiento() {
  const { codigo = '' } = useParams()
  const [orden, setOrden] = useState<OrdenPublica | null>(null)
  const [error, setError] = useState('')
  const [elegidos, setElegidos] = useState<Set<string>>(new Set())
  const [enviando, setEnviando] = useState(false)
  const [foto, setFoto] = useState<string | null>(null)
  const progreso = useRef<HTMLOListElement>(null)

  const cargar = useCallback(async () => {
    try {
      const o = await leerSeguimiento(codigo)
      setOrden(o)
      setError('')
      recordar({ codigo, numero: o.numero, vehiculo: o.vehiculo })
    } catch (e) {
      setError((e as Error).message)
    }
  }, [codigo])

  useEffect(() => {
    void cargar()
    // Se actualiza solo mientras la página está a la vista.
    const t = window.setInterval(() => document.visibilityState === 'visible' && void cargar(), 60_000)
    return () => window.clearInterval(t)
  }, [cargar])

  // En el celular la barra de pasos no entra: se corre sola hasta el paso actual.
  const estadoActual = orden?.estado
  useEffect(() => {
    const barra = progreso.current
    const actual = barra?.querySelector<HTMLElement>('[aria-current]')
    if (barra && actual) barra.scrollLeft = actual.offsetLeft - barra.offsetLeft - (barra.clientWidth - actual.clientWidth) / 2
  }, [estadoActual])

  const pendientes = useMemo(() => orden?.items.filter((i) => i.aprobado === null) ?? [], [orden])
  useEffect(() => setElegidos(new Set(pendientes.map((i) => i.id))), [pendientes])

  if (error && !orden)
    return (
      <section className="rw-seccion rw-taller-seg">
        <div className="rw-vacio">
          <h1>No encontramos esa orden</h1>
          <p>Revisá el link que te mandamos. Si el problema sigue, <a href={wa('Hola, no puedo ver el seguimiento de mi vehículo en el taller.')}>escribinos por WhatsApp</a>.</p>
          <Link className="rw-btn" to="/web/taller">Buscar con otro código</Link>
        </div>
      </section>
    )
  if (!orden) return <p className="rw-vacio">Buscando tu vehículo…</p>

  const c = cuentaOrden({ items: orden.items, pagos: [] })
  const saldo = Math.max(0, Math.round((c.total - orden.cobrado) * 100) / 100)
  const paso = pasoOrden(orden.estado)
  const elegidoTotal = pendientes.filter((i) => elegidos.has(i.id)).reduce((s, i) => s + subtotalItem(i), 0)
  const yaDecidido = c.total - c.pendiente
  const responder = async (ids: string[]) => {
    const texto = ids.length
      ? `Vas a aprobar ${ids.length} ${ids.length === 1 ? 'ítem' : 'ítems'} por ${formatoMonto(elegidoTotal, orden.moneda)}. ¿Confirmás?`
      : '¿Confirmás que no querés hacer ningún trabajo del presupuesto?'
    if (!window.confirm(texto)) return
    setEnviando(true)
    try {
      setOrden(await aprobarPresupuesto(codigo, ids))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }
  const alternar = (id: string) => setElegidos((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <section className="rw-seccion rw-taller-seg">
      <header className="rw-taller-cabecera" data-estado={orden.estado}>
        <div>
          <p className="rw-taller-sobre">Orden {orden.numero}{orden.dominio && ` · ${orden.dominio}`}</p>
          <h1>{orden.vehiculo}</h1>
          <p className="rw-taller-estado"><b>{ETIQUETA_ORDEN[orden.estado]}</b>{TEXTO_CLIENTE[orden.estado]}</p>
          {orden.fecha_prometida && orden.estado !== 'entregado' && orden.estado !== 'cancelado' && (
            <p className="rw-taller-fecha">Lo tenemos listo el <b>{formatoFecha(orden.fecha_prometida)}</b></p>
          )}
        </div>
        <a className="rw-btn rw-btn--wa" href={wa(`Hola, consulto por mi orden ${orden.numero} (${orden.vehiculo}).`)} target="_blank" rel="noreferrer">Consultar por WhatsApp</a>
      </header>

      {paso >= 0 && (
        <ol ref={progreso} className="rw-taller-progreso" aria-label="Avance">
          {PASOS_ORDEN.map((e, i) => (
            <li key={e} data-hecho={i < paso} data-actual={i === paso} aria-current={i === paso ? 'step' : undefined}>
              <span aria-hidden="true">{i < paso ? '✓' : i + 1}</span>
              {orden.estado === 'repuestos' && e === 'reparacion' ? 'Esperando repuestos' : PASO_CORTO[e] ?? ETIQUETA_ORDEN[e]}
            </li>
          ))}
        </ol>
      )}

      {error && <p className="rw-error" role="alert">{error}</p>}

      <div className="rw-taller-grilla">
        <div>
          {orden.estado === 'presupuesto' && pendientes.length > 0 && (
            <div className="rw-taller-aprobar">
              <h2>Tu presupuesto espera respuesta</h2>
              <p>Marcá lo que querés que hagamos. Lo que no marques no se hace ni se cobra.</p>
              <ul>
                {pendientes.map((i) => (
                  <li key={i.id}>
                    <label>
                      <input type="checkbox" checked={elegidos.has(i.id)} onChange={() => alternar(i.id)} />
                      <span><b>{i.descripcion}</b><small>{i.tipo === 'repuesto' ? 'Repuesto' : 'Mano de obra'}{i.cantidad !== 1 && ` · ${i.cantidad} unidades`}</small></span>
                      <strong>{formatoMonto(subtotalItem(i), orden.moneda)}</strong>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="rw-taller-total">Total a aprobar <strong>{formatoMonto(elegidoTotal + yaDecidido, orden.moneda)}</strong></p>
              <div className="rw-botones">
                <button type="button" className="rw-btn rw-btn--azul" disabled={enviando || !elegidos.size} onClick={() => responder([...elegidos])}>
                  {enviando ? 'Enviando…' : elegidos.size === pendientes.length ? 'Aprobar todo' : `Aprobar ${elegidos.size} de ${pendientes.length}`}
                </button>
                <button type="button" className="rw-btn" disabled={enviando} onClick={() => responder([])}>No hacer nada</button>
              </div>
            </div>
          )}

          {(orden.diagnostico || orden.motivo) && (
            <div className="rw-taller-caja">
              <h2>El trabajo</h2>
              <p><b>Pediste:</b> {orden.motivo}</p>
              {orden.diagnostico && <p><b>Diagnóstico:</b> {orden.diagnostico}</p>}
            </div>
          )}

          {orden.items.length > 0 && orden.estado !== 'presupuesto' && (
            <div className="rw-taller-caja">
              <h2>Detalle</h2>
              <ul className="rw-taller-items">
                {orden.items.map((i) => (
                  <li key={i.id} data-aprobado={String(i.aprobado)}>
                    <span>{i.descripcion}{i.aprobado === false && <small> · no se hace</small>}</span>
                    <span>{formatoMonto(subtotalItem(i), orden.moneda)}</span>
                  </li>
                ))}
              </ul>
              <dl>
                <dt>Total</dt><dd>{formatoMonto(c.total, orden.moneda)}</dd>
                {orden.cobrado > 0 && <><dt>Pagado</dt><dd>{formatoMonto(orden.cobrado, orden.moneda)}</dd></>}
                {orden.cobrado > 0 && <><dt>Saldo</dt><dd>{formatoMonto(saldo, orden.moneda)}</dd></>}
              </dl>
            </div>
          )}

          {orden.fotos.length > 0 && (
            <div className="rw-taller-caja">
              <h2>Fotos</h2>
              <div className="rw-taller-fotos">
                {orden.fotos.map((f, i) => <button key={f} type="button" onClick={() => setFoto(f)} aria-label={`Ampliar foto ${i + 1}`}><img src={f} alt="" loading="lazy" /></button>)}
              </div>
            </div>
          )}
        </div>

        <aside className="rw-taller-caja">
          <h2>Novedades</h2>
          <ol className="rw-taller-linea">
            {orden.novedades.map((n, i) => (
              <li key={i}>
                <time dateTime={n.fecha}>{new Date(n.fecha).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
                <p>{n.texto}</p>
              </li>
            ))}
          </ol>
          <p className="rw-taller-nota">La página se actualiza sola. Ingresó el {formatoFecha(orden.creado_en.slice(0, 10))}.</p>
        </aside>
      </div>

      {foto && (
        <div className="rw-taller-visor" role="dialog" aria-label="Foto ampliada" onClick={() => setFoto(null)}>
          <img src={foto} alt="" />
          <button type="button" className="rw-btn" onClick={() => setFoto(null)}>Cerrar</button>
        </div>
      )}
    </section>
  )
}
