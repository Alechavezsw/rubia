import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useSesion } from '../concesionaria/almacen'
import { formatoMonto } from '../concesionaria/logica'
import { puedeLeer } from '../concesionaria/permisos'
import { Pagina } from '../concesionaria/ui'
import { coincide } from '../buscador/coincidencias'
import { puedeBorrarLocal, puedeCostos, puedeLocal, type Articulo } from './logica'
import './local.css'

export function PestanasLocal() {
  const s = useSesion()
  const local = puedeLocal(s)
  const barra = useRef<HTMLElement>(null)
  // En el celular no entran todas: la barra se corre hasta la actual.
  useEffect(() => {
    const actual = barra.current?.querySelector<HTMLElement>('.active')
    if (barra.current && actual) barra.current.scrollLeft = actual.offsetLeft - barra.current.offsetLeft - (barra.current.clientWidth - actual.clientWidth) / 2
  }, [])
  const secciones: Array<[string, string, boolean]> = [
    ['ventas', 'Ventas', local], ['stock', 'Stock', local], ['pedidos', 'Pedidos a proveedores', puedeCostos(s)], ['caja', 'Caja', local],
    ['colocaciones', 'Colocaciones', puedeLeer('ordenes', s)], ['resumen', 'Resumen', puedeBorrarLocal(s)]
  ]
  return (
    <nav ref={barra} className="lo-tabs" aria-label="Local de equipamiento">
      {secciones.filter(([, , puede]) => puede).map(([ruta, label]) => <NavLink key={ruta} to={`/equipamiento/${ruta}`}>{label}</NavLink>)}
    </nav>
  )
}

export const MarcoLocal = ({ acciones, error, children }: { acciones?: ReactNode; error?: string; children: ReactNode }) => (
  <Pagina titulo="Equipamiento" acciones={acciones} error={error}>
    <PestanasLocal />
    {children}
  </Pagina>
)

/** Buscador para sumar artículos a una venta o a un pedido. Enter agrega el primero: sirve con lector de código. */
export function BuscarArticulo({ articulos, onElegir, soloProductos, children }: { articulos: Articulo[]; onElegir: (a: Articulo) => void; soloProductos?: boolean; children?: ReactNode }) {
  const [q, setQ] = useState('')
  const t = q.trim()
  const lista = !t ? [] : articulos
    .filter((a) => a.activo && (!soloProductos || a.tipo === 'producto') && coincide(t, [a.codigo, a.nombre, a.marca, a.categoria]))
    .sort((a, b) => Number(b.codigo === t.toUpperCase()) - Number(a.codigo === t.toUpperCase()))
    .slice(0, 8)
  const elegir = (a: Articulo) => { onElegir(a); setQ('') }
  return (
    <div className="lo-buscar rm-ancho">
      <div className="lo-buscar-fila">
        <input
          type="search" aria-label="Agregar artículo" placeholder="Agregar artículo por nombre o código" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            if (lista[0]) elegir(lista[0])
          }}
        />
        {children}
      </div>
      {t && (
        <ul>
          {lista.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => elegir(a)}>
                <span><b>{a.nombre}</b><small>{[a.codigo, a.marca, a.tipo === 'servicio' ? 'Servicio' : `${a.stock} en stock`].filter(Boolean).join(' · ')}</small></span>
                <span className="rm-num">{a.precio == null ? 'Sin precio' : formatoMonto(a.precio)}</span>
              </button>
            </li>
          ))}
          {!lista.length && <li className="lo-nada">No hay artículos con «{t}».</li>}
        </ul>
      )}
    </div>
  )
}

/** Cifra dentro de un renglón de artículos. */
export const Cifra = ({ label, valor, onCambio }: { label: string; valor: number; onCambio: (n: number) => void }) => (
  <input inputMode="numeric" aria-label={label} placeholder={label} value={valor ? valor.toLocaleString('es-AR') : ''} onChange={(e) => onCambio(Number(e.target.value.replace(/\D/g, '').slice(0, 11)) || 0)} />
)

/** Espera a que se deje de escribir. */
export function useDemorado<T>(valor: T, ms = 250): T {
  const [v, setV] = useState(valor)
  useEffect(() => {
    const t = window.setTimeout(() => setV(valor), ms)
    return () => window.clearTimeout(t)
  }, [valor, ms])
  return v
}
