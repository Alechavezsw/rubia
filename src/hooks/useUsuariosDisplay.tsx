import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode
} from 'react'
import {
  loadLegajoDisplayRegistry,
  resolveDisplayNombre,
  resolveOperarioAsignadoLabel
} from '../utils/legajoDisplayRegistry'
import { useAuth } from './useAuth'

type Ctx = {
  displayNombre: (raw?: string | null, id?: number | null) => string
  displayOperario: (
    value?: string | null,
    teamMembers?: Array<{ id: string; name: string }>
  ) => string
}

const UsuariosDisplayContext = createContext<Ctx | null>(null)

export function UsuariosDisplayProvider({ children }: { children: ReactNode }) {
  // Sin sesión (web pública, login) la base rechaza estas consultas: no pedirlas.
  const usuarioId = useAuth().usuario?.id ?? null

  useEffect(() => {
    if (usuarioId == null) return
    let cancelled = false
    const run = () => {
      if (cancelled) return
      void loadLegajoDisplayRegistry()
    }
    const ric =
      typeof requestIdleCallback === 'function'
        ? requestIdleCallback(run, { timeout: 12_000 })
        : null
    const tid = ric == null ? window.setTimeout(run, 3000) : null
    return () => {
      cancelled = true
      if (ric != null && typeof cancelIdleCallback === 'function') cancelIdleCallback(ric as number)
      if (tid != null) window.clearTimeout(tid)
    }
  }, [usuarioId])

  const value = useMemo(
    (): Ctx => ({
      displayNombre: resolveDisplayNombre,
      displayOperario: resolveOperarioAsignadoLabel
    }),
    []
  )

  return (
    <UsuariosDisplayContext.Provider value={value}>{children}</UsuariosDisplayContext.Provider>
  )
}

export function useUsuariosDisplay(): Ctx {
  const ctx = useContext(UsuariosDisplayContext)
  if (!ctx) {
    return {
      displayNombre: resolveDisplayNombre,
      displayOperario: resolveOperarioAsignadoLabel
    }
  }
  return ctx
}

/** @deprecated Ya no fuerza re-render global; el registro se carga en idle. */
export function useUsuariosDisplayBootstrap(): void {
  useUsuariosDisplay()
}
