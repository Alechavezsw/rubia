import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  History,
  Inbox,
  KeyRound,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  Server,
  ShoppingCart,
  Sparkles,
  Users,
  Wallet,
  Wrench,
  X
} from 'lucide-react'
import {
  guardarConfiguracion,
  obtenerConfiguracion,
  type ItemConfiguracion,
  type RespuestaConfiguracion
} from '../features/configuracion/configSistema'
import './ErpConfiguracionesPage.css'

/**
 * Administración → Configuraciones: todo lo configurable de Rubia Motors en un solo lugar.
 * - Ajustes propios (tabla configuracion_sistema), con historial de cambios.
 * - Accesos a las pantallas de configuración que ya existían (AFIP, condiciones de venta, comisiones…).
 * - Variables del servidor en solo lectura (los secretos solo dicen si están cargados).
 */

const ICONOS: Record<string, typeof Building2> = {
  building: Building2,
  cart: ShoppingCart,
  inbox: Inbox,
  alert: AlertTriangle,
  spark: Sparkles,
  wallet: Wallet,
  users: Users
}

/** Pantallas de configuración que ya existen, ordenadas por área. */
const PANTALLAS: Array<{ grupo: string; titulo: string; descripcion: string; ruta: string }> = [
  { grupo: 'empresa', titulo: 'Datos fiscales y AFIP', descripcion: 'Razón social, CUIT, punto de venta, certificado y ambiente de facturación.', ruta: '/erp/configuracion-afip' },
  { grupo: 'empresa', titulo: 'Usuarios y roles', descripcion: 'Altas, bajas, contraseñas y permisos del equipo.', ruta: '/usuarios' },
  { grupo: 'empresa', titulo: 'Impresoras', descripcion: 'Impresoras del local y la del tótem.', ruta: '/impresoras' },
  { grupo: 'ventas', titulo: 'Condiciones de venta', descripcion: 'Medios de pago, cuentas para transferencia, cheques y QR de Mercado Pago.', ruta: '/erp/admin/condiciones-venta' },
  { grupo: 'ventas', titulo: 'IVA, recargos y listas de precio', descripcion: 'En Ventas → Lista de precios → Ajustes de precios.', ruta: '/ventas' },
  { grupo: 'ventas', titulo: 'Comisiones de vendedores', descripcion: 'Base de cálculo, momento y porcentaje por vendedor.', ruta: '/erp/comisiones' },
  { grupo: 'ventas', titulo: 'CAI de remitos', descripcion: 'Código de autorización y numeración de remitos.', ruta: '/remitos' },
  { grupo: 'plotai', titulo: 'Consumo de IA', descripcion: 'Gasto de Claude por persona, función y día.', ruta: '/erp/uso-ia' },
  { grupo: 'tesoreria', titulo: 'Cuentas bancarias', descripcion: 'Bancos y cuentas de la empresa.', ruta: '/erp/tesoreria/cuentas' },
  { grupo: 'tesoreria', titulo: 'Plan de cuentas', descripcion: 'Cuentas contables y asientos modelo.', ruta: '/erp/plan-cuentas' },
  { grupo: 'tesoreria', titulo: 'Índices de inflación', descripcion: 'Índices para ajuste por inflación.', ruta: '/erp/asientos/herramientas' },
  { grupo: 'tesoreria', titulo: 'Depósitos de stock', descripcion: 'Depósitos y ubicaciones del inventario.', ruta: '/erp/stock' },
  { grupo: 'tesoreria', titulo: 'Cajas', descripcion: 'Cajas del sistema, fondo fijo y tolerancia de diferencia.', ruta: '/caja/dashboard/admin' },
  { grupo: 'rrhh', titulo: 'Horarios y turnos', descripcion: 'Horario de cada empleado y turnos rotativos.', ruta: '/rrhh/horarios' },
  { grupo: 'rrhh', titulo: 'Puestos y organigrama', descripcion: 'Puestos de trabajo y su jerarquía.', ruta: '/rrhh/organigrama' }
]

