import { useEffect, useState } from 'react'
import { esVentaLocal } from '../../constants/ventasOrigen'
import { MODO_DEMO, useColeccion } from '../concesionaria/almacen'
import { formatoMonto } from '../concesionaria/logica'
import { cuentaOrden } from '../concesionaria/taller'
import type { OrdenTaller } from '../concesionaria/tipos'
import { Kpis, Vacio } from '../concesionaria/ui'
import { useLocal } from './datos'
import { cuentaVenta, diaArgentina } from './logica'
import { MarcoLocal } from './piezas'

type Renglon = { grupo: 'local' | 'resto'; nombre: string; nota: string; cantidad: number; ARS: number; USD: number }
type Ver = 'todo' | Renglon['grupo']

/** Lo vendido en el mes por el local y por el resto de la empresa, juntos o separados. */
export default function Resumen() {
  const ventas = useLocal('ventas')
  const ordenes = useColeccion('ordenes')
  const operaciones = useColeccion('operaciones')
  const [mes, setMes] = useState(diaArgentina().slice(0, 7))
  const [ver, setVer] = useState<Ver>('todo')
  const [erp, setErp] = useState<{ cantidad: number; total: number; cargando: boolean; error: string }>({ cantidad: 0, total: 0, cargando: !MODO_DEMO, error: '' })
  useEffect(() => {
    if (MODO_DEMO) return
    let vale = true
    setErp({ cantidad: 0, total: 0, cargando: true, error: '' })
    const [a, m] = mes.split('-').map(Number)
    const hasta = `${mes}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`
    import('../../services/api').then(({ default: api }) => api.obtenerVentas(undefined, `${mes}-01`, hasta, 'todos')).then((r) => {
      if (!r.success || !r.data) throw new Error(r.error || 'No se pudieron leer las ventas de la empresa.')
      const filas = r.data.filter((v) => v.estado_pago !== 'Cancelado' && !esVentaLocal(v))
      if (vale) setErp({ cantidad: filas.length, total: filas.reduce((s, v) => s + Number(v.valor_total || 0), 0), cargando: false, error: '' })
    }).catch((e: Error) => vale && setErp({ cantidad: 0, total: 0, cargando: false, error: e.message }))
    return () => { vale = false }
  }, [mes])

  const delMes = (f: string | null) => !!f?.startsWith(mes)
  const locales = ventas.filas.filter((v) => v.estado === 'confirmada' && delMes(v.fecha))
  const trabajos = (grupo: Renglon['grupo'], nombre: string, filtro: (o: OrdenTaller) => boolean): Renglon => {
    const filas = ordenes.filas.filter((o) => o.estado === 'entregado' && o.tipo === 'cliente' && delMes(o.fecha_entrega) && filtro(o))
    const suma = (m: 'ARS' | 'USD') => filas.filter((o) => o.moneda === m).reduce((s, o) => s + cuentaOrden(o).total, 0)
    return { grupo, nombre, nota: 'trabajos entregados', cantidad: filas.length, ARS: suma('ARS'), USD: suma('USD') }
  }
  const autos = operaciones.filas.filter((o) => o.estado === 'entregada' && delMes(o.fecha_entrega))
  const autosEn = (m: 'ARS' | 'USD') => autos.filter((o) => o.moneda === m).reduce((s, o) => s + o.precio - (o.descuento || 0), 0)
  const renglones: Renglon[] = [
    { grupo: 'local', nombre: 'Ventas del local', nota: 'sin contar las anuladas', cantidad: locales.length, ARS: locales.reduce((s, v) => s + cuentaVenta(v).total, 0), USD: 0 },
    trabajos('local', 'Colocaciones', (o) => o.area === 'equipamiento'),
    { grupo: 'resto', nombre: 'Autos', nota: 'entregados', cantidad: autos.length, ARS: autosEn('ARS'), USD: autosEn('USD') },
    trabajos('resto', 'Taller', (o) => o.area !== 'equipamiento'),
    { grupo: 'resto', nombre: 'Otras ventas', nota: 'mostrador y fichas', cantidad: erp.cantidad, ARS: erp.total, USD: 0 }
  ]
  const lista = renglones.filter((r) => ver === 'todo' || r.grupo === ver)
  const total = (m: 'ARS' | 'USD', g?: Renglon['grupo']) => renglones.filter((r) => !g || r.grupo === g).reduce((s, r) => s + r[m], 0)
  const kpi = (id: Ver, label: string, g?: Renglon['grupo']) => ({ label, valor: formatoMonto(total('ARS', g)), nota: total('USD', g) ? `más ${formatoMonto(total('USD', g), 'USD')}` : undefined, activo: ver === id, onClick: () => setVer(id) })
  const partes = [ventas, ordenes, operaciones]
  return (
    <MarcoLocal error={partes.find((x) => x.error)?.error || erp.error}>
      <div className="rm-filtros"><input type="month" aria-label="Mes" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} /></div>
      {partes.some((x) => x.cargando) || erp.cargando ? <Vacio>Cargando el resumen…</Vacio> : (
        <>
          <Kpis datos={[kpi('todo', 'Toda la empresa'), kpi('local', 'Solo el local', 'local'), kpi('resto', 'Sin el local', 'resto')]} />
          <ul className="lo-movs">
            {lista.map((r) => <li key={r.nombre}><span><b>{r.nombre}</b><small>{r.cantidad} {r.nota}</small></span><span>{formatoMonto(r.ARS)}{r.USD > 0 && <small>más {formatoMonto(r.USD, 'USD')}</small>}</span></li>)}
          </ul>
        </>
      )}
    </MarcoLocal>
  )
}
