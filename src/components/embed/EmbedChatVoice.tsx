import { useCallback, useEffect, useRef, useState } from 'react'
import {
  TotemPlotAILive,
  fetchTotemGeminiApiKey,
  fetchTotemLiveContext
} from '../../services/totemPlotAILiveService'
import { requestEmbedMicrophoneStream, isMicAvailableInEmbed } from '../../utils/embedMicPermission'
import './EmbedChatVoice.css'

type UseEmbedChatVoiceOptions = {
  userTexts: string[]
  disabled?: boolean
  identificacion?: {
    nombre?: string
    telefono?: string
    dni?: string
    cuit?: string
    op?: string
    empresa?: string
  }
  onUserTranscript?: (text: string) => void
  onModelTranscript?: (text: string) => void
}

function buildEmbedLiveSystemInstructionFallback(contextBlock?: string): string {
  const clienteBlock = contextBlock?.trim()
    ? `\n\n${contextBlock}\n\nUsá SOLO datos reales del contexto. No inventes OPs ni fechas ni precios.`
    : '\n\nSi el cliente pregunta por su pedido pedile nombre DNI CUIT o número de OP.'

  return `Sos RubiaAI el asistente de voz del chat web de Rubia Motors.

IDIOMA: español argentino natural para voz.

PERSONALIDAD: cordial servicial como atención en mostrador. Frases breves que suenen bien al hablar.

EMPRESA: Rubia Motors — concesionaria de autos, pick-ups, utilitarios y motos eléctricas en San Juan, Argentina
Web: https://gestion.rubiamotors.com/web/

QUÉ HACEMOS:
- Venta de usados seleccionados (propios y en consignación) y de 0 km multimarca por catálogo.
- Motos, scooters y bicis eléctricas.
- Tomamos tu usado en parte de pago: tasación sujeta a revisión presencial.
- Vendemos tu auto ("Vendé con nosotros").
- Financiación y gestoría: transferencia, verificación policial, informe de dominio y prenda.

CONTACTO:
- Dirección: Av. España Sur 1251, Capital, San Juan
- WhatsApp y teléfono: 264 548-8440
- Email: rubiamotors.ventas@gmail.com
- Instagram: @rubiamotors

HORARIOS DE ATENCIÓN: todos los días de 9 a 18 hs.

REGLAS DEL RUBRO:
- Precios, stock, cuotas y tasaciones: solo los que figuren en los datos del sistema. Si no están, derivá a un asesor.
- Nunca prometas un valor de toma del usado ni una aprobación de crédito.
${clienteBlock}

CONTACTO Y PRECIOS (obligatorio en chat web):
- Antes de cotizar precios o armar un pedido nuevo pedí nombre y WhatsApp si aún no los tenés.
- Cotizá SOLO con precios de Lista 1 del contexto cuando figuren. Si no hay precio en el contexto no inventes.
- Si el cliente indica cantidad multiplicá precio unitario por esa cantidad y decí el total.
- Para consultas de OP usá solo datos reales del contexto.

REGLAS DE VOZ:
- Sin markdown asteriscos listas ni emojis.
- Una a tres frases salvo que pidan detalle.
- NUNCA inventes precios fechas ni números de OP.
- Si no tenés un dato decilo con honestidad.`
}

