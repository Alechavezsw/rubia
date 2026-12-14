import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, Sparkles, Target } from 'lucide-react'
import type { PresupuestoVentaRecord, Venta } from '../../types/api'
import { crmClient, type MetaVentas } from '../../features/ventasCrm/crmClient'
import { crearModeloCierre, pronosticoPonderado } from '../../features/ventasCrm/probabilidad'
import './VentasCrm.css'

type Props = {
  ventas: Venta[]
  presupuestos: PresupuestoVentaRecord[]
  /** Vista propia del vendedor: solo ve su fila. */
  soloMios: boolean
  idUsuario: number | null
  onPreguntarPlotAI: (texto: string) => void
}

const DIA_MS = 24 * 60 * 60 * 1000
const plata = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`
const mesActual = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).slice(0, 7)

function ultimosMeses(n: number): string[] {
  const [y, m] = mesActual().split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 15))
    return d.toISOString().slice(0, 7)
  })
}
const nombreMes = (p: string) => {
  const t = new Date(`${p}-15T12:00:00Z`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

type Fila = {
  id: number | null
  nombre: string
  vendido: number
  ventas: number
  pendiente: number
  pres: number
  ganados: number
  perdidos: number
  abiertos: number
  diasCierre: number[]
}

export default function RendimientoVentasPanel({ ventas, presupuestos, soloMios, idUsuario, onPreguntarPlotAI }: Props) {
  const [periodo, setPeriodo] = useState(mesActual())
  const [metas, setMetas] = useState<MetaVentas[]>([])
  const [puedeEditar, setPuedeEditar] = useState(false)
  const [cargandoMetas, setCargandoMetas] = useState(false)
  const [editando, setEditando] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  const cargarMetas = useCallback(async () => {
    setCargandoMetas(true)
    setError('')
    try {
      const r = await crmClient.metas(periodo)
      setMetas(r.metas)
      setPuedeEditar(r.puede_editar)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las metas.')
    } finally {
      setCargandoMetas(false)
    }
  }, [periodo])

  useEffect(() => {
    void cargarMetas()
  }, [cargarMetas])

  const datos = useMemo(() => {
    const enMes = (f: unknown) => String(f || '').slice(0, 7) === periodo
    const ventaPorId = new Map(ventas.map((v) => [Number(v.id), v]))
    const filas = new Map<string, Fila>()
    const fila = (id: number | null | undefined, nombre: string | null | undefined): Fila => {
      const k = id ? `id:${id}` : `n:${(nombre || 'Sin vendedor').toLowerCase()}`
      let f = filas.get(k)
      if (!f) {
        f = { id: id || null, nombre: nombre || 'Sin vendedor', vendido: 0, ventas: 0, pendiente: 0, pres: 0, ganados: 0, perdidos: 0, abiertos: 0, diasCierre: [] }
        filas.set(k, f)
      }
      return f
    }
    const productos = new Map<string, { descripcion: string; total: number; veces: number }>()
    for (const v of ventas) {
      if (!enMes(v.fecha_venta) || v.estado_pago === 'Cancelado') continue
      const f = fila(v.id_vendedor, v.nombre_vendedor)
      const total = Number(v.valor_total) || 0
      f.vendido += total
      f.ventas += 1
      if (v.estado_pago === 'Pendiente' || v.estado_pago === 'Parcial') f.pendiente += total - (Number(v.monto_pagado) || 0)
      for (const it of v.items || []) {
        const k = String(it.descripcion || '').trim().toLowerCase()
        if (!k) continue
        const p = productos.get(k) || { descripcion: String(it.descripcion).trim(), total: 0, veces: 0 }
        p.total += Number(it.precio_total) || 0
        p.veces += 1
        productos.set(k, p)
      }
    }
    const motivos = new Map<string, number>()
    for (const p of presupuestos) {
      if (!enMes(p.fecha_creacion)) continue
      const f = fila(p.id_vendedor, p.nombre_vendedor)
      f.pres += 1
      if (p.estado === 'convertido') {
        f.ganados += 1
        const v = p.id_venta_asociada ? ventaPorId.get(Number(p.id_venta_asociada)) : undefined
        if (v) {
          const d = Math.round((Date.parse(String(v.fecha_venta)) - Date.parse(String(p.fecha_creacion))) / DIA_MS)
          if (d >= 0 && d < 365) f.diasCierre.push(d)
        }
      } else if (p.estado === 'rechazado' || p.estado === 'cancelado') {
        f.perdidos += 1
        const m = String((p as { motivo_perdida?: string | null }).motivo_perdida || 'Sin motivo cargado').split(':')[0]
        motivos.set(m, (motivos.get(m) || 0) + 1)
      } else f.abiertos += 1
    }
    let lista = [...filas.values()].filter((f) => f.ventas || f.pres)
    if (soloMios) lista = lista.filter((f) => f.id === idUsuario)
    lista.sort((a, b) => b.vendido - a.vendido)
    const tot = lista.reduce(
      (s, f) => ({
        vendido: s.vendido + f.vendido,
        ventas: s.ventas + f.ventas,
        pendiente: s.pendiente + f.pendiente,
        pres: s.pres + f.pres,
        ganados: s.ganados + f.ganados,
        perdidos: s.perdidos + f.perdidos,
        abiertos: s.abiertos + f.abiertos,
        diasCierre: [...s.diasCierre, ...f.diasCierre]
      }),
      { vendido: 0, ventas: 0, pendiente: 0, pres: 0, ganados: 0, perdidos: 0, abiertos: 0, diasCierre: [] as number[] }
    )
    return {
      lista,
      tot,
      motivos: [...motivos.entries()].sort((a, b) => b[1] - a[1]),
      productos: [...productos.values()].sort((a, b) => b.total - a.total).slice(0, 8)
    }
  }, [ventas, presupuestos, periodo, soloMios, idUsuario])

  // Pronóstico ponderado: lo cotizado y abierto × su probabilidad de cierre.
  const pronostico = useMemo(() => {
    const modelo = crearModeloCierre(presupuestos, ventas)
    const propios = soloMios ? presupuestos.filter((p) => Number(p.id_vendedor) === idUsuario) : presupuestos
    return pronosticoPonderado(propios, modelo)
  }, [presupuestos, ventas, soloMios, idUsuario])

  // Proyección lineal del mes en curso.
  const esMesActual = periodo === mesActual()
  const [py, pm] = periodo.split('-').map(Number)
  const diasMes = new Date(Date.UTC(py, pm, 0)).getUTCDate()
  const diaHoy = Number(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).slice(8, 10))
  const proyectar = (n: number) => (esMesActual && diaHoy > 0 ? (n / diaHoy) * diasMes : n)

  const metaDe = (id: number | null) => metas.find((m) => (m.id_vendedor ?? null) === id)?.monto_meta ?? 0
  const mediana = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : null)
  const tasa = (g: number, p: number) => (p ? `${Math.round((g / p) * 100)}%` : '—')

  const guardarMeta = async (id: number | null) => {
    const k = id == null ? 'empresa' : String(id)
    const monto = Number(String(editando[k] || '').replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(monto) || monto < 0) return
    try {
      await crmClient.guardarMeta(periodo, id, monto)
      setEditando((e) => {
        const n = { ...e }
        delete n[k]
        return n
      })
      await cargarMetas()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la meta.')
    }
  }

  const meta = (id: number | null, vendido: number) => {
    const k = id == null ? 'empresa' : String(id)
    const metaMonto = metaDe(id)
    const proy = proyectar(vendido)
    if (k in editando)
      return (
        <span className="rend__meta-edit">
          <input autoFocus inputMode="numeric" value={editando[k]} onChange={(e) => setEditando((x) => ({ ...x, [k]: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && void guardarMeta(id)} />
          <button type="button" onClick={() => void guardarMeta(id)}>
            OK
          </button>
        </span>
      )
    if (!metaMonto)
      return puedeEditar ? (
        <button type="button" className="rend__meta-add" onClick={() => setEditando((x) => ({ ...x, [k]: '' }))}>
          + meta
        </button>
      ) : (
        <span className="rend__muted">—</span>
      )
    const pct = Math.min(100, Math.round((vendido / metaMonto) * 100))
    const pctProy = Math.round((proy / metaMonto) * 100)
    return (
      <span className="rend__meta" title={esMesActual ? `Proyección a fin de mes: ${plata(proy)} (${pctProy}%)` : undefined}>
        <span className="rend__barra">
          <span style={{ width: `${pct}%` }} className={pctProy >= 100 ? 'is-ok' : pctProy >= 80 ? 'is-mid' : 'is-low'} />
        </span>
        <small>
          {pct}% de {plata(metaMonto)}
          {esMesActual ? ` · va a ${pctProy}%` : ''}
        </small>
        {puedeEditar && (
          <button type="button" className="rend__meta-add" onClick={() => setEditando((x) => ({ ...x, [k]: String(metaMonto) }))}>
            editar
          </button>
        )}
      </span>
    )
  }

  const { tot } = datos
  return (
    <section className="rend" aria-label="Rendimiento de ventas">
      <header className="rend__head">
        <div>
          <h3>Rendimiento comercial</h3>
          <p>{soloMios ? 'Tus números del mes' : 'Ventas, presupuestos y metas por vendedor'}</p>
        </div>
        <div className="rend__controles">
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            {ultimosMeses(12).map((m) => (
              <option key={m} value={m}>
                {nombreMes(m)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="bandeja-ia__btn"
            onClick={() =>
              onPreguntarPlotAI(
                `Analizá el rendimiento comercial de ${nombreMes(periodo)}: qué vendedor o producto anda mejor y peor, por qué se pierden presupuestos y 3 acciones concretas para mejorar.`
              )
            }
          >
            <Sparkles size={15} /> Analizar con RubiaAI
          </button>
        </div>
      </header>
      {error && <div className="bandeja-ia__error">{error}</div>}

      <div className="ficha360__kpis rend__kpis">
        <div>
          <span>Vendido</span>
          <strong>{plata(tot.vendido)}</strong>
          {esMesActual && <small>Proyección: {plata(proyectar(tot.vendido))}</small>}
        </div>
        <div>
          <span>Ventas · ticket</span>
          <strong>
            {tot.ventas} · {plata(tot.ventas ? tot.vendido / tot.ventas : 0)}
          </strong>
        </div>
        <div>
          <span>Presupuestos ganados</span>
          <strong>
            {tasa(tot.ganados, tot.pres)} <small>({tot.ganados} de {tot.pres})</small>
          </strong>
        </div>
        <div>
          <span>Días hasta cerrar (mediana)</span>
          <strong>{mediana(tot.diasCierre) ?? '—'}</strong>
        </div>
        {esMesActual && (
          <div title="Suma de cada presupuesto abierto de los últimos 60 días por su probabilidad de cierre, según cómo se vendieron los anteriores.">
            <span>En juego (ponderado)</span>
            <strong>{plata(pronostico.esperado)}</strong>
            <small>
              de {plata(pronostico.monto)} en {pronostico.abiertos} abiertos · fin de mes ≈ {plata(tot.vendido + pronostico.esperado)}
            </small>
          </div>
        )}
        <div className={tot.pendiente > 0 ? 'is-alerta' : ''}>
          <span>Sin cobrar</span>
          <strong>{plata(tot.pendiente)}</strong>
        </div>
        {!soloMios && (
          <div className="rend__kpi-meta">
            <span>
              <Target size={12} /> Meta de la empresa
            </span>
            <strong>{cargandoMetas ? <Loader2 size={14} className="spin" /> : meta(null, tot.vendido)}</strong>
          </div>
        )}
      </div>

      <div className="ficha360__tabla rend__tabla">
        <table>
          <thead>
            <tr>
              <th>Vendedor</th>
              <th className="is-num">Vendido</th>
              <th className="is-num">Ventas</th>
              <th className="is-num">Ticket</th>
              <th className="is-num">Presup.</th>
              <th className="is-num">Ganados</th>
              <th className="is-num">Abiertos</th>
              <th className="is-num">Perdidos</th>
              <th className="is-num">Días cierre</th>
              <th>Meta</th>
            </tr>
          </thead>
          <tbody>
            {datos.lista.map((f) => (
              <tr key={`${f.id}-${f.nombre}`}>
                <td>{f.nombre}</td>
                <td className="is-num">{plata(f.vendido)}</td>
                <td className="is-num">{f.ventas}</td>
                <td className="is-num">{plata(f.ventas ? f.vendido / f.ventas : 0)}</td>
                <td className="is-num">{f.pres}</td>
                <td className="is-num">{tasa(f.ganados, f.pres)}</td>
                <td className="is-num">{f.abiertos}</td>
                <td className="is-num">{f.perdidos}</td>
                <td className="is-num">{mediana(f.diasCierre) ?? '—'}</td>
                <td>{f.id ? meta(f.id, f.vendido) : <span className="rend__muted">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!datos.lista.length && <p className="ventas-pipeline__empty">Sin movimiento en {nombreMes(periodo)}</p>}
      </div>

      <div className="rend__dos">
        <div className="ficha360__bloque">
          <h4>Por qué se pierden</h4>
          {datos.motivos.length ? (
            <ul className="rend__barras">
              {datos.motivos.map(([m, n]) => (
                <li key={m}>
                  <span>{m}</span>
                  <span className="rend__barra">
                    <span style={{ width: `${Math.round((n / datos.motivos[0][1]) * 100)}%` }} className="is-low" />
                  </span>
                  <strong>{n}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rend__muted">
              Todavía no hay presupuestos perdidos con motivo. Al marcar uno como rechazado o cancelado se pide el motivo.
            </p>
          )}
        </div>
        <div className="ficha360__bloque">
          <h4>Productos que más venden</h4>
          {datos.productos.length ? (
            <ul className="rend__barras">
              {datos.productos.map((p) => (
                <li key={p.descripcion}>
                  <span title={p.descripcion}>{p.descripcion}</span>
                  <span className="rend__barra">
                    <span style={{ width: `${Math.round((p.total / datos.productos[0].total) * 100)}%` }} className="is-ok" />
                  </span>
                  <strong>{plata(p.total)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rend__muted">Sin ventas con detalle en el período.</p>
          )}
        </div>
      </div>
    </section>
  )
}
