import { useMemo, type ComponentProps } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CircleCheck, Plus, RefreshCw } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useColeccion, useSesion } from '../../features/concesionaria/almacen'
import { useLocal } from '../../features/local/datos'
import { puedeLocal } from '../../features/local/logica'
import BotonAgregarAuto from '../../features/concesionaria/ingreso/BotonAgregarAuto'
import { formatoFecha, formatoMonto, hoy, nombreVehiculo, sumarDias } from '../../features/concesionaria/logica'
import type { EstadoOperacion, TipoEvento } from '../../features/concesionaria/tipos'
import { ADMIN_MODULE_CATALOG, canUserAccessModule } from './adminModuleCatalog'
import AdminPanelUtilBar from './AdminPanelUtilBar'
import autoInicio from './auto-inicio.webp'
import Departamentos from './Departamentos'
import { agruparModulos } from './gruposModulos'
import { avisosPorRuta, enTaller, pendientesInicio, proximasCitas, type KpisTablero } from './pendientes'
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

const ETAPAS: Array<[EstadoOperacion, string]> = [['presupuesto', 'en presupuesto'], ['reservada', 'reservados'], ['documentacion', 'en trámite'], ['facturada', 'facturados']]
const ETIQUETA_EVENTO: Record<TipoEvento, string> = { prueba: 'Prueba de manejo', entrega: 'Entrega', registro: 'Registro', visita: 'Visita' }

const saludo = (h = new Date().getHours()) => (h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches')
/** «LASROCAS» → «Lasrocas». Los nombres ya bien escritos quedan igual. */
const nombrePropio = (s: string) => (s === s.toUpperCase() || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : s)

export default function AdminModulePanel({ kpis, onNavigateToMensajeria, onNavigateToChat, onRefreshData, onPlotAI, onBackup, onPdf, backupLoading, pdfLoading }: Props) {
  const { usuario, nombreVisible } = useAuth()
  const vehiculos = useColeccion('vehiculos')
  const operaciones = useColeccion('operaciones')
  const ordenes = useColeccion('ordenes')
  const consultas = useColeccion('consultas')
  const tasaciones = useColeccion('tasaciones')
  const tramites = useColeccion('tramites')
  const agenda = useColeccion('agenda')
  // No entra en `todas`: si el local todavía no tiene sus tablas, el Inicio sigue igual.
  const ventasLocal = useLocal('ventas', puedeLocal(useSesion()))
  const todas = [vehiculos, operaciones, ordenes, consultas, tasaciones, tramites, agenda]
  const cargando = todas.some((c) => c.cargando)
  const error = todas.find((c) => c.error)?.error

  const hoyISO = hoy()
  const pendientes = useMemo(
    () => pendientesInicio({
      vehiculos: vehiculos.filas, operaciones: operaciones.filas, ordenes: ordenes.filas, consultas: consultas.filas,
      tasaciones: tasaciones.filas, tramites: tramites.filas, agenda: agenda.filas, ventasLocal: ventasLocal.filas
    }, kpis, hoyISO),
    [vehiculos.filas, operaciones.filas, ordenes.filas, consultas.filas, tasaciones.filas, tramites.filas, agenda.filas, ventasLocal.filas, kpis, hoyISO]
  )
  const avisos = useMemo(() => avisosPorRuta(pendientes), [pendientes])
  const citas = useMemo(() => proximasCitas(agenda.filas, hoyISO), [agenda.filas, hoyISO])
  const ultimos = useMemo(
    () => vehiculos.filas
      .filter((v) => v.origen !== 'catalogo' && v.estado === 'disponible' && v.fotos.length)
      .sort((a, b) => (b.fecha_ingreso ?? b.creado_en).localeCompare(a.fecha_ingreso ?? a.creado_en))
      .slice(0, 6),
    [vehiculos.filas]
  )

  const enSalon = vehiculos.filas.filter((v) => v.origen !== 'catalogo')
  const cifra = (c: { cargando: boolean; error: string }, n: number) => (c.cargando || c.error ? '–' : n.toLocaleString('es-AR'))
  /** El camino de un auto: del salón a la entrega, y los que están en el taller. */
  const estado = [
    { label: 'disponibles', valor: cifra(vehiculos, enSalon.filter((v) => v.estado === 'disponible').length), ruta: '/vehiculos' },
    ...ETAPAS.map(([e, label]) => ({ label, valor: cifra(operaciones, operaciones.filas.filter((o) => o.estado === e).length), ruta: '/operaciones' })),
    { label: 'en el taller', valor: cifra(ordenes, enTaller(ordenes.filas)), ruta: '/taller' }
  ]

  const grupos = agruparModulos(ADMIN_MODULE_CATALOG.filter((m) => canUserAccessModule(usuario, m)))
  const acciones: ComponentProps<typeof Departamentos>['acciones'] = {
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
      <header className="ini-portada">
        <img src={autoInicio} alt="" width={2000} height={625} />
        <div className="ini-tope">
          <img className="ini-logo" src="/rubia-logo-blanco.png" alt="Rubia Motors" width={900} height={158} />
          <div className="ini-barra">
            <AdminPanelUtilBar onNavigateToMensajeria={onNavigateToMensajeria} onNavigateToChat={onNavigateToChat} />
            <button type="button" className="amp-util-btn" onClick={actualizar} aria-label="Actualizar los datos" title="Actualizar los datos">
              <RefreshCw size={19} aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="ini-fecha">{new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{saludo()}, {nombrePropio(nombreVisible.split(' ')[0] || 'equipo')}</h1>
        <BotonAgregarAuto className="ini-agregar">
          <Plus size={24} aria-hidden="true" />
          <span><b>Agregar auto</b><small>Revisalo en 3D y mandalo al taller</small></span>
        </BotonAgregarAuto>
        <ul className="ini-estado">
          {estado.map((c) => (
            <li key={c.label} data-cero={c.valor === '0' || undefined}><Link to={c.ruta}><strong>{c.valor}</strong>{c.label}</Link></li>
          ))}
        </ul>
      </header>

      {error && <p className="ini-error" role="alert">No pudimos traer todos los datos: {error} <button type="button" onClick={actualizar}>Reintentar</button></p>}

      <div className="ini-dia">
        <section>
          <h2>Para resolver</h2>
          <div className="ini-tarjeta">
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
          </div>
        </section>

        <section>
          <h2>Agenda <Link to="/agenda">Ver todo</Link></h2>
          <div className="ini-tarjeta">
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
          </div>
        </section>
      </div>

      {ultimos.length > 0 && (
        <section className="ini-seccion">
          <h2>Últimos ingresos <Link to="/vehiculos">Ver el stock</Link></h2>
          <ul className="ini-autos">
            {ultimos.map((v) => (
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
        <Departamentos grupos={grupos} avisos={avisos} acciones={acciones} />
      </section>
    </main>
  )
}
