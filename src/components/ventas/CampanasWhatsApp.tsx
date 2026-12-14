import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, Loader2, Megaphone, MessageCircle, Search, Sparkles, X } from 'lucide-react'
import {
  crmClient,
  type CampanaVentas,
  type CriteriosSegmento,
  type DestinatarioCampana,
  type MiembroSegmento
} from '../../features/ventasCrm/crmClient'
import { linkWhatsApp } from '../../features/ventasCrm/whatsapp'
import { useValorConfig } from '../../features/configuracion/configSistema'
import './VentasCrm.css'

/**
 * Campañas por segmento: se elige un grupo de clientes (qué compraron, hace cuánto, cuánto),
 * RubiaAI escribe un WhatsApp personalizado para cada uno y el vendedor los envía de a uno desde su teléfono.
 */

type Props = { onAbrirFicha: (q: { id_cliente?: number | null; nombre?: string | null }) => void }

const plata = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`

const PLANTILLAS: Array<{ label: string; criterios: CriteriosSegmento; objetivo: string; nombre: string }> = [
  {
    label: 'Clientes que dejaron de venir',
    nombre: 'Reactivar clientes',
    criterios: { dias_sin_comprar_min: 90, dias_sin_comprar_max: 365, compras_min: 2 },
    objetivo: 'Retomar el contacto con clientes que hace tiempo no nos compran: recordarles lo que hicieron con nosotros y ofrecer ayuda con su próximo trabajo.'
  },
  {
    label: 'Los mejores clientes',
    nombre: 'Clientes top',
    criterios: { compras_min: 5, dias_sin_comprar_max: 120 },
    objetivo: 'Agradecer a nuestros mejores clientes por elegirnos y preguntarles si tienen trabajos en puerta para planificarlos con tiempo.'
  },
  {
    label: 'Compraron lona o banner',
    nombre: 'Lonas',
    criterios: { producto: 'lona', dias_sin_comprar_min: 60 },
    objetivo: 'Ofrecer renovar o reponer lonas y banners, que con el sol se gastan; preguntar si necesitan una nueva para su local o evento.'
  },
  {
    label: 'Compraron vinilo o ploteo',
    nombre: 'Vinilos y ploteos',
    criterios: { producto: 'vinilo', dias_sin_comprar_min: 60 },
    objetivo: 'Ofrecer actualizar vidrieras, vehículos o cartelería con vinilo, y preguntar si tienen algún cambio de imagen en mente.'
  }
]

const CRITERIOS_VACIOS: CriteriosSegmento = {
  producto: '',
  dias_sin_comprar_min: '',
  dias_sin_comprar_max: '',
  compras_min: '',
  monto_min_12m: '',
  excluir_contactados_dias: ''
}

export default function CampanasWhatsApp({ onAbrirFicha }: Props) {
  const [vista, setVista] = useState<'lista' | 'nueva' | 'campana'>('lista')
  const [campanas, setCampanas] = useState<CampanaVentas[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  // Nueva campaña
  const diasNoRepetir = useValorConfig('ventas.campana_excluir_dias', 30)
  const [criterios, setCriterios] = useState<CriteriosSegmento>(() => ({ ...CRITERIOS_VACIOS, excluir_contactados_dias: diasNoRepetir }))
  const [nombre, setNombre] = useState('')
  const [objetivo, setObjetivo] = useState('')
  const [miembros, setMiembros] = useState<MiembroSegmento[] | null>(null)
  const [totalSeg, setTotalSeg] = useState(0)
  const [excluidos, setExcluidos] = useState(0)
  const [sacados, setSacados] = useState<Set<string>>(() => new Set())
  const [buscando, setBuscando] = useState(false)
  const [creando, setCreando] = useState(false)

  // Campaña abierta
  const [abierta, setAbierta] = useState<CampanaVentas | null>(null)
  const [destinatarios, setDestinatarios] = useState<DestinatarioCampana[]>([])
  const [textos, setTextos] = useState<Record<number, string>>({})
  const [ocupado, setOcupado] = useState<number | null>(null)

  const cargarCampanas = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      setCampanas((await crmClient.campanas()).campanas)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargarCampanas()
  }, [cargarCampanas])

  const buscar = async (c = criterios) => {
    setBuscando(true)
    setError('')
    try {
      const r = await crmClient.segmento(c)
      setMiembros(r.miembros)
      setTotalSeg(r.total)
      setExcluidos(r.excluidos_recientes)
      setSacados(new Set())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBuscando(false)
    }
  }

  const usarPlantilla = (p: (typeof PLANTILLAS)[number]) => {
    const c = { ...CRITERIOS_VACIOS, excluir_contactados_dias: diasNoRepetir, ...p.criterios }
    setCriterios(c)
    setNombre(p.nombre)
    setObjetivo(p.objetivo)
    void buscar(c)
  }

  const elegidos = useMemo(() => (miembros || []).filter((m) => !sacados.has(m.telefono)), [miembros, sacados])

  const crear = async () => {
    if (!elegidos.length || !nombre.trim() || !objetivo.trim()) return
    setCreando(true)
    setError('')
    try {
      const r = await crmClient.crearCampana({
        nombre: nombre.trim(),
        objetivo: objetivo.trim(),
        criterios,
        telefonos: sacados.size ? elegidos.map((m) => m.telefono) : undefined
      })
      await cargarCampanas()
      const nueva: CampanaVentas = {
        id: r.id,
        nombre: nombre.trim(),
        objetivo: objetivo.trim(),
        creada_por_nombre: null,
        created_at: new Date().toISOString(),
        total: r.destinatarios,
        enviados: 0,
        descartados: 0
      }
      setMiembros(null)
      setCriterios({ ...CRITERIOS_VACIOS, excluir_contactados_dias: diasNoRepetir })
      setNombre('')
      setObjetivo('')
      await abrir(nueva)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setCreando(false)
    }
  }

  const abrir = async (c: CampanaVentas) => {
    setAbierta(c)
    setVista('campana')
    setDestinatarios([])
    setTextos({})
    try {
      setDestinatarios((await crmClient.destinatarios(c.id)).destinatarios)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const marcar = async (d: DestinatarioCampana, estado: DestinatarioCampana['estado']) => {
    setOcupado(d.id)
    try {
      const texto = textos[d.id]
      const r = await crmClient.marcarDestinatario(d.id, estado, texto != null && texto !== d.mensaje ? texto : undefined)
      setDestinatarios((xs) => xs.map((x) => (x.id === d.id ? { ...x, ...r.destinatario } : x)))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setOcupado(null)
    }
  }

  const num = (k: keyof CriteriosSegmento) => (
    <input
      type="number"
      min={0}
      inputMode="numeric"
      value={criterios[k] ?? ''}
      onChange={(e) => setCriterios((c) => ({ ...c, [k]: e.target.value === '' ? '' : Number(e.target.value) }))}
    />
  )

  // ------------------------------------------------------------------ vistas
  if (vista === 'campana' && abierta) {
    const enviados = destinatarios.filter((d) => d.estado === 'enviado').length
    const pendientes = destinatarios.filter((d) => d.estado === 'pendiente')
    const pct = destinatarios.length ? Math.round((enviados / destinatarios.length) * 100) : 0
    return (
      <section className="camp">
        <header className="camp__head">
          <button type="button" className="camp__volver" onClick={() => { setVista('lista'); void cargarCampanas() }}>
            <ArrowLeft size={15} /> Campañas
          </button>
          <div>
            <h3>{abierta.nombre}</h3>
            {abierta.objetivo && <p>{abierta.objetivo}</p>}
          </div>
          <div className="camp__progreso" aria-label={`${enviados} de ${destinatarios.length} enviados`}>
            <strong>
              {enviados}/{destinatarios.length}
            </strong>
            <span className="camp__barra">
              <i style={{ width: `${pct}%` }} />
            </span>
            <small>enviados</small>
          </div>
        </header>
        {error && <div className="bandeja-ia__error">{error}</div>}
        {!destinatarios.length && !error && (
          <div className="bandeja-ia__vacia">
            <Loader2 size={18} className="spin" /> Cargando mensajes…
          </div>
        )}
        {pendientes.length === 0 && destinatarios.length > 0 && <div className="camp__fin">🎉 Campaña terminada. Las respuestas llegan a tu WhatsApp.</div>}
        <ul className="camp__dest">
          {destinatarios.map((d) => {
            const texto = textos[d.id] ?? d.mensaje ?? ''
            const wa = linkWhatsApp(d.telefono, texto)
            return (
              <li key={d.id} className={`is-${d.estado}`}>
                <div className="camp__dest-top">
                  <button type="button" className="camp__dest-nombre" onClick={() => onAbrirFicha({ id_cliente: d.id_cliente, nombre: d.cliente_nombre })}>
                    {d.cliente_nombre}
                  </button>
                  <small>{d.contexto}</small>
                  {d.estado !== 'pendiente' && (
                    <span className={`camp__estado is-${d.estado}`}>{d.estado === 'enviado' ? <><Check size={12} /> Enviado</> : 'Descartado'}</span>
                  )}
                </div>
                {d.estado === 'pendiente' ? (
                  <>
                    <textarea rows={3} value={texto} placeholder="RubiaAI no llegó a escribir este mensaje: escribilo vos." onChange={(e) => setTextos((t) => ({ ...t, [d.id]: e.target.value }))} />
                    <div className="camp__dest-acciones">
                      {wa ? (
                        <a
                          className="tarea-ia__wa-btn"
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            // Al abrir WhatsApp se marca enviado (el envío se confirma en el teléfono).
                            void marcar(d, 'enviado')
                          }}
                        >
                          <MessageCircle size={15} /> Enviar por WhatsApp
                        </a>
                      ) : (
                        <span className="tarea-ia__sin-tel">Sin celular válido</span>
                      )}
                      <button type="button" className="tarea-ia__link" disabled={ocupado === d.id} onClick={() => void marcar(d, 'descartado')}>
                        <X size={13} /> Saltear
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="camp__dest-msg">
                    {d.mensaje}
                    <button type="button" className="tarea-ia__link" disabled={ocupado === d.id} onClick={() => void marcar(d, 'pendiente')}>
                      Deshacer
                    </button>
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  if (vista === 'nueva') {
    return (
      <section className="camp">
        <header className="camp__head">
          <button type="button" className="camp__volver" onClick={() => setVista('lista')}>
            <ArrowLeft size={15} /> Campañas
          </button>
          <div>
            <h3>Nueva campaña</h3>
            <p>Elegí a quién escribirle; RubiaAI personaliza cada mensaje y vos los mandás desde tu WhatsApp.</p>
          </div>
        </header>
        {error && <div className="bandeja-ia__error">{error}</div>}

        <div className="camp__plantillas">
          {PLANTILLAS.map((p) => (
            <button key={p.label} type="button" onClick={() => usarPlantilla(p)}>
              {p.label}
            </button>
          ))}
        </div>

        <div className="camp__filtros">
          <label className="is-ancho">
            Compró (producto)
            <input value={criterios.producto ?? ''} placeholder="Ej: lona, vinilo, tarjetas… (vacío = todos)" onChange={(e) => setCriterios((c) => ({ ...c, producto: e.target.value }))} />
          </label>
          <label>
            Sin comprar desde (días)
            {num('dias_sin_comprar_min')}
          </label>
          <label>
            Hasta (días)
            {num('dias_sin_comprar_max')}
          </label>
          <label>
            Compras mínimas
            {num('compras_min')}
          </label>
          <label>
            Gastó en 12 meses ($)
            {num('monto_min_12m')}
          </label>
          <label>
            No repetir a contactados (días)
            {num('excluir_contactados_dias')}
          </label>
          <button type="button" className="bandeja-ia__btn is-primario" onClick={() => void buscar()} disabled={buscando}>
            {buscando ? <Loader2 size={15} className="spin" /> : <Search size={15} />} Ver clientes
          </button>
        </div>

        {miembros && (
          <>
            <div className="camp__resumen">
              <strong>{elegidos.length}</strong> clientes con WhatsApp
              {totalSeg > miembros.length && <span> (mostrando los {miembros.length} mejores de {totalSeg})</span>}
              {excluidos > 0 && <span> · {excluidos} salteados porque ya recibieron otra campaña</span>}
            </div>
            <ul className="camp__miembros">
              {miembros.map((m) => {
                const fuera = sacados.has(m.telefono)
                return (
                  <li key={m.telefono} className={fuera ? 'is-fuera' : ''}>
                    <label>
                      <input
                        type="checkbox"
                        checked={!fuera}
                        onChange={() =>
                          setSacados((s) => {
                            const n = new Set(s)
                            if (fuera) n.delete(m.telefono)
                            else n.add(m.telefono)
                            return n
                          })
                        }
                      />
                      <span>{m.nombre}</span>
                    </label>
                    <small>
                      {m.compras} compras · hace {m.dias_sin_comprar} d{m.total_12m ? ` · ${plata(m.total_12m)}` : ''}
                      {m.productos.length ? ` · ${m.productos.slice(0, 2).join(', ')}` : ''}
                    </small>
                  </li>
                )
              })}
            </ul>
            {miembros.length > 0 && (
              <div className="camp__crear">
                <label>
                  Nombre
                  <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Lonas otoño" maxLength={120} />
                </label>
                <label className="is-ancho">
                  ¿Qué querés lograr? (RubiaAI escribe a partir de esto)
                  <textarea
                    rows={2}
                    value={objetivo}
                    onChange={(e) => setObjetivo(e.target.value)}
                    maxLength={600}
                    placeholder="Ej: avisar que tenemos lona front a mejor precio este mes y preguntar si necesitan renovar la del local."
                  />
                </label>
                <button type="button" className="bandeja-ia__btn is-primario" disabled={creando || !elegidos.length || !nombre.trim() || !objetivo.trim()} onClick={() => void crear()}>
                  {creando ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                  {creando ? `RubiaAI está escribiendo ${elegidos.length} mensajes…` : `Crear y redactar ${elegidos.length} mensajes`}
                </button>
                <small className="camp__aviso">No se envía nada solo: después mandás cada mensaje con un toque.</small>
              </div>
            )}
          </>
        )}
      </section>
    )
  }

  return (
    <section className="camp">
      <header className="camp__head">
        <div>
          <h3>
            <Megaphone size={17} /> Campañas por WhatsApp
          </h3>
          <p>Mensajes personalizados por RubiaAI para un grupo de clientes.</p>
        </div>
        <button type="button" className="bandeja-ia__btn is-primario" onClick={() => setVista('nueva')}>
          <Sparkles size={15} /> Nueva campaña
        </button>
      </header>
      {error && <div className="bandeja-ia__error">{error}</div>}
      {cargando && !campanas.length ? (
        <div className="bandeja-ia__vacia">
          <Loader2 size={18} className="spin" /> Cargando…
        </div>
      ) : !campanas.length ? (
        <div className="camp__vacio">
          <p>Todavía no hay campañas. Probá con una de estas:</p>
          <div className="camp__plantillas">
            {PLANTILLAS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setVista('nueva')
                  usarPlantilla(p)
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <ul className="camp__lista">
          {campanas.map((c) => {
            const pct = c.total ? Math.round(((c.enviados + c.descartados) / c.total) * 100) : 0
            return (
              <li key={c.id}>
                <button type="button" onClick={() => void abrir(c)}>
                  <div>
                    <strong>{c.nombre}</strong>
                    <small>
                      {new Date(c.created_at).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}
                      {c.creada_por_nombre ? ` · ${c.creada_por_nombre}` : ''}
                    </small>
                  </div>
                  <div className="camp__progreso">
                    <strong>
                      {c.enviados}/{c.total}
                    </strong>
                    <span className="camp__barra">
                      <i style={{ width: `${pct}%` }} />
                    </span>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
