import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CircleCheck, Plus, RefreshCw } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useColeccion } from '../../features/concesionaria/almacen'
import BotonAgregarAuto from '../../features/concesionaria/ingreso/BotonAgregarAuto'
import { ETIQUETA_OPERACION, formatoFecha, formatoMonto, hoy, nombreVehiculo, sumarDias } from '../../features/concesionaria/logica'
import type { EstadoOperacion, TipoEvento } from '../../features/concesionaria/tipos'
import { ADMIN_MODULE_CATALOG, canUserAccessModule, resolveModuleNavigatePath, type AdminModuleDef } from './adminModuleCatalog'
import AdminPanelUtilBar from './AdminPanelUtilBar'
import { agruparModulos } from './gruposModulos'
import { abreAparte, iconoModulo } from './iconosModulos'
import { enTaller, pendientesInicio, proximasCitas, type KpisTablero } from './pendientes'
import './AdminModulePanel.css'

/** Inicio de gerencia y administración: qué hay que resolver hoy, cómo viene el negocio y todos los módulos. */

type Props = {
  kpis?: KpisTablero
  onNavigateToMensajeria?: () => void
  onNavigateToChat?: () => void
  onRefreshData?: () => void
  onPlotAI?: () => void
  onBackup?: () => void
  onPdf?: () => void
  backupLoading?: boolean
  pdfLoading?: boolean
}

const ETAPAS: EstadoOperacion[] = ['presupuesto', 'reservada', 'documentacion', 'facturada']
const ETIQUETA_EVENTO: Record<TipoEvento, string> = { prueba: 'Prueba de manejo', entrega: 'Entrega', registro: 'Registro', visita: 'Visita' }

