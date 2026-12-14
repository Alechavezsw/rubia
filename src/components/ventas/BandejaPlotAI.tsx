import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlarmClock,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardCheck,
  FileText,
  Loader2,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  Sparkles,
  Truck,
  UserRound,
  UserRoundPlus,
  X,
  type LucideIcon
} from 'lucide-react'
import { crmClient, type TareaVentas, type TipoTareaVentas } from '../../features/ventasCrm/crmClient'
import { linkWhatsApp, telefonoWhatsApp } from '../../features/ventasCrm/whatsapp'
import './VentasCrm.css'

type Props = {
  /** Abre el presupuesto en la pestaña Presupuestos. */
  onAbrirPresupuesto: (id: number) => void
  /** Abre la venta en la pestaña Ventas. */
  onAbrirVenta: (id: number) => void
  /** Pasa a venta un presupuesto aceptado. */
  onPasarAVenta: (idPresupuesto: number) => void
  onVerCliente: (q: { id_cliente?: number | null; nombre?: string | null }) => void
  onPreguntarPlotAI: (texto: string) => void
  /** Avisa cuántas tareas pendientes hay (para el contador de la pestaña). */
  onCantidad?: (n: number) => void
}

const TIPOS: Record<TipoTareaVentas, { label: string; icono: LucideIcon; color: string }> = {
  convertir_aceptado: { label: 'Aceptados', icono: ClipboardCheck, color: '#16a34a' },
  entrega_en_riesgo: { label: 'Entregas', icono: Truck, color: '#dc2626' },
  seguimiento_presupuesto: { label: 'Presupuestos', icono: FileText, color: '#2563eb' },
  cobranza: { label: 'Cobranza', icono: CircleDollarSign, color: '#d97706' },
  retiro_pendiente: { label: 'Retiros', icono: PackageCheck, color: '#7c3aed' },
  reactivar_cliente: { label: 'Reactivar', icono: UserRoundPlus, color: '#0891b2' }
}

const plata = (n: number | null | undefined) => (n ? `$ ${Math.round(Number(n)).toLocaleString('es-AR')}` : '')
const nivel = (p: number) => (p >= 80 ? 'alta' : p >= 62 ? 'media' : 'baja')
const POR_PAGINA = 25

