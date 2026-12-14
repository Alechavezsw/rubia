import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { apiService } from '../services/api'
import type { BandejaPortalItem } from '../types/api'
import './PortalClientesBandejaPage.css'

type Filtro = 'todo' | BandejaPortalItem['tipo']

const FILTROS: Array<{ id: Filtro; texto: string }> = [
  { id: 'todo', texto: 'Todo' },
  { id: 'mensaje', texto: 'Mensajes' },
  { id: 'compra', texto: 'Compras' },
  { id: 'pedido', texto: 'Pedidos' },
  { id: 'presupuesto', texto: 'Presupuestos' },
  { id: 'alta', texto: 'Altas' }
]

const ICONO: Record<BandejaPortalItem['tipo'], string> = {
  mensaje: '💬',
  compra: '🛒',
  pedido: '📋',
  presupuesto: '💰',
  alta: '🙋'
}

function hace(desde: string): { texto: string; demorado: boolean } {
  const min = Math.max(0, Math.round((Date.now() - new Date(desde).getTime()) / 60000))
  const demorado = min >= 24 * 60
  if (min < 60) return { texto: `hace ${min} min`, demorado }
  const h = Math.round(min / 60)
  if (h < 24) return { texto: `hace ${h} h`, demorado }
  const d = Math.round(h / 24)
  return { texto: `hace ${d} día${d === 1 ? '' : 's'}`, demorado }
}

const pesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })

export default function PortalClientesBandejaPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [items, setItems] = useState<BandejaPortalItem[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todo')

  const cargar = useCallback(async () => {
    setCargando(true)
    const res = await apiService.getBandejaPortalClientes()
    if (res.success) {
      setItems(res.data ?? [])
      setError(null)
    } else {
      setError(res.error ?? 'No se pudo cargar la bandeja')
    }
    setCargando(false)
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const cuenta = useMemo(() => {
    const c: Record<Filtro, number> = { todo: items.length, mensaje: 0, compra: 0, pedido: 0, presupuesto: 0, alta: 0 }
    for (const i of items) c[i.tipo] += 1
    return c
  }, [items])

  const visibles = filtro === 'todo' ? items : items.filter((i) => i.tipo === filtro)

  return (
    <div className="pcb">
      <div className="pcb__cabecera">
        <div>
          <h2>Bandeja</h2>
          <p>Todo lo que espera una respuesta tuya, del más viejo al más nuevo.</p>
        </div>
        <div className="pcb__botones">
          {items.length > 0 && (
            <button
              type="button"
              className="pcb__plotai"
              onClick={() =>
                navigate(
                  `${location.pathname}#agentes?agente=portal&contexto=${encodeURIComponent('Bandeja del portal')}&q=${encodeURIComponent(
                    'Revisá la bandeja del portal: decime qué atiendo primero y prepará las respuestas de los mensajes que están esperando.'
                  )}`
                )
              }
            >
              ✦ Que RubiaAI ordene la bandeja
            </button>
          )}
          <button type="button" className="pcb__actualizar" onClick={() => void cargar()} disabled={cargando}>
            {cargando ? 'Actualizando…' : '↻ Actualizar'}
          </button>
        </div>
      </div>

      <div className="pcb__filtros" role="tablist">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filtro === f.id}
            className={`pcb__filtro${filtro === f.id ? ' pcb__filtro--activo' : ''}`}
            onClick={() => setFiltro(f.id)}
            disabled={f.id !== 'todo' && cuenta[f.id] === 0}
          >
            {f.texto}
            <span className="pcb__filtro-n">{cuenta[f.id]}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="pcb__error">
          No se pudo cargar la bandeja: {error}
        </div>
      )}

      {!error && !cargando && visibles.length === 0 && (
        <div className="pcb__vacio">
          <span aria-hidden>✅</span>
          <h3>Nada pendiente</h3>
          <p>Cuando un cliente escriba, compre, pida un presupuesto o pida acceso, aparece acá.</p>
        </div>
      )}

      <ul className="pcb__lista">
        {visibles.map((i) => {
          const t = hace(i.desde)
          return (
            <li key={i.clave} className={`pcb__item pcb__item--${i.tipo}`}>
              <span className="pcb__icono" aria-hidden>{ICONO[i.tipo]}</span>
              <div className="pcb__cuerpo">
                <div className="pcb__titulo">{i.titulo}</div>
                <div className="pcb__cliente">{i.cliente}</div>
                <div className="pcb__detalle">{i.detalle}</div>
              </div>
              <div className="pcb__lado">
                <span className={`pcb__hace${t.demorado ? ' pcb__hace--demorado' : ''}`}>{t.texto}</span>
                {typeof i.monto === 'number' && i.monto > 0 && <span className="pcb__monto">{pesos.format(i.monto)}</span>}
                <button type="button" className="pcb__accion" onClick={() => navigate(i.ruta)}>
                  {i.accion} →
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
