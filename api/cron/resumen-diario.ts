import type { VercelRequest, VercelResponse } from '@vercel/node'
import { isAnthropicConfigured } from '../_lib/claude/client'
import { partesTelegram, respuestaAgente } from '../_lib/claude/telegramAgent'

/**
 * Cron diario: el agente de Finanzas arma el parte de la mañana con datos reales
 * (ayer: facturación, cobros, pagos y gastos; hoy y próximos 7 días: vencimientos)
 * y lo manda por Telegram.
 *
 * Variables:
 * - ANTHROPIC_API_KEY, TELEGRAM_BOT_TOKEN, SUPABASE_SERVICE_ROLE_KEY
 * - TELEGRAM_RESUMEN_CHAT_IDS: chat ids (separados por coma) que reciben el resumen. Son datos financieros: solo gerencia.
 * - CRON_SECRET: Bearer <CRON_SECRET> (Vercel Cron lo manda solo)
 * Query: ?dry=1 devuelve el texto sin enviarlo.
 */

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || ''

const PEDIDO = `Armá el parte financiero de esta mañana para gerencia. Consultá los datos reales; no inventes cifras.

Incluí, en este orden y solo si hay datos:
1. Ayer: facturación emitida (total y cantidad), cobros recibidos, pagos a proveedores y gastos cargados (total y las 3 categorías más grandes).
2. Hoy: vencimientos de compromisos y cheques a cobrar y a pagar (contraparte, importe).
3. Próximos 7 días: total a cobrar y a pagar por vencimientos, y los 5 más grandes.
4. Atrasados: vencimientos pendientes con fecha pasada (cantidad y total).
5. Una línea final de alerta si ves algo raro (un gasto muy alto, mucho a pagar sin cobros que lo cubran, etc.). Si no hay nada, omitila.

Si una tabla no existe o está vacía, salteá ese punto sin explicar por qué. Máximo unas 25 líneas.`

function authorize(req: VercelRequest): string | null {
  const secret = (process.env.CRON_SECRET || '').trim()
  if (process.env.VERCEL_ENV === 'production' && !secret) return 'Definí CRON_SECRET en Vercel (producción).'
  if (!secret) return null
  if ((req.headers.authorization || '').trim() === `Bearer ${secret}`) return null
  return 'Unauthorized'
}

async function enviar(chatId: string, text: string): Promise<boolean> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true })
    })
    return r.ok && Boolean(((await r.json()) as { ok?: boolean }).ok)
  } catch (e) {
    console.error('[resumen-diario] telegram', e)
    return false
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const authError = authorize(req)
  if (authError) return res.status(authError === 'Unauthorized' ? 401 : 503).json({ ok: false, error: authError })

  const dry = req.query.dry === '1'
  const chatIds = (process.env.TELEGRAM_RESUMEN_CHAT_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!isAnthropicConfigured()) return res.status(503).json({ ok: false, error: 'Falta ANTHROPIC_API_KEY' })
  if (!dry && (!TELEGRAM_BOT_TOKEN || !chatIds.length)) {
    return res.status(503).json({ ok: false, error: 'Configurá TELEGRAM_BOT_TOKEN y TELEGRAM_RESUMEN_CHAT_IDS' })
  }

  const fecha = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long' })
  const cuerpo = await respuestaAgente({
    agentId: 'erp',
    user: null,
    texto: PEDIDO,
    quien: { usuarioId: null, origen: 'resumen-diario' },
    effort: 'medium',
    extraSystem: '\n\nEste mensaje lo genera un proceso automático diario: no hagas preguntas, entregá el parte directamente.'
  })
  const texto = `☀️ Parte financiero · ${fecha}\n\n${cuerpo}`

  if (dry) return res.status(200).json({ ok: true, dry: true, texto })

  const partes = partesTelegram(texto)
  let enviados = 0
  for (const id of chatIds) {
    let ok = true
    for (const p of partes) ok = (await enviar(id, p)) && ok
    if (ok) enviados++
  }
  return res.status(200).json({ ok: enviados > 0, enviados, destinatarios: chatIds.length })
}