function haceRato(iso: string | null): string {
  if (!iso) return 'nunca'
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`
}

export default function BandejaPlotAI({ onAbrirPresupuesto, onAbrirVenta, onPasarAVenta, onVerCliente, onPreguntarPlotAI, onCantidad }: Props) {
  const [tareas, setTareas] = useState<TareaVentas[]>([])
  const [cargando, setCargando] = useState(true)
  const [generando, setGenerando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [verTodas, setVerTodas] = useState(false)
  const [puedeVerTodas, setPuedeVerTodas] = useState(false)
  const [hechasHoy, setHechasHoy] = useState(0)
  const [ultima, setUltima] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<TipoTareaVentas | 'todas'>('todas')
  const [visibles, setVisibles] = useState(POR_PAGINA)
  const [abierta, setAbierta] = useState<number | null>(null)
  const [borradores, setBorradores] = useState<Record<number, string>>({})
  const [ocupada, setOcupada] = useState<number | null>(null)

  const cargar = useCallback(async () => {
    setError('')
    try {
      const r = await crmClient.bandeja(verTodas)
      setTareas(r.tareas)
      setHechasHoy(r.hechas_hoy)
      setUltima(r.ultima_actualizacion)
      setPuedeVerTodas(r.puede_ver_todas)
      return r
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la bandeja.')
      return null
    } finally {
      setCargando(false)
    }
  }, [verTodas])

  const generar = useCallback(
    async (forzar: boolean) => {
      setGenerando(true)
      setAviso('')
      try {
        const r = await crmClient.generar(forzar)
        if (r.omitido) setAviso(r.mensaje || 'Ya estaba actualizada.')
        else setAviso(`RubiaAI revisó todo: ${r.nuevas ?? 0} tareas nuevas, ${r.resueltas_solas ?? 0} se resolvieron solas, ${r.redactadas ?? 0} mensajes redactados.`)
        await cargar()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo actualizar la bandeja.')
      } finally {
        setGenerando(false)
      }
    },
    [cargar]
  )

  useEffect(() => {
    setCargando(true)
    void cargar().then((r) => {
      // Primera vez del día sin cron (o bandeja vacía): que RubiaAI la arme sola.
      if (r && !r.tareas.length && (!r.ultima_actualizacion || Date.now() - Date.parse(r.ultima_actualizacion) > 6 * 3600000)) void generar(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verTodas])

  useEffect(() => {
    onCantidad?.(tareas.length)
  }, [tareas.length, onCantidad])

  const conteo = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of tareas) m.set(t.tipo, (m.get(t.tipo) || 0) + 1)
    return m
  }, [tareas])

  const filtradas = useMemo(() => (filtro === 'todas' ? tareas : tareas.filter((t) => t.tipo === filtro)), [tareas, filtro])

  // Tareas en las que el vendedor abrió WhatsApp: al marcarlas hechas queda en el historial del cliente.
  const [waAbierto, setWaAbierto] = useState<Set<number>>(() => new Set())

  const resolver = async (t: TareaVentas, estado: 'hecha' | 'descartada' | 'pospuesta', dias?: number) => {
    setOcupada(t.id)
    try {
      const envio = estado === 'hecha' && waAbierto.has(t.id)
      await crmClient.resolver(t.id, estado, { dias, ...(envio ? { whatsapp: true, nota: (borradores[t.id] ?? t.mensaje_whatsapp ?? '').slice(0, 300) } : {}) })
      setTareas((prev) => prev.filter((x) => x.id !== t.id))
      if (estado === 'hecha') setHechasHoy((n) => n + 1)
      setAbierta(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.')
    } finally {
      setOcupada(null)
    }
  }

  const redactar = async (t: TareaVentas) => {
    setOcupada(t.id)
    try {
      const r = await crmClient.redactar(t.id)
      if (r.tarea) {
        setTareas((prev) => prev.map((x) => (x.id === t.id ? r.tarea : x)))
        setBorradores((b) => {
          const n = { ...b }
          delete n[t.id]
          return n
        })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo redactar.')
    } finally {
      setOcupada(null)
    }
  }

  const abrirRef = (t: TareaVentas) => {
    if (t.ref_tipo === 'presupuesto' && t.ref_id) onAbrirPresupuesto(t.ref_id)
    else if (t.ref_tipo === 'venta' && t.ref_id) onAbrirVenta(t.ref_id)
  }

  return (
    <section className="bandeja-ia" aria-label="Bandeja de RubiaAI">
      <header className="bandeja-ia__head">
        <div className="bandeja-ia__titulo">
          <span className="bandeja-ia__logo" aria-hidden>
            <img src="/favicon.png" alt="" width={20} height={20} />
            <span>✦</span>
          </span>
          <div>
            <h3>Bandeja de RubiaAI</h3>
            <p>
              RubiaAI revisa presupuestos, OP y cobros todas las mañanas y te deja el próximo paso listo. Vos decidís: nada se envía ni se cambia solo.
            </p>
          </div>
        </div>
        <div className="bandeja-ia__acciones">
          <span className="bandeja-ia__stat">
            <strong>{tareas.length}</strong> pendientes
          </span>
          <span className="bandeja-ia__stat is-ok">
            <strong>{hechasHoy}</strong> hechas hoy
          </span>
          {puedeVerTodas && (
            <label className="bandeja-ia__toggle">
              <input type="checkbox" checked={verTodas} onChange={(e) => setVerTodas(e.target.checked)} /> Todo el equipo
            </label>
          )}
          <button type="button" className="bandeja-ia__btn" onClick={() => void generar(true)} disabled={generando} title={`Última revisión: ${haceRato(ultima)}`}>
            {generando ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
            {generando ? 'Revisando…' : 'Revisar ahora'}
          </button>
        </div>
      </header>

      <div className="bandeja-ia__filtros" role="tablist" aria-label="Tipo de tarea">
        <button type="button" className={filtro === 'todas' ? 'is-on' : ''} onClick={() => setFiltro('todas')}>
          Todas <span>{tareas.length}</span>
        </button>
        {(Object.keys(TIPOS) as TipoTareaVentas[]).map((k) =>
          conteo.get(k) ? (
            <button key={k} type="button" className={filtro === k ? 'is-on' : ''} onClick={() => setFiltro(k)} style={{ ['--c' as string]: TIPOS[k].color }}>
              {TIPOS[k].label} <span>{conteo.get(k)}</span>
            </button>
          ) : null
        )}
        <span className="bandeja-ia__ultima">Última revisión: {haceRato(ultima)}</span>
      </div>

      {aviso && <div className="bandeja-ia__aviso">{aviso}</div>}
      {error && <div className="bandeja-ia__error">{error}</div>}

      {cargando ? (
        <div className="bandeja-ia__vacia">
          <Loader2 size={18} className="spin" /> Cargando bandeja…
        </div>
      ) : !filtradas.length ? (
        <div className="bandeja-ia__vacia">{generando ? 'RubiaAI está revisando todo…' : '¡Bandeja al día! No hay nada pendiente.'}</div>
      ) : (
        <ol className="bandeja-ia__lista">
          {filtradas.slice(0, visibles).map((t) => {
            const tipo = TIPOS[t.tipo] || TIPOS.seguimiento_presupuesto
            const Icono = tipo.icono
            const abiertaEsta = abierta === t.id
            const mensaje = borradores[t.id] ?? t.mensaje_whatsapp ?? ''
            const wa = linkWhatsApp(t.telefono, mensaje)
            const sinTel = !telefonoWhatsApp(t.telefono)
            return (
              <li key={t.id} className={`tarea-ia tarea-ia--${nivel(t.prioridad)}${abiertaEsta ? ' is-open' : ''}`} style={{ ['--c' as string]: tipo.color }}>
                <button type="button" className="tarea-ia__fila" onClick={() => setAbierta(abiertaEsta ? null : t.id)} aria-expanded={abiertaEsta}>
                  <span className="tarea-ia__icono" aria-hidden>
                    <Icono size={16} />
                  </span>
                  <span className="tarea-ia__texto">
                    <strong>{t.titulo}</strong>
                    <small>{t.accion_sugerida || t.motivo}</small>
                  </span>
                  {t.monto ? <span className="tarea-ia__monto">{plata(t.monto)}</span> : null}
                  {verTodas && <span className="tarea-ia__vendedor">{t.vendedor_nombre || 'Sin asignar'}</span>}
                  <span className={`tarea-ia__prio is-${nivel(t.prioridad)}`}>{nivel(t.prioridad)}</span>
                  <ChevronDown size={16} className="tarea-ia__chev" aria-hidden />
                </button>

                {abiertaEsta && (
                  <div className="tarea-ia__detalle">
                    <p className="tarea-ia__motivo">{t.motivo}</p>
                    {t.accion_sugerida && (
                      <p className="tarea-ia__sugerencia">
                        <Sparkles size={14} aria-hidden /> {t.accion_sugerida}
                      </p>
                    )}

                    {t.tipo !== 'convertir_aceptado' && (
                      <div className="tarea-ia__wa">
                        <label htmlFor={`wa-${t.id}`}>Mensaje para {t.cliente_nombre || 'el cliente'}</label>
                        <textarea
                          id={`wa-${t.id}`}
                          rows={3}
                          value={mensaje}
                          placeholder={t.redactada_at ? '' : 'RubiaAI todavía no lo redactó.'}
                          onChange={(e) => setBorradores((b) => ({ ...b, [t.id]: e.target.value }))}
                        />
                        <div className="tarea-ia__wa-acciones">
                          {wa ? (
                            <a
                              className="tarea-ia__wa-btn"
                              href={wa}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setWaAbierto((s) => new Set(s).add(t.id))}
                            >
                              <MessageCircle size={15} /> Abrir WhatsApp
                            </a>
                          ) : (
                            <span className="tarea-ia__sin-tel">{sinTel ? 'Sin celular válido cargado' : ''}</span>
                          )}
                          <button type="button" className="tarea-ia__link" onClick={() => void redactar(t)} disabled={ocupada === t.id}>
                            {ocupada === t.id ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />} {t.redactada_at ? 'Reescribir' : 'Redactar'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="tarea-ia__botones">
                      {t.tipo === 'convertir_aceptado' && t.ref_id ? (
                        <button type="button" className="is-primary" onClick={() => onPasarAVenta(t.ref_id as number)}>
                          <ClipboardCheck size={15} /> Pasar a venta
                        </button>
                      ) : null}
                      {(t.ref_tipo === 'presupuesto' || t.ref_tipo === 'venta') && t.ref_id ? (
                        <button type="button" onClick={() => abrirRef(t)}>
                          <FileText size={15} /> Abrir {t.ref_tipo === 'venta' ? 'venta' : 'presupuesto'}
                        </button>
                      ) : null}
                      <button type="button" onClick={() => onVerCliente({ id_cliente: t.id_cliente, nombre: t.cliente_nombre })}>
                        <UserRound size={15} /> Ficha del cliente
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPreguntarPlotAI(`Ayudame con esta tarea: ${t.titulo}. ${t.motivo || ''} ¿Qué me conviene hacer y qué le digo?`)
                        }
                      >
                        <Sparkles size={15} /> Preguntar a RubiaAI
                      </button>
                      <span className="tarea-ia__sep" />
                      <button type="button" className="is-ok" disabled={ocupada === t.id} onClick={() => void resolver(t, 'hecha')}>
                        <Check size={15} /> Hecho
                      </button>
                      <div className="tarea-ia__posponer">
                        <AlarmClock size={15} aria-hidden />
                        {[1, 3, 7].map((d) => (
                          <button key={d} type="button" disabled={ocupada === t.id} onClick={() => void resolver(t, 'pospuesta', d)} title={`Volver a mostrar en ${d} día${d > 1 ? 's' : ''}`}>
                            {d}d
                          </button>
                        ))}
                      </div>
                      <button type="button" className="is-muted" disabled={ocupada === t.id} onClick={() => void resolver(t, 'descartada')} title="No volver a proponer esta tarea">
                        <X size={15} /> Descartar
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {filtradas.length > visibles && (
        <button type="button" className="bandeja-ia__mas" onClick={() => setVisibles((v) => v + POR_PAGINA)}>
          Mostrar más ({filtradas.length - visibles} restantes)
        </button>
      )}
    </section>
  )
}
