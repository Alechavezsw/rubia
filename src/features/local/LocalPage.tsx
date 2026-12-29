import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSesion } from '../concesionaria/almacen'
import TallerPage from '../concesionaria/paginas/TallerPage'
import Caja from './Caja'
import Compras from './Compras'
import { puedeBorrarLocal, puedeCostos, puedeLocal } from './logica'
import { PestanasLocal } from './piezas'
import Resumen from './Resumen'
import Stock from './Stock'
import Ventas from './Ventas'

/** Equipamiento: el local con sus ventas, stock, pedidos y caja, más las colocaciones (órdenes de siempre). */
export default function LocalPage() {
  const s = useSesion()
  const { search } = useLocation()
  const local = puedeLocal(s)
  // Los enlaces anteriores abren una orden: /equipamiento?id=… y ?vehiculo=…
  const orden = /[?&](id|vehiculo)=/.test(search)
  return (
    <Routes>
      {local && <Route path="ventas" element={<Ventas />} />}
      {local && <Route path="stock" element={<Stock />} />}
      {local && <Route path="caja" element={<Caja />} />}
      {puedeCostos(s) && <Route path="pedidos" element={<Compras />} />}
      {puedeBorrarLocal(s) && <Route path="resumen" element={<Resumen />} />}
      <Route path="colocaciones" element={<TallerPage equipamiento pestanas={<PestanasLocal />} />} />
      <Route path="*" element={<Navigate replace to={local && !orden ? '/equipamiento/ventas' : `/equipamiento/colocaciones${orden ? search : ''}`} />} />
    </Routes>
  )
}
