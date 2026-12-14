import { useEffect, useRef } from 'react'

/**
 * Pasa al formulario real una OP, venta o presupuesto que preparó el agente Ventas.
 * Se guarda en sessionStorage (por si el tablero todavía no está montado) y se avisa
 * con un evento (por si ya lo está). El formulario que la toma la borra.
 */
export type TipoFormularioAgente = 'op' | 'venta' | 'presupuesto'

const KEY = (tipo: TipoFormularioAgente) => `agente_formulario_${tipo}`
const EVENTO = 'plotlab-agente-formulario'

export function abrirFormularioAgente(tipo: TipoFormularioAgente, datos: unknown): void {
  try {
    sessionStorage.setItem(KEY(tipo), JSON.stringify({ datos, at: Date.now() }))
  } catch {
    /* sin storage: queda solo el evento */
  }
  // Después del cambio de ruta, para que el tablero ya esté escuchando.
  setTimeout(() => window.dispatchEvent(new CustomEvent(EVENTO, { detail: { tipo } })), 0)
}

function tomar(tipo: TipoFormularioAgente): unknown | null {
  try {
    const raw = sessionStorage.getItem(KEY(tipo))
    if (!raw) return null
    sessionStorage.removeItem(KEY(tipo))
    const { datos, at } = JSON.parse(raw) as { datos: unknown; at: number }
    // Un pedido viejo (recarga horas después) no se abre solo.
    return Date.now() - at < 10 * 60 * 1000 ? datos : null
  } catch {
    return null
  }
}

/** El tablero / la barra de filtros reciben los datos al montarse o cuando llegan. */
export function useFormularioAgente<T>(tipo: TipoFormularioAgente, onDatos: (datos: T) => void, activo = true): void {
  const cb = useRef(onDatos)
  cb.current = onDatos
  useEffect(() => {
    if (!activo) return
    const revisar = () => {
      const d = tomar(tipo)
      if (d) cb.current(d as T)
    }
    revisar()
    const onEvento = (e: Event) => {
      if ((e as CustomEvent<{ tipo?: string }>).detail?.tipo === tipo) revisar()
    }
    window.addEventListener(EVENTO, onEvento)
    return () => window.removeEventListener(EVENTO, onEvento)
  }, [tipo, activo])
}
