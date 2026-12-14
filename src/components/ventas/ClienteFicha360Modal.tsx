import { useEffect, useState } from 'react'
import { AlertTriangle, CheckSquare, FilePlus2, Loader2, Mail, Megaphone, MessageCircle, Phone, Receipt, Sparkles, StickyNote, Users, X } from 'lucide-react'
import { crmClient, type ActividadVentas, type Ficha360, type ResumenClienteIA, type TipoActividad } from '../../features/ventasCrm/crmClient'
import { linkWhatsApp } from '../../features/ventasCrm/whatsapp'
import './VentasCrm.css'

type Props = {
  consulta: { id_cliente?: number | null; nombre?: string | null }
  onCerrar: () => void
  onNuevoPresupuesto: (cliente: Ficha360['cliente']) => void
  onPreguntarPlotAI: (texto: string) => void
  onAbrirPresupuesto: (id: number) => void
  onAbrirVenta: (id: number) => void
}

const plata = (n: unknown) => `$ ${Math.round(Number(n) || 0).toLocaleString('es-AR')}`
const ICONO_ACTIVIDAD: Record<TipoActividad, typeof Phone> = {
  whatsapp: MessageCircle,
  llamada: Phone,
  nota: StickyNote,
  visita: Users,
  email: Mail,
  tarea: CheckSquare,
  presupuesto: Receipt,
  campana: Megaphone
}
const TIPOS_RAPIDOS: Array<{ tipo: TipoActividad; label: string }> = [
  { tipo: 'llamada', label: 'Llamada' },
  { tipo: 'whatsapp', label: 'WhatsApp' },
  { tipo: 'visita', label: 'Visita' },
  { tipo: 'nota', label: 'Nota' }
]

type Evento = { clave: string; tipo: TipoActividad; texto: string; quien: string | null; cuando: string; onClick?: () => void }

