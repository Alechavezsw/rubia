import type { WorkPoolJob } from '../../types/workPool'

export const OPERARIO_EXTERNO_ROLES = ['operario-diseno', 'operario-bolsa'] as const
export type OperarioExternoRol = (typeof OPERARIO_EXTERNO_ROLES)[number]

export function isOperarioExternoRol(rol?: string | null): rol is OperarioExternoRol {
  return !!rol && (OPERARIO_EXTERNO_ROLES as readonly string[]).includes(rol)
}

/** Panel del operario externo (no confundir con /plot-design ni /bolsa-plot de administración). */
export const OPERARIO_EXTERNO_DASHBOARD = {
  diseno: '/operario-externo/diseno',
  bolsa: '/operario-externo/bolsa'
} as const

/** Login dedicado (estilo phi), distinto del /login de staff Rubia Motors. */
export const OPERARIO_EXTERNO_LOGIN = '/operario-externo/login' as const

export function operarioExternoHomeRoute(rol?: string | null): string | null {
  if (rol === 'operario-diseno') return OPERARIO_EXTERNO_DASHBOARD.diseno
  if (rol === 'operario-bolsa') return OPERARIO_EXTERNO_DASHBOARD.bolsa
  return null
}

export function operarioExternoDashboardForRubro(
  rubro: 'diseno' | 'instalaciones' | 'metalurgica'
): string {
  return rubro === 'diseno'
    ? OPERARIO_EXTERNO_DASHBOARD.diseno
    : OPERARIO_EXTERNO_DASHBOARD.bolsa
}

/** Operario externo puede ver bolsa libre y tomar trabajos publicados. */
export function operarioExternoPuedeTomarBolsa(): boolean {
  return true
}

export function maskJobForOperarioExterno(job: WorkPoolJob): WorkPoolJob {
  const meta = { ...(job.metadata ?? {}) }
  if (job.numero_pedido) meta.numero_pedido = job.numero_pedido
  return {
    ...job,
    numero_op: null,
    id_orden: null,
    metadata: meta
  }
}

export function jobPedidoLabel(job: WorkPoolJob): string | null {
  return job.numero_pedido || (job.metadata?.numero_pedido as string) || null
}

export function solicitudTipoLabel(tipo: 'diseno' | 'bolsa'): string {
  return tipo === 'diseno' ? 'Bolsa de diseño' : 'Bolsa de trabajos'
}
