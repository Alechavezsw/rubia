import type { VercelRequest, VercelResponse } from '@vercel/node'
import { cfg } from '../_lib/configuracion'
import { generarBandeja } from '../_lib/ventas/bandeja'

/**
 * Cron de la mañana (lunes a sábado): RubiaAI revisa presupuestos, OP y ventas y arma la bandeja
 * de tareas del CRM con los mensajes redactados. No cambia datos del negocio ni escribe a clientes.
 * Auth: Bearer CRON_SECRET (Vercel Cron lo manda solo).
 */
function authorize(req: VercelRequest): string | null {
  const secret = (process.env.CRON_SECRET || '').trim()
  if (process.env.VERCEL_ENV === 'production' && !secret) return 'Definí CRON_SECRET en Vercel (producción).'
  if (!secret) return null
  if ((req.headers.authorization || '').trim() === `Bearer ${secret}`) return null
  return 'Unauthorized'
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const err = authorize(req)
  if (err) {
    res.status(401).json({ error: err })
    return
  }
  try {
    // Se puede apagar desde Administración → Configuraciones → Bandeja de PlotAI.
    if ((await cfg<boolean>('bandeja.activa')) === false) {
      res.status(200).json({ ok: true, omitido: true, mensaje: 'Revisión automática apagada en Configuraciones.' })
      return
    }
    const r = await generarBandeja({ quienId: null })
    res.status(200).json({ ok: true, ...r })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[cron/ventas-bandeja]', msg)
    res.status(500).json({ error: msg })
  }
}
