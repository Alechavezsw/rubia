import { useEffect, useState } from 'react'
import { staffAuthHeaders } from '../services/staffSession'
import { plotLabFetch } from '../utils/plotLabApiOrigin'
import './ErpUsoIaPage.css'

type Grupo = { clave: string; llamadas: number; costo_usd: number; tokens: number }
type Resumen = {
  dias: number
  total_usd: number
  hoy_usd: number
  llamadas: number
  limites: { por_usuario_usd: number; publico_usd: number }
  por_dia: Grupo[]
  por_usuario: Grupo[]
  por_origen: Grupo[]
  por_modelo: Grupo[]
}

const ORIGEN_LABEL: Record<string, string> = {
  'generate-content': 'RubiaAI (chats, cajas, conciliación)',
  'agente-general': 'Agente Rubia Motors',
  'agente-erp': 'Agente Finanzas',
  'agente-rrhh': 'Agente RRHH',
  'agente-atencion': 'Agente Atención',
  'extract-ticket': 'Lectura de tickets',
  'extract-certificado': 'Lectura de certificados',
  'extract-cv': 'Análisis de CV',
  'submit-cv': 'CV recibidos (web)',
  'filtro-postulantes': 'Filtro de postulantes',
  'portal-brief': 'Portal clientes: brief',
  'portal-pedido': 'Portal clientes: pedido',
  'satisfaccion-informe': 'Informe de satisfacción',
  'asistencia-reloj': 'Análisis de asistencia',
  telegram: 'Bot de Telegram'
}

const usd = (n: number) => `US$ ${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const tokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n))

function Tabla({ titulo, filas, etiqueta }: { titulo: string; filas: Grupo[]; etiqueta?: (k: string) => string }) {
  const max = Math.max(...filas.map((f) => f.costo_usd), 0.01)
  return (
    <section className="usoia-card">
      <h2>{titulo}</h2>
      {filas.length === 0 ? (
        <p className="usoia-vacio">Sin datos en el período.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th></th>
              <th className="num">Llamadas</th>
              <th className="num">Tokens</th>
              <th className="num">Costo</th>
            </tr>
          </thead>
          <tbody>
            {filas.slice(0, 15).map((f) => (
              <tr key={f.clave}>
                <td>
                  <div className="usoia-label">{etiqueta ? etiqueta(f.clave) : f.clave}</div>
                  <div className="usoia-bar" style={{ width: `${(f.costo_usd / max) * 100}%` }} />
                </td>
                <td className="num">{f.llamadas}</td>
                <td className="num">{tokens(f.tokens)}</td>
                <td className="num">{usd(f.costo_usd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default function ErpUsoIaPage() {
  const [dias, setDias] = useState(30)
  const [data, setData] = useState<Resumen | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    let vivo = true
    setCargando(true)
    setError('')
    plotLabFetch(`/api/agents/uso?dias=${dias}`, { headers: staffAuthHeaders() })
      .then(async (r) => {
        const j = (await r.json().catch(() => ({}))) as Resumen & { error?: string }
        if (!r.ok) throw new Error(j.error || `Error ${r.status}`)
        if (vivo) setData(j)
      })
      .catch((e: Error) => vivo && setError(e.message))
      .finally(() => vivo && setCargando(false))
    return () => {
      vivo = false
    }
  }, [dias])

  const maxDia = Math.max(...(data?.por_dia.map((d) => d.costo_usd) || [0]), 0.01)

  return (
    <div className="usoia-page">
      <header className="usoia-header">
        <div>
          <h1>Uso de IA</h1>
          <p>Consumo de Claude (Anthropic) en Rubia Motors. Precios de lista en dólares.</p>
        </div>
        <select value={dias} onChange={(e) => setDias(Number(e.target.value))} aria-label="Período">
          <option value={1}>Hoy</option>
          <option value={7}>Últimos 7 días</option>
          <option value={30}>Últimos 30 días</option>
          <option value={90}>Últimos 90 días</option>
        </select>
      </header>

      {error && <div className="usoia-alert">{error}</div>}
      {cargando && !data && <p className="usoia-vacio">Cargando…</p>}

      {data && (
        <>
          <div className="usoia-kpis">
            <div className="usoia-kpi">
              <span>Hoy</span>
              <strong>{usd(data.hoy_usd)}</strong>
            </div>
            <div className="usoia-kpi">
              <span>Período</span>
              <strong>{usd(data.total_usd)}</strong>
            </div>
            <div className="usoia-kpi">
              <span>Llamadas</span>
              <strong>{data.llamadas.toLocaleString('es-AR')}</strong>
            </div>
            <div className="usoia-kpi">
              <span>Tope diario</span>
              <strong>{usd(data.limites.por_usuario_usd)}</strong>
              <small>por usuario (gerencia x4) · público {usd(data.limites.publico_usd)}</small>
            </div>
          </div>

          {data.por_dia.length > 1 && (
            <section className="usoia-card">
              <h2>Costo por día</h2>
              <div className="usoia-dias">
                {data.por_dia.map((d) => (
                  <div key={d.clave} className="usoia-dia" title={`${d.clave}: ${usd(d.costo_usd)} · ${d.llamadas} llamadas`}>
                    <div className="usoia-dia-bar" style={{ height: `${Math.max(2, (d.costo_usd / maxDia) * 100)}%` }} />
                  </div>
                ))}
              </div>
              <div className="usoia-dias-eje">
                <span>{data.por_dia[0].clave.split('-').reverse().join('/')}</span>
                <span>{data.por_dia[data.por_dia.length - 1].clave.split('-').reverse().join('/')}</span>
              </div>
            </section>
          )}

          <div className="usoia-grid">
            <Tabla titulo="Por usuario" filas={data.por_usuario} />
            <Tabla titulo="Por función" filas={data.por_origen} etiqueta={(k) => ORIGEN_LABEL[k] || k} />
          </div>
          <Tabla titulo="Por modelo" filas={data.por_modelo} />
        </>
      )}
    </div>
  )
}