function haceCuanto(iso: string): string {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const min = Math.round((Date.now() - t) / 60000)
  if (min < 60) return min <= 1 ? 'recién' : `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  if (d < 30) return `hace ${d} d`
  return new Date(t).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: '2-digit' })
}

const fecha = (v: unknown) => {
  const s = String(v || '').slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : '—'
}

export default function ClienteFicha360Modal({ consulta, onCerrar, onNuevoPresupuesto, onPreguntarPlotAI, onAbrirPresupuesto, onAbrirVenta }: Props) {
  const [ficha, setFicha] = useState<Ficha360 | null>(null)
  const [error, setError] = useState('')
  const [pestana, setPestana] = useState<'historial' | 'ventas' | 'presupuestos' | 'ops'>('historial')
  const [actividades, setActividades] = useState<ActividadVentas[]>([])
  const [nota, setNota] = useState('')
  const [tipoNota, setTipoNota] = useState<TipoActividad>('llamada')
  const [guardando, setGuardando] = useState(false)
  const [resumenIA, setResumenIA] = useState<ResumenClienteIA | null>(null)
  const [cargandoIA, setCargandoIA] = useState(false)
  const [errorIA, setErrorIA] = useState('')

  useEffect(() => {
    let vivo = true
    setFicha(null)
    setError('')
    setResumenIA(null)
    setErrorIA('')
    crmClient
      .ficha(consulta)
      .then((f) => {
        if (!vivo) return
        setFicha(f)
        setActividades(f.actividades || [])
      })
      .catch((e: Error) => vivo && setError(e.message))
    return () => {
      vivo = false
    }
  }, [consulta])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCerrar])

  const guardarNota = async () => {
    if (!ficha || !nota.trim()) return
    setGuardando(true)
    try {
      const { actividad } = await crmClient.actividad({ tipo: tipoNota, descripcion: nota.trim(), id_cliente: ficha.cliente.id, cliente_nombre: ficha.cliente.nombre })
      setActividades((a) => [actividad, ...a])
      setNota('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  const pedirResumen = async () => {
    if (!ficha) return
    setCargandoIA(true)
    setErrorIA('')
    try {
      setResumenIA(await crmClient.resumenCliente({ id_cliente: ficha.cliente.id, nombre: ficha.cliente.nombre }))
    } catch (e) {
      setErrorIA((e as Error).message)
    } finally {
      setCargandoIA(false)
    }
  }

  // Línea de tiempo: contactos registrados + ventas, presupuestos y OP, de lo más nuevo a lo más viejo.
  const eventos: Evento[] = ficha
    ? [
        ...actividades.map((a) => ({ clave: `a${a.id}`, tipo: a.tipo, texto: a.descripcion, quien: a.usuario_nombre, cuando: a.created_at })),
        ...ficha.ventas.map((v) => ({
          clave: `v${v.id}`,
          tipo: 'presupuesto' as TipoActividad,
          texto: `Venta ${String(v.numero_venta || '')} · ${plata(v.valor_total)} · ${String(v.estado_pago || '')}`,
          quien: (v.nombre_vendedor as string) || null,
          cuando: String(v.fecha_venta || ''),
          onClick: () => onAbrirVenta(Number(v.id))
        })),
        ...ficha.presupuestos.map((p) => ({
          clave: `p${p.id}`,
          tipo: 'presupuesto' as TipoActividad,
          texto: `Presupuesto ${String(p.numero_presupuesto || '')} · ${plata(p.precio_total)} · ${String(p.estado || '')}${p.motivo_perdida ? ` (${String(p.motivo_perdida)})` : ''}`,
          quien: (p.nombre_vendedor as string) || null,
          cuando: String(p.fecha_creacion || ''),
          onClick: () => onAbrirPresupuesto(Number(p.id))
        }))
      ]
        .filter((e) => Number.isFinite(Date.parse(e.cuando)))
        .sort((a, b) => Date.parse(b.cuando) - Date.parse(a.cuando))
        .slice(0, 40)
    : []

  const r = ficha?.resumen
  const atrasado = r && r.proxima_compra_estimada && r.proxima_compra_estimada < new Date().toISOString().slice(0, 10)
  const wa = ficha ? linkWhatsApp(ficha.cliente.telefono, `Hola ${String(ficha.cliente.nombre || '').split(' ')[0]}! Te escribimos de Rubia Motors.`) : null

  return (
    <div className="modal-overlay ficha360-overlay" onClick={onCerrar}>
      <div className="ficha360" role="dialog" aria-modal="true" aria-label="Ficha del cliente" onClick={(e) => e.stopPropagation()}>
        <header className="ficha360__head">
          <div>
            <h2>{ficha?.cliente.nombre || consulta.nombre || 'Cliente'}</h2>
            {ficha && (
              <p>
                {[ficha.cliente.empresa, ficha.cliente.dni_cuit, ficha.cliente.telefono, ficha.cliente.email].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
              </p>
            )}
          </div>
          <button type="button" className="ficha360__cerrar" onClick={onCerrar} aria-label="Cerrar">
            <X size={18} />
          </button>
        </header>

        {error && <div className="bandeja-ia__error">{error}</div>}
        {!ficha && !error && (
          <div className="bandeja-ia__vacia">
            <Loader2 size={18} className="spin" /> Juntando todo lo del cliente…
          </div>
        )}

        {ficha && r && (
          <div className="ficha360__cuerpo">
            {ficha.advertencias.length > 0 && (
              <ul className="ag-advertencias ficha360__adv">
                {ficha.advertencias.map((a, i) => (
                  <li key={i}>
                    <AlertTriangle size={13} aria-hidden />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="ficha360__kpis">
              <div>
                <span>Compró en 12 meses</span>
                <strong>{plata(r.compras_365_dias)}</strong>
              </div>
              <div>
                <span>Ventas · ticket promedio</span>
                <strong>
                  {r.cantidad_ventas} · {plata(r.ticket_promedio)}
                </strong>
              </div>
              <div>
                <span>OP en el historial</span>
                <strong>{r.cantidad_op}</strong>
              </div>
              <div className={r.deuda > 0 ? 'is-alerta' : ''}>
                <span>Debe</span>
                <strong>{plata(r.deuda)}</strong>
              </div>
              <div>
                <span>Última compra</span>
                <strong>
                  {fecha(r.ultima_compra)}
                  {r.dias_sin_comprar != null ? ` · hace ${r.dias_sin_comprar} d` : ''}
                </strong>
              </div>
              <div className={atrasado ? 'is-alerta' : ''}>
                <span>Vuelve cada · próxima</span>
                <strong>{r.compra_cada_dias ? `${r.compra_cada_dias} d · ${fecha(r.proxima_compra_estimada)}` : 'Sin datos'}</strong>
              </div>
              <div>
                <span>Presupuestos ganados</span>
                <strong>{r.conversion_presupuestos_pct != null ? `${r.conversion_presupuestos_pct}%` : '—'}</strong>
              </div>
              {ficha.cuenta_corriente && (
                <div className={Number(ficha.cuenta_corriente.saldo_actual) > Number(ficha.cuenta_corriente.limite_credito || Infinity) ? 'is-alerta' : ''}>
                  <span>Cuenta corriente</span>
                  <strong>
                    {plata(ficha.cuenta_corriente.saldo_actual)} / {plata(ficha.cuenta_corriente.limite_credito)}
                    {ficha.cuenta_corriente.score_nivel ? ` · ${ficha.cuenta_corriente.score_nivel}` : ''}
                  </strong>
                </div>
              )}
            </div>

            <div className="ficha360__acciones">
              {wa && (
                <a
                  className="tarea-ia__wa-btn"
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    // Queda en el historial que se le escribió (no se sabe el texto final, se envía desde el teléfono).
                    crmClient
                      .actividad({ tipo: 'whatsapp', descripcion: 'Se le escribió por WhatsApp desde la ficha', id_cliente: ficha.cliente.id, cliente_nombre: ficha.cliente.nombre })
                      .then(({ actividad }) => setActividades((x) => [actividad, ...x]))
                      .catch(() => null)
                  }}
                >
                  <MessageCircle size={15} /> WhatsApp
                </a>
              )}
              <button type="button" onClick={() => onNuevoPresupuesto(ficha.cliente)}>
                <FilePlus2 size={15} /> Nuevo presupuesto
              </button>
              <button
                type="button"
                onClick={() =>
                  onPreguntarPlotAI(
                    `Analizá al cliente ${ficha.cliente.nombre}${ficha.cliente.id ? ` (id ${ficha.cliente.id})` : ''}: qué le podemos ofrecer ahora, cuándo contactarlo y qué cuidar.`
                  )
                }
              >
                <Sparkles size={15} /> Preguntar a RubiaAI
              </button>
            </div>

            <div className={`ficha360__ia${resumenIA ? ' is-lista' : ''}`}>
              {!resumenIA ? (
                <button type="button" className="ficha360__ia-btn" onClick={pedirResumen} disabled={cargandoIA}>
                  {cargandoIA ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
                  {cargandoIA ? 'RubiaAI está leyendo todo el historial…' : 'Prepararme antes de contactarlo'}
                  {!cargandoIA && <small>Resumen de RubiaAI: quién es, qué ofrecerle y qué cuidar</small>}
                </button>
              ) : (
                <>
                  <div className="ficha360__ia-head">
                    <Sparkles size={14} /> RubiaAI
                    <button type="button" onClick={pedirResumen} disabled={cargandoIA}>
                      {cargandoIA ? <Loader2 size={12} className="spin" /> : 'Rehacer'}
                    </button>
                  </div>
                  <p>{resumenIA.resumen}</p>
                  {resumenIA.ofrecer && (
                    <p>
                      <strong>Ofrecerle:</strong> {resumenIA.ofrecer}
                    </p>
                  )}
                  {resumenIA.cuidado && (
                    <p className="ficha360__ia-cuidado">
                      <strong>Cuidado:</strong> {resumenIA.cuidado}
                    </p>
                  )}
                </>
              )}
              {errorIA && <div className="bandeja-ia__error">{errorIA}</div>}
            </div>

            {ficha.productos.length > 0 && (
              <div className="ficha360__bloque">
                <h4>Lo que suele llevar</h4>
                <ul className="ficha360__productos">
                  {ficha.productos.map((p) => (
                    <li key={p.descripcion}>
                      <span>{p.descripcion}</span>
                      <small>
                        {p.veces}× · {plata(p.total)} · última {fecha(p.ultima)}
                      </small>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {ficha.tareas.length > 0 && (
              <div className="ficha360__bloque">
                <h4>Pendiente en la bandeja</h4>
                <ul className="ficha360__tareas">
                  {ficha.tareas.map((t) => (
                    <li key={t.id}>{t.titulo}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="ficha360__bloque">
              <div className="bandeja-ia__filtros">
                {(['historial', 'ventas', 'presupuestos', 'ops'] as const).map((k) => (
                  <button key={k} type="button" className={pestana === k ? 'is-on' : ''} onClick={() => setPestana(k)}>
                    {k === 'ops' ? 'OP' : k[0].toUpperCase() + k.slice(1)} <span>{k === 'historial' ? actividades.length : ficha[k].length}</span>
                  </button>
                ))}
              </div>
              {pestana === 'historial' ? (
                <div className="ficha360__historial">
                  <div className="ficha360__nota">
                    <div className="ficha360__nota-tipos">
                      {TIPOS_RAPIDOS.map((t) => {
                        const Icono = ICONO_ACTIVIDAD[t.tipo]
                        return (
                          <button key={t.tipo} type="button" className={tipoNota === t.tipo ? 'is-on' : ''} onClick={() => setTipoNota(t.tipo)}>
                            <Icono size={13} /> {t.label}
                          </button>
                        )
                      })}
                    </div>
                    <div className="ficha360__nota-fila">
                      <input
                        value={nota}
                        onChange={(e) => setNota(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && guardarNota()}
                        placeholder={tipoNota === 'llamada' ? '¿Qué hablaron? Ej: pide precio de 50 lonas para marzo' : '¿Qué pasó?'}
                        maxLength={1000}
                      />
                      <button type="button" onClick={guardarNota} disabled={guardando || !nota.trim()}>
                        {guardando ? <Loader2 size={14} className="spin" /> : 'Guardar'}
                      </button>
                    </div>
                  </div>
                  <ol className="ficha360__timeline">
                    {eventos.map((e) => {
                      const Icono = ICONO_ACTIVIDAD[e.tipo] || StickyNote
                      return (
                        <li key={e.clave} className={`is-${e.tipo}${e.onClick ? ' is-click' : ''}`} onClick={e.onClick}>
                          <span className="ficha360__tl-icono">
                            <Icono size={13} />
                          </span>
                          <div>
                            <p>{e.texto}</p>
                            <small>
                              {haceCuanto(e.cuando)}
                              {e.quien ? ` · ${e.quien}` : ''}
                            </small>
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                  {!eventos.length && <p className="ventas-pipeline__empty">Todavía no hay contactos registrados.</p>}
                </div>
              ) : (
              <div className="ficha360__tabla">
                <table>
                  <tbody>
                    {pestana === 'ventas' &&
                      ficha.ventas.map((v) => (
                        <tr key={String(v.id)} className="is-click" onClick={() => onAbrirVenta(Number(v.id))}>
                          <td>{String(v.numero_venta || '')}</td>
                          <td>{fecha(v.fecha_venta)}</td>
                          <td>{String(v.estado_pago || '')}</td>
                          <td className="is-num">{plata(v.valor_total)}</td>
                        </tr>
                      ))}
                    {pestana === 'presupuestos' &&
                      ficha.presupuestos.map((p) => (
                        <tr key={String(p.id)} className="is-click" onClick={() => onAbrirPresupuesto(Number(p.id))}>
                          <td>{String(p.numero_presupuesto || '')}</td>
                          <td>{fecha(p.fecha_creacion)}</td>
                          <td>
                            {String(p.estado || '')}
                            {p.motivo_perdida ? ` · ${String(p.motivo_perdida)}` : ''}
                          </td>
                          <td className="is-num">{plata(p.precio_total)}</td>
                        </tr>
                      ))}
                    {pestana === 'ops' &&
                      ficha.ops.map((o) => (
                        <tr key={String(o.id)}>
                          <td>OP {String(o.numero_op || '')}</td>
                          <td>{fecha(o.fecha_creacion)}</td>
                          <td>{o.entregado ? 'Entregada' : String(o.estado || '')}</td>
                          <td className="ficha360__desc">{String(o.descripcion || '').slice(0, 80)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                {!ficha[pestana].length && <p className="ventas-pipeline__empty">Sin registros</p>}
              </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
