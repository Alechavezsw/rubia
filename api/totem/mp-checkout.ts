import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'
import {
  buildTotemCheckoutExternalRef,
  createCheckoutPreference,
  getMercadoPagoWebhookBaseUrl,
  isMercadoPagoConfigured,
  mpInitPoint
} from '../_lib/mercadopago'
import { getPlotLabAllowedOrigins, PLOT_LAB_PRIMARY_ORIGIN } from '../_lib/plotLabOrigins'
import { handleOptions, setCorsRestricted } from '../plotai/plotaiHttp'
import { cotizarTotemImpresionLista1, normalizeTotemPrintPapel } from '../_lib/totemPrintLista1'

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

function getSupabase() {
  if (!supabaseUrl || !supabaseKey) return null
  return createClient(supabaseUrl, supabaseKey)
}

function publicOrigin(req: VercelRequest): string {
  const allowed = getPlotLabAllowedOrigins()
  const origin = String(req.headers.origin || '')
  if (origin && allowed.includes(origin)) return origin
  return allowed[0] || PLOT_LAB_PRIMARY_ORIGIN
}

type Draft = {
  cliente_nombre?: string
  cliente_dni?: string
  cliente_telefono?: string
  cantidad_hojas?: number
  tipo_impresion?: string
  origen_archivo?: string
  archivo_url?: string
  archivo_nombre?: string
  valor_total?: number
  formato_impresion?: 'A4' | 'A3' | 'A3E'
  papel_impresion?: string
  faz_impresion?: 'simple' | 'doble'
  modo_color?: 'auto' | 'color' | 'bn' | string
  color_pages?: number
  bw_pages?: number
  descripcion?: string
  jobs?: unknown
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsRestricted(req, res)
  if (handleOptions(req, res)) return

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Método no permitido' })
    return
  }

  if (!isMercadoPagoConfigured()) {
    res.status(503).json({ ok: false, error: 'Mercado Pago no configurado en el servidor' })
    return
  }

  const supabase = getSupabase()
  if (!supabase) {
    res.status(503).json({ ok: false, error: 'Supabase no configurado' })
    return
  }

  const body = (req.body ?? {}) as { draft?: Draft }
  const draft = body.draft
  if (!draft || typeof draft !== 'object') {
    res.status(400).json({ ok: false, error: 'Falta draft de la solicitud' })
    return
  }

  const tipoImpresion = String(draft.tipo_impresion || '').trim()
  const tipoLower = tipoImpresion.toLowerCase()
  const formatoDraft = String(draft.formato_impresion || '').toUpperCase()
  const formato =
    formatoDraft === 'A3E' ||
    tipoLower.includes('extend') ||
    tipoLower.includes('a3e') ||
    (tipoLower.includes('32') && tipoLower.includes('45'))
      ? 'A3E'
      : formatoDraft === 'A3' || tipoLower.includes('a3')
        ? 'A3'
        : 'A4'
  const papel = normalizeTotemPrintPapel(draft.papel_impresion || tipoImpresion)
  const faz =
    String(draft.faz_impresion || '').toLowerCase() === 'doble' || tipoLower.includes('doble faz')
      ? 'doble'
      : 'simple'

  const payload = {
    cliente_nombre: String(draft.cliente_nombre || '').trim(),
    cliente_dni: String(draft.cliente_dni || '').trim(),
    cliente_telefono: String(draft.cliente_telefono || '').trim(),
    cantidad_hojas: Math.max(1, Math.floor(Number(draft.cantidad_hojas) || 1)),
    tipo_impresion: tipoImpresion,
    origen_archivo: String(draft.origen_archivo || '').trim(),
    archivo_url: String(draft.archivo_url || '').trim(),
    archivo_nombre: String(draft.archivo_nombre || '').trim(),
    formato_impresion: formato,
    papel_impresion: papel,
    faz_impresion: faz,
    modo_color: String(draft.modo_color || '').trim() || null,
    color_pages: draft.color_pages != null ? Number(draft.color_pages) : null,
    bw_pages: draft.bw_pages != null ? Number(draft.bw_pages) : null,
    descripcion: String(draft.descripcion || '').trim() || null,
    jobs: Array.isArray(draft.jobs) ? draft.jobs : null
  }

  let amount = 0
  if (Array.isArray(payload.jobs) && payload.jobs.length > 0) {
    for (const rawJob of payload.jobs as Array<Record<string, unknown>>) {
      const jobTipo = String(rawJob.tipo_impresion || payload.tipo_impresion || '').trim()
      const jobFormatoRaw = String(rawJob.formato || '').toUpperCase()
      const jobFormato: 'A4' | 'A3' | 'A3E' =
        jobFormatoRaw === 'A3E' || jobFormatoRaw.includes('EXTEND')
          ? 'A3E'
          : jobFormatoRaw === 'A3'
            ? 'A3'
            : 'A4'
      const jobPapel = normalizeTotemPrintPapel(rawJob.papel || payload.papel_impresion)
      const jobFaz = String(rawJob.faz || '').toLowerCase() === 'doble' ? 'doble' : 'simple'
      const hojasArr = Array.isArray(rawJob.hojas) ? rawJob.hojas : []
      const copias = Math.max(1, Math.min(99, Math.floor(Number(rawJob.copias) || 1)))
      const jobHojas = Math.max(1, (hojasArr.length || Number(rawJob.page_count) || 1) * copias)
      const jobQuote = await cotizarTotemImpresionLista1(supabase, {
        formato: jobFormato,
        tipo_impresion: jobTipo,
        cantidad_hojas: jobHojas,
        color_pages: rawJob.color_pages != null ? Number(rawJob.color_pages) : undefined,
        bw_pages: rawJob.bw_pages != null ? Number(rawJob.bw_pages) : undefined,
        papel: jobPapel,
        faz: jobFaz
      })
      if (!jobQuote.ok) {
        res.status(400).json({
          ok: false,
          error: jobQuote.error || 'No se pudo calcular el precio de Lista 1 para un archivo.'
        })
        return
      }
      amount += jobQuote.total
    }
  } else {
    const quote = await cotizarTotemImpresionLista1(supabase, {
      formato,
      tipo_impresion: payload.tipo_impresion,
      cantidad_hojas: payload.cantidad_hojas,
      color_pages: payload.color_pages != null ? payload.color_pages : undefined,
      bw_pages: payload.bw_pages != null ? payload.bw_pages : undefined,
      papel,
      faz
    })
    if (!quote.ok || quote.total < 1) {
      res.status(400).json({
        ok: false,
        error: quote.error || 'No se pudo calcular el precio de Lista 1 para esta impresión.'
      })
      return
    }
    amount = quote.total
  }

  if (amount < 1) {
    res.status(400).json({
      ok: false,
      error: 'No se pudo calcular el precio de Lista 1 para esta impresión.'
    })
    return
  }

  const payloadWithAmount = { ...payload, valor_total: amount }

  const { data: chkRaw, error: chkErr } = await supabase.rpc('crear_totem_impresion_checkout', {
    p_payload: payloadWithAmount
  })
  if (chkErr) {
    res.status(500).json({ ok: false, error: chkErr.message })
    return
  }
  const chk = (chkRaw ?? {}) as { ok?: boolean; error?: string; checkout_id?: string; amount?: number }
  if (!chk.ok || !chk.checkout_id) {
    res.status(400).json({ ok: false, error: chk.error || 'No se pudo crear checkout' })
    return
  }

  const checkoutId = String(chk.checkout_id)
  const site = publicOrigin(req)
  const webhookBase = getMercadoPagoWebhookBaseUrl()
  const externalRef = buildTotemCheckoutExternalRef(checkoutId)
  const title = `Impresión tótem`
  const itemTitle = payload.archivo_nombre
    ? `${title} — ${payload.archivo_nombre}`.slice(0, 120)
    : title

  try {
    const pref = await createCheckoutPreference({
      items: [
        {
          title: itemTitle,
          quantity: 1,
          unit_price: Math.round(amount * 100) / 100,
          currency_id: 'ARS'
        }
      ],
      external_reference: externalRef,
      notification_url: `${webhookBase}/api/mp/webhook`,
      back_urls: {
        success: `${site}/totem/autogestion/imprimir?pago=ok&checkout=${checkoutId}`,
        failure: `${site}/totem/autogestion/imprimir?pago=error&checkout=${checkoutId}`,
        pending: `${site}/totem/autogestion/imprimir?pago=pending&checkout=${checkoutId}`
      },
      statement_descriptor: 'RUBIA MOTORS'
    })

    const initPoint = mpInitPoint(pref)
    const { data: regRaw, error: regErr } = await supabase.rpc('registrar_mp_checkout_totem', {
      p_checkout_id: checkoutId,
      p_preference_id: pref.id,
      p_init_point: initPoint
    })
    const reg = (regRaw ?? {}) as { ok?: boolean; error?: string }
    if (regErr || reg.ok === false) {
      res.status(500).json({ ok: false, error: regErr?.message || reg.error || 'No se pudo guardar preferencia' })
      return
    }

    res.status(200).json({
      ok: true,
      checkout_id: checkoutId,
      preference_id: pref.id,
      init_point: initPoint,
      amount: chk.amount ?? amount
    })
  } catch (e) {
    res.status(500).json({ ok: false, error: e instanceof Error ? e.message : 'Error al crear checkout MP' })
  }
}