const saludo = (h = new Date().getHours()) => (h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches')
/** «LASROCAS» → «Lasrocas». Los nombres ya bien escritos quedan igual. */
const nombrePropio = (s: string) => (s === s.toUpperCase() || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : s)

export default function AdminModulePanel({ kpis, onNavigateToMensajeria, onNavigateToChat, onRefreshData, onPlotAI, onBackup, onPdf, backupLoading, pdfLoading }: Props) {
  const { usuario, nombreVisible } = useAuth()
  const navigate = useNavigate()
  const vehiculos = useColeccion('vehiculos')
  const operaciones = useColeccion('operaciones')
  const ordenes = useColeccion('ordenes')
  const consultas = useColeccion('consultas')
  const tasaciones = useColeccion('tasaciones')
  const tramites = useColeccion('tramites')
  const agenda = useColeccion('agenda')
  const todas = [vehiculos, operaciones, ordenes, consultas, tasaciones, tramites, agenda]
  const cargando = todas.some((c) => c.cargando)
  const error = todas.find((c) => c.error)?.error

  const hoyISO = hoy()
  const pendientes = useMemo(
    () => pendientesInicio({
      vehiculos: vehiculos.filas, operaciones: operaciones.filas, ordenes: ordenes.filas, consultas: consultas.filas,
      tasaciones: tasaciones.filas, tramites: tramites.filas, agenda: agenda.filas
    }, kpis, hoyISO),
    [vehiculos.filas, operaciones.filas, ordenes.filas, consultas.filas, tasaciones.filas, tramites.filas, agenda.filas, kpis, hoyISO]
  )
  const citas = useMemo(() => proximasCitas(agenda.filas, hoyISO), [agenda.filas, hoyISO])
  const ultimos = useMemo(
    () => vehiculos.filas
      .filter((v) => v.origen !== 'catalogo' && v.estado === 'disponible' && v.fotos.length)
      .sort((a, b) => (b.fecha_ingreso ?? b.creado_en).localeCompare(a.fecha_ingreso ?? a.creado_en))
      .slice(0, 7),
    [vehiculos.filas]
  )
  const [portada, ...recientes] = ultimos

  const enSalon = vehiculos.filas.filter((v) => v.origen !== 'catalogo')
  const abiertas = operaciones.filas.filter((o) => ETAPAS.includes(o.estado))
  const cifra = (c: { cargando: boolean; error: string }, n: number) => (c.cargando || c.error ? '–' : n.toLocaleString('es-AR'))
  const cifras = [
    { label: 'autos disponibles', valor: cifra(vehiculos, enSalon.filter((v) => v.estado === 'disponible').length), ruta: '/vehiculos' },
    { label: 'reservados', valor: cifra(vehiculos, enSalon.filter((v) => v.estado === 'reservado').length), ruta: '/vehiculos' },
    { label: 'operaciones abiertas', valor: cifra(operaciones, abiertas.length), ruta: '/operaciones' },
    { label: 'autos en el taller', valor: cifra(ordenes, enTaller(ordenes.filas)), ruta: '/taller' }
  ]

  const grupos = agruparModulos(ADMIN_MODULE_CATALOG.filter((m) => canUserAccessModule(usuario, m)))
  const acciones: Partial<Record<NonNullable<AdminModuleDef['action']>, { hacer?: () => void; ocupado?: boolean }>> = {
    plotai: { hacer: onPlotAI },
    backup: { hacer: onBackup, ocupado: backupLoading },
    pdf: { hacer: onPdf, ocupado: pdfLoading }
  }
  const actualizar = () => {
    onRefreshData?.()
    todas.forEach((c) => void c.recargar())
  }
  const cuando = (f: string) => (f === hoyISO ? 'Hoy' : f === sumarDias(hoyISO, 1) ? 'Mañana' : formatoFecha(f).slice(0, 5))

  return (
    <main className="ini">
      <BotonAgregarAuto className="ini-agregar">
        <Plus size={26} aria-hidden="true" />
        <span><b>Agregar auto</b><small>Revisalo en 3D y mandalo al taller</small></span>
        <ArrowRight size={22} aria-hidden="true" />
      </BotonAgregarAuto>
      <header className="ini-portada">
        {portada && (
          <button type="button" className="ini-foto" onClick={() => navigate(`/vehiculos?id=${encodeURIComponent(portada.id)}`)}>
            <img src={portada.fotos[0]} alt="" />
            <span>{nombreVehiculo(portada)} <b>{formatoMonto(portada.precio, portada.moneda)}</b></span>
          </button>
        )}
        <div className="ini-saludo">
          <div className="ini-barra">
            <AdminPanelUtilBar onNavigateToMensajeria={onNavigateToMensajeria} onNavigateToChat={onNavigateToChat} />
            <button type="button" className="amp-util-btn" onClick={actualizar} aria-label="Actualizar los datos" title="Actualizar los datos">
              <RefreshCw size={19} aria-hidden="true" />
            </button>
          </div>
          <h1>{saludo()}, {nombrePropio(nombreVisible.split(' ')[0] || 'equipo')}</h1>
          <p>{new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <ul className="ini-cifras">
            {cifras.map((c) => (
              <li key={c.label}><Link to={c.ruta}><strong>{c.valor}</strong>{c.label}</Link></li>
            ))}
          </ul>
        </div>
      </header>

      {error && <p className="ini-error" role="alert">No pudimos traer todos los datos: {error} <button type="button" onClick={actualizar}>Reintentar</button></p>}

      <div className="ini-dia">
        <section className="ini-panel">
          <h2>Para resolver</h2>
          {pendientes.length ? (
            <ul className="ini-pendientes">
              {pendientes.map((p) => (
                <li key={p.id}>
                  <Link to={p.ruta} data-urgente={p.urgente || undefined}>
                    <strong>{p.cantidad}</strong>
                    <span><b>{p.texto}</b><small>{p.detalle}</small></span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ini-vacio">
              {cargando ? 'Buscando pendientes…' : error ? 'Sin todos los datos no podemos armar la lista.' : <><CircleCheck size={22} aria-hidden="true" /> No hay nada pendiente.</>}
            </p>
          )}
        </section>

        <div className="ini-lado">
          <section className="ini-panel">
            <h2>Agenda <Link to="/agenda">Ver todo</Link></h2>
            {citas.length ? (
              <ol className="ini-agenda">
                {citas.slice(0, 5).map((e) => (
                  <li key={e.id}>
                    <time dateTime={`${e.fecha.slice(0, 10)}T${e.hora}`}><b>{e.hora.slice(0, 5)}</b>{cuando(e.fecha.slice(0, 10))}</time>
                    <span><b>{ETIQUETA_EVENTO[e.tipo]}</b><small>{[e.cliente, e.vehiculo_desc].filter(Boolean).join(', ')}</small></span>
                  </li>
                ))}
              </ol>
            ) : <p className="ini-vacio">{agenda.cargando ? 'Cargando la agenda…' : agenda.error ? 'No pudimos traer la agenda.' : 'No hay citas próximas.'}</p>}
          </section>

          <section className="ini-panel">
            <h2>Operaciones en curso <Link to="/operaciones">Ver todo</Link></h2>
            <ol className="ini-etapas">
              {ETAPAS.map((e) => {
                const n = abiertas.filter((o) => o.estado === e).length
                return (
                  <li key={e} data-vacia={!n || undefined}>
                    <strong>{cifra(operaciones, n)}</strong>{ETIQUETA_OPERACION[e]}
                  </li>
                )
              })}
            </ol>
          </section>
        </div>
      </div>

      {recientes.length > 0 && (
        <section className="ini-seccion">
          <h2>Últimos ingresos <Link to="/vehiculos">Ver el stock</Link></h2>
          <ul className="ini-autos">
            {recientes.map((v) => (
              <li key={v.id}>
                <Link to={`/vehiculos?id=${encodeURIComponent(v.id)}`}>
                  <img src={v.fotos[0]} alt="" loading="lazy" />
                  <span>{nombreVehiculo(v)}</span>
                  <b>{formatoMonto(v.precio, v.moneda)}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ini-seccion">
        <h2>Departamentos</h2>
        <div className="ini-modulos">
          {grupos.map((g) => (
            <div key={g.id}>
              <h3>{g.titulo}</h3>
              {g.subgrupos.map((s) => (
              <div key={s.id}>
              {s.titulo && <h4>{s.titulo}</h4>}
              <ul>
                {s.items.map((m) => {
                  const Icono = iconoModulo(m.id)
                  const accion = m.action && acciones[m.action]
                  const aparte = abreAparte(m)
                  return (
                    <li key={m.id}>
                      {m.action ? (
                        <button type="button" title={m.description} disabled={!accion?.hacer || accion.ocupado} onClick={() => accion?.hacer?.()}>
                          <Icono size={18} aria-hidden="true" />{accion?.ocupado ? 'Preparando…' : m.title}
                        </button>
                      ) : (
                        <Link to={aparte ? m.path : resolveModuleNavigatePath(m)} title={m.description} reloadDocument={aparte} target={aparte ? '_blank' : undefined} rel={aparte ? 'noreferrer' : undefined}>
                          <Icono size={18} aria-hidden="true" />{m.title}
                        </Link>
                      )}
                    </li>
                  )
                })}
              </ul>
              </div>
              ))}
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