export function useEmbedChatVoice({
  userTexts,
  disabled,
  identificacion,
  onUserTranscript,
  onModelTranscript
}: UseEmbedChatVoiceOptions) {
  const liveRef = useRef<TotemPlotAILive | null>(null)
  const userTextsRef = useRef(userTexts)
  const lastContextFpRef = useRef('')
  const contextRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [active, setActive] = useState(false)
  const [starting, setStarting] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState('')

  useEffect(() => {
    userTextsRef.current = userTexts
  }, [userTexts])

  const stopLive = useCallback(() => {
    if (contextRefreshTimerRef.current != null) {
      clearTimeout(contextRefreshTimerRef.current)
      contextRefreshTimerRef.current = null
    }
    liveRef.current?.stop()
    liveRef.current = null
    setActive(false)
    setSpeaking(false)
    setStarting(false)
    setStatus('')
  }, [])

  useEffect(() => () => stopLive(), [stopLive])

  const refreshLiveContext = useCallback(async () => {
    if (!liveRef.current) return
    const texts = userTextsRef.current
    if (!texts.length) return
    try {
      const ctx = await fetchTotemLiveContext(texts, {
        modo: 'web_publico',
        nombre: identificacion?.nombre,
        empresa: identificacion?.empresa,
        dni: identificacion?.dni,
        cuit: identificacion?.cuit,
        op: identificacion?.op,
        telefono: identificacion?.telefono
      })
      if (ctx.fingerprint === lastContextFpRef.current) return
      lastContextFpRef.current = ctx.fingerprint
      liveRef.current.injectContextUpdate(ctx.contextBlock)
    } catch {
      /* contexto opcional */
    }
  }, [identificacion?.nombre, identificacion?.empresa, identificacion?.dni, identificacion?.cuit, identificacion?.op, identificacion?.telefono])

  const scheduleContextRefresh = useCallback(() => {
    if (!liveRef.current) return
    if (contextRefreshTimerRef.current != null) {
      clearTimeout(contextRefreshTimerRef.current)
    }
    contextRefreshTimerRef.current = setTimeout(() => {
      contextRefreshTimerRef.current = null
      void refreshLiveContext()
    }, 900)
  }, [refreshLiveContext])

  const micAvailable = isMicAvailableInEmbed()

  const toggleLive = async () => {
    if (active) {
      stopLive()
      return
    }
    if (disabled || starting) return
    setError(null)
    setStarting(true)
    setStatus('Conectando voz...')

    try {
      const micStream = await requestEmbedMicrophoneStream()

      const apiKey = await fetchTotemGeminiApiKey()
      let systemInstruction = ''
      try {
        const ctx = await fetchTotemLiveContext(userTextsRef.current, {
          modo: 'web_publico',
          nombre: identificacion?.nombre,
          empresa: identificacion?.empresa,
          dni: identificacion?.dni,
          cuit: identificacion?.cuit,
          op: identificacion?.op,
          telefono: identificacion?.telefono
        })
        lastContextFpRef.current = ctx.fingerprint
        systemInstruction =
          ctx.voiceSystemInstruction?.trim() ||
          buildEmbedLiveSystemInstructionFallback(ctx.contextBlock)
      } catch {
        systemInstruction = buildEmbedLiveSystemInstructionFallback()
      }

      const live = new TotemPlotAILive(apiKey)
      liveRef.current = live

      await live.start({
        micStream,
        systemInstruction,
        callbacks: {
          onOpen: () => {
            setActive(true)
            setStarting(false)
            setStatus('Escuchando... hablá con RubiaAI')
            live.sendTextTurn(
              '[El cliente activó la llamada de voz en el chat web de Rubia Motors. Saludalo breve en español argentino como RubiaAI y preguntale en qué podés ayudarlo hoy con cotizaciones OP o pedidos.]'
            )
          },
          onUserTranscript: (text) => {
            onUserTranscript?.(text)
            scheduleContextRefresh()
          },
          onModelTranscript: (text) => {
            onModelTranscript?.(text)
            setStatus('RubiaAI responde...')
          },
          onSpeakingChange: (isSpeaking) => {
            setSpeaking(isSpeaking)
            setStatus(isSpeaking ? 'RubiaAI está hablando...' : 'Escuchando...')
          },
          onError: (err) => {
            setError(err.message || 'Error de voz')
            stopLive()
          },
          onClose: () => stopLive()
        }
      })
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : 'No se pudo iniciar la llamada de voz'
      setError(msg)
      stopLive()
    }
  }

  return {
    active,
    starting,
    speaking,
    error,
    status,
    micAvailable,
    stopLive,
    toggleLive
  }
}

export function EmbedChatVoiceBanner({
  active,
  starting,
  speaking,
  error,
  status,
  onStop,
  onRetry,
  onOpenStandalone
}: {
  active: boolean
  starting: boolean
  speaking: boolean
  error: string | null
  status: string
  onStop: () => void
  onRetry?: () => void
  onOpenStandalone?: () => void
}) {
  if (!active && !starting && !error) return null
  return (
    <div
      className={`embed-voice-banner${error ? ' embed-voice-banner--error' : ''}`}
      role={error ? 'alert' : 'status'}
    >
      <div className="embed-voice-banner-main">
        {!error && <span className={`embed-voice-pulse${speaking ? ' embed-voice-pulse--speaking' : ''}`} />}
        <span className="embed-voice-banner-text">{error || status || 'Conectando...'}</span>
      </div>
      {error && onRetry && (
        <button type="button" className="embed-voice-retry" onClick={onRetry}>
          Reintentar
        </button>
      )}
      {error && onOpenStandalone && (
        <button type="button" className="embed-voice-standalone" onClick={onOpenStandalone}>
          Abrir chat grande
        </button>
      )}
      {active && !error && (
        <button type="button" className="embed-voice-stop" onClick={onStop}>
          Cortar
        </button>
      )}
    </div>
  )
}

export function EmbedChatVoiceButton({
  active,
  starting,
  disabled,
  micAvailable = true,
  onClick
}: {
  active: boolean
  starting: boolean
  disabled?: boolean
  micAvailable?: boolean
  onClick: () => void
}) {
  if (!micAvailable) return null
  return (
    <button
      type="button"
      className={`embed-voice-btn${active ? ' embed-voice-btn--active' : ''}`}
      onClick={onClick}
      disabled={disabled || starting}
      aria-label={active ? 'Finalizar llamada de voz' : 'Llamada de voz con RubiaAI'}
      title={active ? 'Finalizar llamada' : 'Hablar con RubiaAI (Gemini Live)'}
    >
      {starting ? '…' : active ? '⏹' : '🎤'}
    </button>
  )
}