type Vista = { tipo: 'grupo'; id: string } | { tipo: 'servidor' } | { tipo: 'historial' }

const fechaHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

function mostrarValor(item: Pick<ItemConfiguracion, 'tipo' | 'unidad' | 'opciones'>, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (item.tipo === 'booleano') return v ? 'Sí' : 'No'
  if (item.tipo === 'lista') return Array.isArray(v) ? v.join(', ') : String(v)
  if (item.tipo === 'opcion') return item.opciones?.find((o) => o.valor === v)?.label ?? String(v)
  return `${String(v)}${item.unidad ? ` ${item.unidad}` : ''}`
}

const iguales = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export default function ErpConfiguracionesPage() {
  const navigate = useNavigate()
  const [datos, setDatos] = useState<RespuestaConfiguracion | null>(null)
  const [error, setError] = useState('')
  const [vista, setVista] = useState<Vista>({ tipo: 'grupo', id: 'empresa' })
  const [busqueda, setBusqueda] = useState('')
  /** Cambios sin guardar: clave → valor nuevo (null = volver al por defecto). */
  const [borrador, setBorrador] = useState<Record<string, unknown>>({})
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState('')

  const cargar = useCallback(async () => {
    setError('')
    try {
      setDatos(await obtenerConfiguracion())
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const editable = !!datos?.puede_editar
  const pendientes = Object.keys(borrador).length

  // Avisar antes de salir con cambios sin guardar.
  useEffect(() => {
    if (!pendientes) return
    const f = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', f)
    return () => window.removeEventListener('beforeunload', f)
  }, [pendientes])

  const valorDe = (i: ItemConfiguracion) => (i.clave in borrador ? (borrador[i.clave] === null ? i.defecto : borrador[i.clave]) : i.valor)

  const cambiar = (i: ItemConfiguracion, v: unknown) => {
    setAviso('')
    setBorrador((b) => {
      const n = { ...b }
      // Si vuelve a quedar como está guardado, deja de ser un cambio.
      if (iguales(v, i.valor)) delete n[i.clave]
      else n[i.clave] = v
      return n
    })
  }

  const restaurar = (i: ItemConfiguracion) => {
    setAviso('')
    setBorrador((b) => {
      const n = { ...b }
      if (!i.modificado) delete n[i.clave]
      else n[i.clave] = null
      return n
    })
  }

  const guardar = async () => {
    if (!pendientes) return
    setGuardando(true)
    setError('')
    try {
      // Las listas llegan como texto del textarea: se mandan como array.
      const cambios: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(borrador)) {
        const item = datos?.items.find((i) => i.clave === k)
        cambios[k] = item?.tipo === 'lista' && typeof v === 'string' ? v.split('\n') : v
      }
      await guardarConfiguracion(cambios)
      setBorrador({})
      setDatos(await obtenerConfiguracion())
      setAviso(`Listo: ${pendientes} ${pendientes === 1 ? 'cambio guardado' : 'cambios guardados'}. En el servidor rige en menos de un minuto.`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  const q = busqueda.trim().toLowerCase()
  const itemsVisibles = useMemo(() => {
    if (!datos) return []
    if (q) return datos.items.filter((i) => `${i.titulo} ${i.descripcion} ${i.aplica} ${i.clave}`.toLowerCase().includes(q))
    return vista.tipo === 'grupo' ? datos.items.filter((i) => i.grupo === vista.id) : []
  }, [datos, q, vista])
  const pantallasVisibles = useMemo(() => {
    if (q) return PANTALLAS.filter((p) => `${p.titulo} ${p.descripcion}`.toLowerCase().includes(q))
    return vista.tipo === 'grupo' ? PANTALLAS.filter((p) => p.grupo === vista.id) : []
  }, [q, vista])

  const grupoActual = vista.tipo === 'grupo' ? datos?.grupos.find((g) => g.id === vista.id) : null
  const modificadosPorGrupo = useMemo(() => {
    const m = new Map<string, number>()
    for (const i of datos?.items || []) if (i.modificado) m.set(i.grupo, (m.get(i.grupo) || 0) + 1)
    return m
  }, [datos])
  const pendientesPorGrupo = useMemo(() => {
    const m = new Map<string, number>()
    for (const k of Object.keys(borrador)) {
      const g = datos?.items.find((i) => i.clave === k)?.grupo
      if (g) m.set(g, (m.get(g) || 0) + 1)
    }
    return m
  }, [borrador, datos])

  const control = (i: ItemConfiguracion) => {
    const v = valorDe(i)
    const dis = !editable || guardando
    switch (i.tipo) {
      case 'booleano':
        return (
          <button
            type="button"
            role="switch"
            aria-checked={!!v}
            aria-label={i.titulo}
            className={`cfg-switch${v ? ' is-on' : ''}`}
            disabled={dis}
            onClick={() => cambiar(i, !v)}
          >
            <span />
          </button>
        )
      case 'opcion':
        return (
          <select value={String(v ?? '')} disabled={dis} onChange={(e) => cambiar(i, e.target.value)} aria-label={i.titulo}>
            {i.opciones?.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.label}
              </option>
            ))}
          </select>
        )
      case 'lista':
        return (
          <textarea
            rows={Math.min(8, Math.max(3, (Array.isArray(v) ? v.length : String(v).split('\n').length) + 1))}
            value={Array.isArray(v) ? v.join('\n') : String(v ?? '')}
            disabled={dis}
            onChange={(e) => cambiar(i, e.target.value.split('\n'))}
            aria-label={i.titulo}
          />
        )
      case 'texto_largo':
        return <textarea rows={4} value={String(v ?? '')} disabled={dis} onChange={(e) => cambiar(i, e.target.value)} aria-label={i.titulo} />
      case 'hora':
        return <input type="time" value={String(v ?? '')} disabled={dis} onChange={(e) => cambiar(i, e.target.value)} aria-label={i.titulo} />
      case 'numero':
        return (
          <span className="cfg-numero">
            <input
              type="number"
              inputMode="decimal"
              min={i.min}
              max={i.max}
              step={i.paso ?? 1}
              value={v === '' || v == null ? '' : String(v)}
              disabled={dis}
              onChange={(e) => cambiar(i, e.target.value === '' ? '' : Number(e.target.value))}
              aria-label={i.titulo}
            />
            {i.unidad && <span>{i.unidad}</span>}
          </span>
        )
      default:
        return <input type="text" value={String(v ?? '')} disabled={dis} onChange={(e) => cambiar(i, e.target.value)} aria-label={i.titulo} />
    }
  }

  return (
    <div className="cfg">
      <header className="cfg__head">
        <div>
          <button type="button" className="cfg__volver" onClick={() => navigate('/erp/admin')}>
            <ArrowLeft size={14} /> Administración
          </button>
          <h1>Configuraciones</h1>
          <p>Todo lo que se puede ajustar de Rubia Motors, en un solo lugar.</p>
        </div>
        <label className="cfg__buscar">
          <Search size={15} aria-hidden />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar un ajuste… (ej. horario, descuento, modelo)" aria-label="Buscar configuración" />
          {busqueda && (
            <button type="button" onClick={() => setBusqueda('')} aria-label="Limpiar búsqueda">
              <X size={14} />
            </button>
          )}
        </label>
      </header>

      {datos && !editable && (
        <div className="cfg__aviso cfg__aviso--info">
          <Lock size={14} /> Podés ver las configuraciones; solo administración o gerencia pueden cambiarlas.
        </div>
      )}
      {error && (
        <div className="cfg__aviso cfg__aviso--error">
          <AlertTriangle size={14} /> {error}
        </div>
      )}
      {aviso && (
        <div className="cfg__aviso cfg__aviso--ok">
          <Check size={14} /> {aviso}
        </div>
      )}

      {!datos && !error ? (
        <div className="cfg__cargando">
          <Loader2 size={18} className="spin" /> Cargando configuraciones…
        </div>
      ) : datos ? (
        <div className="cfg__cuerpo">
          <nav className="cfg__nav" aria-label="Secciones">
            {datos.grupos.map((g) => {
              const Icono = ICONOS[g.icono] || Wrench
              const activo = !q && vista.tipo === 'grupo' && vista.id === g.id
              return (
                <button key={g.id} type="button" className={activo ? 'is-on' : ''} onClick={() => { setBusqueda(''); setVista({ tipo: 'grupo', id: g.id }) }}>
                  <Icono size={16} aria-hidden />
                  <span>{g.titulo}</span>
                  {pendientesPorGrupo.get(g.id) ? (
                    <em className="is-pendiente" title="Cambios sin guardar">{pendientesPorGrupo.get(g.id)}</em>
                  ) : modificadosPorGrupo.get(g.id) ? (
                    <em title="Ajustes distintos al valor por defecto">{modificadosPorGrupo.get(g.id)}</em>
                  ) : null}
                </button>
              )
            })}
            <hr />
            {editable && (
              <>
                <button type="button" className={!q && vista.tipo === 'servidor' ? 'is-on' : ''} onClick={() => { setBusqueda(''); setVista({ tipo: 'servidor' }) }}>
                  <Server size={16} aria-hidden />
                  <span>Servidor e integraciones</span>
                </button>
                <button type="button" className={!q && vista.tipo === 'historial' ? 'is-on' : ''} onClick={() => { setBusqueda(''); setVista({ tipo: 'historial' }) }}>
                  <History size={16} aria-hidden />
                  <span>Historial de cambios</span>
                </button>
              </>
            )}
          </nav>

          <main className="cfg__main">
            {q ? (
              <div className="cfg__titulo">
                <h2>Resultados para «{busqueda.trim()}»</h2>
                <p>
                  {itemsVisibles.length + pantallasVisibles.length
                    ? `${itemsVisibles.length} ajuste${itemsVisibles.length === 1 ? '' : 's'} y ${pantallasVisibles.length} pantalla${pantallasVisibles.length === 1 ? '' : 's'}`
                    : 'No encontramos nada con esa palabra.'}
                </p>
              </div>
            ) : grupoActual ? (
              <div className="cfg__titulo">
                <h2>{grupoActual.titulo}</h2>
                <p>{grupoActual.descripcion}</p>
              </div>
            ) : null}

            {(q || vista.tipo === 'grupo') && (
              <>
                {itemsVisibles.length > 0 && (
                  <ul className="cfg__items">
                    {itemsVisibles.map((i) => {
                      const sinGuardar = i.clave in borrador
                      const distintoDefecto = !iguales(valorDe(i), i.defecto)
                      return (
                        <li key={i.clave} className={sinGuardar ? 'is-sin-guardar' : ''}>
                          <div className="cfg__item-txt">
                            <strong>
                              {i.titulo}
                              {sinGuardar ? <span className="cfg__chip is-pendiente">Sin guardar</span> : i.modificado ? <span className="cfg__chip">Personalizado</span> : null}
                            </strong>
                            <p>{i.descripcion}</p>
                            <small>
                              Aplica en: {i.aplica}
                              {distintoDefecto && <> · Por defecto: {mostrarValor(i, i.defecto)}</>}
                              {i.modificado && i.actualizado_por && !sinGuardar && (
                                <>
                                  {' '}
                                  · Cambiado por {i.actualizado_por} el {fechaHora(i.actualizado_at)}
                                </>
                              )}
                            </small>
                          </div>
                          <div className="cfg__item-control">
                            {control(i)}
                            {editable && distintoDefecto && (
                              <button type="button" className="cfg__restaurar" onClick={() => restaurar(i)} title="Volver al valor por defecto">
                                <RotateCcw size={13} /> Por defecto
                              </button>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {pantallasVisibles.length > 0 && (
                  <section className="cfg__pantallas">
                    <h3>{q ? 'Pantallas de configuración' : 'También se configura en'}</h3>
                    <div>
                      {pantallasVisibles.map((p) => (
                        <button key={p.ruta + p.titulo} type="button" onClick={() => navigate(p.ruta)}>
                          <span>
                            <strong>{p.titulo}</strong>
                            <small>{p.descripcion}</small>
                          </span>
                          <ArrowUpRight size={15} aria-hidden />
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}

            {!q && vista.tipo === 'servidor' && (
              <>
                <div className="cfg__titulo">
                  <h2>Servidor e integraciones</h2>
                  <p>Variables cargadas en Vercel (Settings → Environment Variables). Se cambian ahí y requieren volver a publicar. Las claves secretas nunca se muestran.</p>
                </div>
                {Object.entries(
                  datos.variables.reduce<Record<string, typeof datos.variables>>((acc, v) => {
                    ;(acc[v.grupo] ||= []).push(v)
                    return acc
                  }, {})
                ).map(([grupo, vars]) => (
                  <section key={grupo} className="cfg__vars">
                    <h3>{grupo}</h3>
                    <ul>
                      {vars.map((v) => (
                        <li key={v.nombre}>
                          <span className={`cfg__estado${v.cargada ? ' is-ok' : ''}`} aria-label={v.cargada ? 'Cargada' : 'Sin cargar'}>
                            {v.cargada ? <Check size={12} /> : <X size={12} />}
                          </span>
                          <div>
                            <code>{v.nombre}</code>
                            <small>{v.descripcion}</small>
                          </div>
                          <span className="cfg__var-valor">
                            {v.secreto ? (
                              <>
                                <KeyRound size={12} /> {v.cargada ? 'Secreta, cargada' : 'Sin cargar'}
                              </>
                            ) : v.cargada ? (
                              <code>{v.valor}</code>
                            ) : (
                              'Sin cargar'
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </>
            )}

            {!q && vista.tipo === 'historial' && (
              <>
                <div className="cfg__titulo">
                  <h2>Historial de cambios</h2>
                  <p>Los últimos 50 cambios: quién, cuándo y qué valor tenía antes.</p>
                </div>
                {!datos.historial.length ? (
                  <p className="cfg__vacio">Todavía no se cambió ninguna configuración.</p>
                ) : (
                  <ul className="cfg__historial">
                    {datos.historial.map((h) => {
                      const item = datos.items.find((i) => i.clave === h.clave)
                      const base = item || { tipo: 'texto' as const, unidad: undefined, opciones: undefined }
                      return (
                        <li key={h.id}>
                          <div>
                            <strong>{item?.titulo || h.clave}</strong>
                            <small>
                              {h.usuario_nombre || 'Alguien'} · {fechaHora(h.created_at)}
                            </small>
                          </div>
                          <span className="cfg__cambio">
                            <s>{mostrarValor(base, h.valor_anterior)}</s> → <b>{mostrarValor(base, h.valor_nuevo)}</b>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </>
            )}
          </main>
        </div>
      ) : null}

      {pendientes > 0 && (
        <div className="cfg__barra" role="region" aria-label="Cambios sin guardar">
          <span>
            {pendientes} {pendientes === 1 ? 'cambio sin guardar' : 'cambios sin guardar'}
          </span>
          <button type="button" className="cfg__btn" onClick={() => setBorrador({})} disabled={guardando}>
            Descartar
          </button>
          <button type="button" className="cfg__btn is-primario" onClick={() => void guardar()} disabled={guardando}>
            {guardando ? <Loader2 size={15} className="spin" /> : <Check size={15} />} Guardar cambios
          </button>
        </div>
      )}
    </div>
  )
}
