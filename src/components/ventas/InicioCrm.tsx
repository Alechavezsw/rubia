import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowRight, Flame, MessageCircle, PackageCheck, Receipt, Sparkles, Target, TrendingUp, Truck, UserRoundPlus, Wallet } from 'lucide-react'
import type { PresupuestoVentaRecord, Venta } from '../../types/api'
import { crmClient, type TareaVentas, type TipoTareaVentas } from '../../features/ventasCrm/crmClient'
import { pronosticoPonderado, type ModeloCierre } from '../../features/ventasCrm/probabilidad'
import './VentasCrm.css'

/** Portada del CRM: lo del día, el embudo, lo que está en juego y lo urgente de la bandeja de PlotAI. */

type Props = {
  ventas: Venta[]
  presupuestos: PresupuestoVentaRecord[]
  modelo: ModeloCierre
  nombre: string
  soloMios: boolean
  idUsuario: number | null
  onIr: (tab: 'oportunidades' | 'presupuestos' | 'rendimiento' | 'ventas' | 'por-facturar') => void
  onAbrirPresupuesto: (id: number) => void
  onPreguntarPlotAI: (texto: string) => void
}

const DIA_MS = 24 * 60 * 60 * 1000
const plata = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`
const plataCorta = (n: number) =>
  n >= 1_000_000 ? `$ ${(n / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M` : n >= 1000 ? `$ ${Math.round(n / 1000)} mil` : plata(n)
const hoyAR = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
const diaAR = (iso: unknown) => {
  const t = Date.parse(String(iso || ''))
  return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }) : ''
}

const ICONO_TAREA: Record<TipoTareaVentas, typeof Flame> = {
  seguimiento_presupuesto: MessageCircle,
  convertir_aceptado: Receipt,
  retiro_pendiente: PackageCheck,
  cobranza: Wallet,
  entrega_en_riesgo: Truck,
  reactivar_cliente: UserRoundPlus
}

function saludo(): string {
  const h = Number(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires' }).slice(0, 2))
  return h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches'
}

export default function InicioCrm({ ventas, presupuestos, modelo, nombre, soloMios, idUsuario, onIr, onAbrirPresupuesto, onPreguntarPlotAI }: Props) {
  const [tareas, setTareas] = useState<TareaVentas[] | null>(null)
  const [metaMes, setMetaMes] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    let vivo = true
    crmClient
      .bandeja()
      .then((r) => vivo && setTareas(r.tareas))
      .catch(() => vivo && setTareas([]))
    crmClient
      .metas(hoyAR().slice(0, 7))
      .then((r) => {
        if (!vivo) return
        const m = r.metas.find((x) => (soloMios ? x.id_vendedor === idUsuario : x.id_vendedor == null))
        setMetaMes(m ? m.monto_meta : null)
      })
      .catch(() => null)
    return () => {
      vivo = false
    }
  }, [soloMios, idUsuario])

  const d = useMemo(() => {
    const mias = <T extends { id_vendedor?: number | null }>(xs: T[]) => (soloMios ? xs.filter((x) => Number(x.id_vendedor) === idUsuario) : xs)
    const vs = mias(ventas).filter((v) => v.estado_pago !== 'Cancelado')
    const ps = mias(presupuestos)
    const hoy = hoyAR()
    const mes = hoy.slice(0, 7)

    // Ventas de los últimos 14 días, por día.
    const dias: Array<{ dia: string; total: number; n: number }> = []
    for (let i = 13; i >= 0; i--) dias.push({ dia: diaAR(new Date(Date.now() - i * DIA_MS).toISOString()), total: 0, n: 0 })
    const idx = new Map(dias.map((x, i) => [x.dia, i]))
    let vendidoMes = 0
    let sinCobrar = 0
    for (const v of vs) {
      const dv = diaAR(v.fecha_venta)
      const total = Number(v.valor_total) || 0
      const i = idx.get(dv)
      if (i != null) {
        dias[i].total += total
        dias[i].n += 1
      }
      if (dv.slice(0, 7) === mes) vendidoMes += total
      if ((v.estado_pago === 'Pendiente' || v.estado_pago === 'Parcial') && v.metodo_pago !== 'Cuenta Corriente') sinCobrar += total - (Number(v.monto_pagado) || 0)
    }

    // Embudo de presupuestos de los últimos 30 días.
    const desde = Date.now() - 30 * DIA_MS
    const recientes = ps.filter((p) => Date.parse(String(p.fecha_creacion)) >= desde)
    const enviados = recientes.filter((p) => p.estado !== 'borrador')
    const aceptados = recientes.filter((p) => p.estado === 'aceptado' || p.estado === 'convertido')
    const vendidos = recientes.filter((p) => p.estado === 'convertido')
    const embudo = [
      { label: 'Creados', n: recientes.length, monto: recientes.reduce((s, p) => s + (Number(p.precio_total) || 0), 0) },
      { label: 'Enviados', n: enviados.length, monto: enviados.reduce((s, p) => s + (Number(p.precio_total) || 0), 0) },
      { label: 'Aceptados', n: aceptados.length, monto: aceptados.reduce((s, p) => s + (Number(p.precio_total) || 0), 0) },
      { label: 'Vendidos', n: vendidos.length, monto: vendidos.reduce((s, p) => s + (Number(p.precio_total) || 0), 0) }
    ]

    // Presupuestos calientes: lo que más se espera vender (monto × probabilidad).
    const calientes = ps
      .map((p) => ({ p, pr: modelo.prob(p) }))
      .filter((x): x is { p: PresupuestoVentaRecord; pr: NonNullable<typeof x.pr> } => !!x.pr && Date.now() - Date.parse(String(x.p.fecha_envio || x.p.fecha_creacion)) < 45 * DIA_MS)
      .map((x) => ({ ...x, esperado: ((Number(x.p.precio_total) || 0) * x.pr.pct) / 100 }))
      .sort((a, b) => b.esperado - a.esperado)
      .slice(0, 6)

    return {
      dias,
      hoy: dias[dias.length - 1],
      vendidoMes,
      sinCobrar,
      embudo,
      calientes,
      pron: pronosticoPonderado(ps, modelo),
      conversion: enviados.length ? Math.round((vendidos.length / enviados.length) * 100) : null
    }
  }, [ventas, presupuestos, modelo, soloMios, idUsuario])

  const maxDia = Math.max(1, ...d.dias.map((x) => x.total))
  const [y, m] = hoyAR().split('-').map(Number)
  const diasMes = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const diaHoy = Number(hoyAR().slice(8, 10))
  const proyeccion = (d.vendidoMes / Math.max(1, diaHoy)) * diasMes
  const pctMeta = metaMes ? Math.min(100, Math.round((d.vendidoMes / metaMes) * 100)) : null
  const urgentes = (tareas || []).slice(0, 5)
  const primerNombre = nombre.split(' ')[0] || ''
  const fechaLarga = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Argentina/Buenos_Aires' })

  return (
    <div className="inicio">
      <section className="inicio__hero">
        <div>
          <p className="inicio__fecha">{fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1)}</p>
          <h2>
            {saludo()}
            {primerNombre ? `, ${primerNombre}` : ''} 👋
          </h2>
          <p className="inicio__linea">
            <Sparkles size={14} aria-hidden />
            {tareas == null
              ? 'RubiaAI está mirando tu día…'
              : `${tareas.length ? `Tenés ${tareas.length} ${tareas.length === 1 ? 'cosa' : 'cosas'} para atender` : 'No tenés pendientes en la bandeja'} y ${plataCorta(d.pron.esperado)} en presupuestos que probablemente se vendan.`}
          </p>
        </div>
        <div className="inicio__hero-acciones">
          <button type="button" className="bandeja-ia__btn is-primario" onClick={() => onIr('oportunidades')}>
            Empezar el día <ArrowRight size={15} />
          </button>
          <button type="button" className="bandeja-ia__btn" onClick={() => onPreguntarPlotAI('¿Qué tengo que atender hoy? Ordenalo por lo que más plata mueve.')}>
            <Sparkles size={15} /> Preguntar a RubiaAI
          </button>
        </div>
      </section>

      <section className="inicio__kpis">
        <div className="inicio__kpi">
          <span>Vendido hoy</span>
          <strong>{plata(d.hoy.total)}</strong>
          <small>
            {d.hoy.n} {d.hoy.n === 1 ? 'venta' : 'ventas'}
          </small>
        </div>
        <div className="inicio__kpi is-meta">
          <span>
            <Target size={12} aria-hidden /> Mes{metaMes ? ' vs meta' : ''}
          </span>
          <strong>{plata(d.vendidoMes)}</strong>
          {pctMeta != null ? (
            <>
              <span className="inicio__meta-barra" role="img" aria-label={`${pctMeta}% de la meta`}>
                <i style={{ width: `${pctMeta}%` }} />
                <b style={{ left: `${Math.min(100, (diaHoy / diasMes) * 100)}%` }} title="Dónde deberías estar hoy" />
              </span>
              <small>
                {pctMeta}% de {plataCorta(metaMes!)} · proyección {plataCorta(proyeccion)}
              </small>
            </>
          ) : (
            <small>Proyección a fin de mes: {plataCorta(proyeccion)}</small>
          )}
        </div>
        <div className="inicio__kpi">
          <span>
            <TrendingUp size={12} aria-hidden /> En juego
          </span>
          <strong>{plata(d.pron.esperado)}</strong>
          <small>
            ponderado, de {plataCorta(d.pron.monto)} cotizados
          </small>
        </div>
        <div className="inicio__kpi">
          <span>Cierre de presupuestos</span>
          <strong>{d.conversion != null ? `${d.conversion}%` : '—'}</strong>
          <small>últimos 30 días</small>
        </div>
        <button type="button" className={`inicio__kpi${d.sinCobrar > 0 ? ' is-alerta' : ''}`} onClick={() => onIr('ventas')}>
          <span>
            <Wallet size={12} aria-hidden /> Sin cobrar (mostrador)
          </span>
          <strong>{plata(d.sinCobrar)}</strong>
          <small>Ver ventas →</small>
        </button>
      </section>

      <div className="inicio__grilla">
        <section className="inicio__panel inicio__panel--tareas">
          <header>
            <h3>
              <Flame size={15} aria-hidden /> Lo más urgente
            </h3>
            <button type="button" onClick={() => onIr('oportunidades')}>
              Ver bandeja <ArrowRight size={13} />
            </button>
          </header>
          {tareas == null ? (
            <p className="inicio__vacio">Cargando…</p>
          ) : !urgentes.length ? (
            <p className="inicio__vacio">Nada urgente. 🎉 RubiaAI revisa todo cada mañana.</p>
          ) : (
            <ul className="inicio__tareas">
              {urgentes.map((t) => {
                const Icono = ICONO_TAREA[t.tipo] || AlertTriangle
                return (
                  <li key={t.id}>
                    <button type="button" onClick={() => onIr('oportunidades')}>
                      <span className={`inicio__tarea-icono is-${t.tipo}`}>
                        <Icono size={14} />
                      </span>
                      <span className="inicio__tarea-txt">
                        <strong>{t.titulo}</strong>
                        <small>{t.accion_sugerida || t.motivo}</small>
                      </span>
                      {t.monto ? <span className="inicio__tarea-monto">{plataCorta(t.monto)}</span> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="inicio__panel">
          <header>
            <h3>Ventas de los últimos 14 días</h3>
            <button type="button" onClick={() => onIr('rendimiento')}>
              Rendimiento <ArrowRight size={13} />
            </button>
          </header>
          <div className="inicio__barras" onMouseLeave={() => setHover(null)}>
            {d.dias.map((x, i) => {
              const fecha = new Date(`${x.dia}T12:00:00Z`)
              const finde = fecha.getUTCDay() === 0
              return (
                <div key={x.dia} className={`inicio__barra${hover === i ? ' is-hover' : ''}${finde ? ' is-domingo' : ''}`} onMouseEnter={() => setHover(i)}>
                  <span className="inicio__barra-col">
                    <i style={{ height: `${x.total ? Math.max(3, (x.total / maxDia) * 100) : 0}%` }} />
                  </span>
                  <small>{fecha.getUTCDate()}</small>
                  {hover === i && (
                    <span className={`inicio__tooltip${i >= 10 ? ' is-derecha' : i <= 2 ? ' is-izquierda' : ''}`} role="tooltip">
                      <b>{fecha.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</b>
                      {plata(x.total)} · {x.n} {x.n === 1 ? 'venta' : 'ventas'}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        <section className="inicio__panel">
          <header>
            <h3>Embudo de presupuestos · 30 días</h3>
            <button type="button" onClick={() => onIr('presupuestos')}>
              Pipeline <ArrowRight size={13} />
            </button>
          </header>
          <ol className="inicio__embudo">
            {d.embudo.map((e, i) => {
              const base = d.embudo[0].n || 1
              const pct = Math.round((e.n / base) * 100)
              const paso = i > 0 && d.embudo[i - 1].n ? Math.round((e.n / d.embudo[i - 1].n) * 100) : null
              return (
                <li key={e.label}>
                  <span className="inicio__embudo-label">{e.label}</span>
                  <span className="inicio__embudo-barra">
                    <i style={{ width: `${Math.max(pct, e.n ? 2 : 0)}%` }} />
                  </span>
                  <span className="inicio__embudo-num">
                    <strong>{e.n}</strong> {plataCorta(e.monto)}
                    {paso != null && <small>{paso}% del paso anterior</small>}
                  </span>
                </li>
              )
            })}
          </ol>
        </section>

        <section className="inicio__panel">
          <header>
            <h3>
              <TrendingUp size={15} aria-hidden /> Presupuestos más prometedores
            </h3>
            <button type="button" onClick={() => onIr('presupuestos')}>
              Todos <ArrowRight size={13} />
            </button>
          </header>
          {!d.calientes.length ? (
            <p className="inicio__vacio">No hay presupuestos abiertos.</p>
          ) : (
            <ul className="inicio__calientes">
              {d.calientes.map(({ p, pr }) => {
                const nivel = pr.pct >= 60 ? 'alta' : pr.pct >= 30 ? 'media' : 'baja'
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => onAbrirPresupuesto(p.id)} title={pr.factores.join('\n')}>
                      <span className="inicio__cal-txt">
                        <strong>{p.cliente_nombre || 'Cliente'}</strong>
                        <small>
                          {p.numero_presupuesto} · {plata(Number(p.precio_total) || 0)}
                          {p.estado === 'aceptado' ? ' · aceptado' : ''}
                        </small>
                      </span>
                      <span className={`venta-pipeline-card__prob is-${nivel} inicio__cal-prob`}>
                        <span className="venta-pipeline-card__prob-bar">
                          <i style={{ width: `${pr.pct}%` }} />
                        </span>
                        {pr.pct}%
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
