import { useState, useRef, useEffect, useCallback, type MouseEvent } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import './TotemChatPage.css'
import { consumeTotemSeedMessage } from '../utils/totemSeedMessage'
import { plotLabApiUrl } from '../utils/plotLabApiOrigin'
import TotemPlotAIRobotStage from '../components/totem/TotemPlotAIRobotStage'
import {
  MicIcon,
  TotemFloatingTags,
  TotemHeadline,
  TotemTicker,
  TotemTopBar,
  TotemTypingDots,
  TotemVoiceBars
} from '../components/totem/TotemChatHud'
import { SPRING, SPRING_SOFT, loop } from '../components/totem/totemMotion'
import {
  beginTotemMediaOnGesture,
  isTotemFeatureAllowedByPolicy,
  isTotemSecureContext,
  mapTotemLiveErrorMessage,
  queryTotemMicPermission
} from '../utils/totemMicPermission'
import {
  TotemPlotAILive,
  fetchTotemGeminiApiKey,
  fetchTotemLiveContext,
  fetchTotemPrecios
} from '../services/totemPlotAILiveService'

const IMAGE_API_PATH = '/api/plotai/generate-image'
const MOTION_THRESHOLD = 0.08
const IMAGE_TRIGGER = /\b(dibuja|dibujame|genera\s+(?:una\s+)?(?:imagen|foto)|(?:una\s+)?foto\s+de|imagina|imagina(?:me)?|mu[eé]strame\s+(?:una\s+)?(?:imagen|foto)|quiero\s+ver\s+(?:una\s+)?(?:imagen|foto)|crea\s+(?:una\s+)?(?:imagen|ilustraci[oó]n))/i
// el modelo promete una imagen ("ya te la preparo en pantalla") aunque no haya llamado a la herramienta
const IMAGE_PROMISE = /\b(prepar|gener|mostr|dibuj|cre)\w*\b[^.!?]{0,70}\b(imagen|foto|dibujo|ilustraci[oó]n|logo|afiche)\b|\b(imagen|foto|dibujo|ilustraci[oó]n|logo|afiche)\b[^.!?]{0,70}\b(pantalla|prepar\w*|gener\w*)\b/i
const MOTION_CHECKS = 2
const CHECK_INTERVAL_MS = 800
const IDLE_RESET_MS = 240_000

type TotemState = 'idle' | 'greeting' | 'listening' | 'thinking' | 'speaking'

/** Frases que el cliente puede tocar: arrancan el micrófono y RubiaAI ya sabe de qué hablar. */
const SUGGESTIONS = [
  { icon: '💰', label: 'Precios de impresión', seed: 'Quiero saber los precios de impresión.' },
  { icon: '🎨', label: 'Necesito un diseño', seed: 'Necesito un diseño gráfico.' },
  { icon: '📦', label: 'Estado de mi pedido', seed: 'Quiero consultar el estado de mi pedido.' },
  { icon: '🖨️', label: 'Imprimir un archivo', seed: 'Quiero imprimir un archivo.' }
] as const

const STATE_LABEL: Record<Exclude<TotemState, 'idle'>, string> = {
  greeting: 'CONECTANDO...',
  listening: 'TE ESCUCHO',
  thinking: 'UN MOMENTO...',
  speaking: 'HABLANDO CON VOS'
}

const DEMO_STATES: TotemState[] = ['idle', 'greeting', 'listening', 'thinking', 'speaking']
const DEMO_TRANSCRIPT = [
  { id: -2, who: 'cliente' as const, text: 'Hola, ¿cuánto sale imprimir un banner de dos por uno?' },
  { id: -1, who: 'plotai' as const, text: '¡Hola! Claro, te ayudo con eso. ¿En qué material lo querés y lo necesitás con ojales?' }
]

/** Solo en desarrollo: ?robotdemo=listening|thinking|speaking fuerza la pantalla en ese estado. */
function demoState(): TotemState | null {
  if (!import.meta.env.DEV) return null
  const v = new URLSearchParams(window.location.search).get('robotdemo')
  return v && (DEMO_STATES as string[]).includes(v) ? (v as TotemState) : null
}

export default function TotemChatPage() {
  // "user": si la pantalla tiene movimiento reducido, motion deja todo quieto.
  return (
    <MotionConfig reducedMotion="user">
      <TotemChatScreen />
    </MotionConfig>
  )
}

function TotemChatScreen() {
  const [state, setState] = useState<TotemState>('idle')
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cameraWarning, setCameraWarning] = useState<string | null>(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [liveActive, setLiveActive] = useState(false)
  const [contextHint, setContextHint] = useState<string | null>(null)
  const [proximityHint, setProximityHint] = useState(false)
  const [micBlocked, setMicBlocked] = useState(false)
  const [imageGenerating, setImageGenerating] = useState(false)
  const [transcript, setTranscript] = useState<Array<{ id: number; who: 'cliente' | 'plotai'; text: string }>>([])
  const transcriptSeqRef = useRef(0)
  const transcriptLastRef = useRef<{ who: string; at: number }>({ who: '', at: 0 })
  const transcriptListRef = useRef<HTMLDivElement>(null)
  const pushTranscript = useCallback((who: 'cliente' | 'plotai', raw: string) => {
    const text = raw.trim()
    if (!text) return
    const now = Date.now()
    const merge = transcriptLastRef.current.who === who && now - transcriptLastRef.current.at < 6000
    transcriptLastRef.current = { who, at: now }
    setTranscript((prev) => {
      const last = prev[prev.length - 1]
      if (merge && last && last.who === who) {
        const glue = /^[.,;:!?)»”]/.test(text) ? '' : ' '
        return [...prev.slice(0, -1), { ...last, text: `${last.text}${glue}${text}`.replace(/\s+/g, ' ') }]
      }
      return [...prev, { id: ++transcriptSeqRef.current, who, text }].slice(-24)
    })
  }, [])
  const [holo, setHolo] = useState({ capable: false, active: false })
  const handleHoloChange = useCallback((info: { capable: boolean; active: boolean }) => {
    setHolo((prev) => (prev.capable === info.capable && prev.active === info.active ? prev : info))
  }, [])

  const pageRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const liveRef = useRef<TotemPlotAILive | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)
  const liveStartingRef = useRef(false)
  const stateRef = useRef<TotemState>('idle')
  const idleResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingSeedRef = useRef<string | null>(null)
  const imageBusyRef = useRef(false)
  const lastImageAtRef = useRef(0)
  const lastUserAtRef = useRef(0)
  const lastImageDoneAtRef = useRef(0)
  const modelTextRef = useRef({ text: '', at: 0 })
  const imageFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const intentionalStopRef = useRef(false)
  const userTextsRef = useRef<string[]>([])
  const lastContextFpRef = useRef('')
  const contextRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  stateRef.current = state

  useEffect(() => {
    const msg = consumeTotemSeedMessage()
    if (msg) pendingSeedRef.current = msg
    if (!isTotemSecureContext()) {
      setError('El tótem debe abrirse con HTTPS para usar el micrófono.')
    } else if (!isTotemFeatureAllowedByPolicy('microphone')) {
      setError(
        'Micrófono bloqueado por configuración del servidor en /totem. Esperá el deploy o recargá con Ctrl+Shift+R.'
      )
      setMicBlocked(true)
    } else {
      void queryTotemMicPermission().then((p) => {
        if (p === 'denied') setMicBlocked(true)
      })
    }
  }, [])

  const clearIdleReset = useCallback(() => {
    if (idleResetTimerRef.current != null) {
      clearTimeout(idleResetTimerRef.current)
      idleResetTimerRef.current = null
    }
  }, [])

  const stopLiveSession = useCallback(() => {
    clearIdleReset()
    intentionalStopRef.current = true
    liveRef.current?.stop()
    liveRef.current = null
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop())
      micStreamRef.current = null
    }
    setLiveActive(false)
  }, [clearIdleReset])

  const stopTotemVideo = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setCameraReady(false)
  }, [])

  const resetToIdle = useCallback(() => {
    if (contextRefreshTimerRef.current != null) {
      clearTimeout(contextRefreshTimerRef.current)
      contextRefreshTimerRef.current = null
    }
    userTextsRef.current = []
    lastContextFpRef.current = ''
    if (imageFallbackTimerRef.current) {
      clearTimeout(imageFallbackTimerRef.current)
      imageFallbackTimerRef.current = null
    }
    setContextHint(null)
    setProximityHint(false)
    setTranscript([])
    transcriptLastRef.current = { who: '', at: 0 }
    stopLiveSession()
    stopTotemVideo()
    setGeneratedImageUrl(null)
    setImageGenerating(false)
    setState('idle')
  }, [stopLiveSession, stopTotemVideo])

  const armIdleReset = useCallback(() => {
    clearIdleReset()
    idleResetTimerRef.current = setTimeout(() => {
      idleResetTimerRef.current = null
      resetToIdle()
    }, IDLE_RESET_MS)
  }, [clearIdleReset, resetToIdle])

  const handleImageRequest = useCallback(async (prompt: string) => {
    // la herramienta del modelo y la detección por frase pueden coincidir: una sola generación por pedido
    if (imageBusyRef.current || Date.now() - lastImageAtRef.current < 15_000) return
    lastImageAtRef.current = Date.now()
    imageBusyRef.current = true
    setImageGenerating(true)
    setState('thinking')
    setGeneratedImageUrl(null)
    try {
      const imgRes = await fetch(plotLabApiUrl(IMAGE_API_PATH), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, aspectRatio: '1:1', style: 'totem_creative' })
      })
      const imgData = await imgRes.json().catch(() => ({}))
      if (imgData?.dataUrl) {
        lastImageDoneAtRef.current = Date.now()
        setGeneratedImageUrl(imgData.dataUrl)
        liveRef.current?.sendTextTurn(
          '[Sistema: ya generaste y mostraste la imagen en pantalla. Confirmale al cliente en una frase breve que ya puede verla.]'
        )
      } else {
        console.warn('[Totem] generate-image falló:', imgRes.status, imgData?.error)
        lastImageAtRef.current = 0
        setContextHint('No se pudo generar la imagen')
        liveRef.current?.sendTextTurn(
          '[Sistema: no se pudo generar la imagen. Pedile disculpas breves y sugerí reformular el pedido.]'
        )
      }
    } catch (e) {
      console.warn('[Totem] error al generar imagen:', e)
      lastImageAtRef.current = 0
      setContextHint('No se pudo generar la imagen')
      liveRef.current?.sendTextTurn(
        '[Sistema: hubo un error al generar la imagen. Pedile disculpas y sugerí intentar de nuevo.]'
      )
    } finally {
      imageBusyRef.current = false
      setImageGenerating(false)
      if (stateRef.current === 'thinking') setState('listening')
    }
  }, [])

  const refreshLiveContext = useCallback(async () => {
    const texts = userTextsRef.current
    if (texts.length === 0) return
    try {
      const ctx = await fetchTotemLiveContext(texts)
      if (ctx.fingerprint === lastContextFpRef.current) return
      lastContextFpRef.current = ctx.fingerprint
      liveRef.current?.injectContextUpdate(ctx.contextBlock)
      if (ctx.numeroOp) {
        setContextHint(`OP ${ctx.numeroOp} encontrada en el sistema`)
      } else if (texts.some((t) => /\b(op|orden|dni|cuit|llamo|nombre)\b/i.test(t))) {
        setContextHint('Datos del cliente actualizados')
      }
    } catch (e) {
      console.warn('[Totem] refreshLiveContext:', e)
    }
  }, [])

  const attachTotemVideoStream = useCallback(async (videoStream: MediaStream | null) => {
    if (!videoStream) {
      setCameraReady(false)
      setCameraWarning('Cámara no disponible — igual podés hablar con PlotAI.')
      return
    }
    streamRef.current = videoStream
    if (videoRef.current) {
      videoRef.current.srcObject = videoStream
      try {
        await videoRef.current.play()
        setCameraReady(true)
        setCameraWarning(null)
      } catch {
        setCameraReady(false)
        setCameraWarning('Cámara no disponible — igual podés hablar con PlotAI.')
      }
    }
  }, [])

  const scheduleContextRefresh = useCallback(() => {
    if (contextRefreshTimerRef.current != null) {
      clearTimeout(contextRefreshTimerRef.current)
    }
    contextRefreshTimerRef.current = setTimeout(() => {
      contextRefreshTimerRef.current = null
      void refreshLiveContext()
    }, 900)
  }, [refreshLiveContext])

  const startLiveSession = useCallback(async (micGesture: Promise<MediaStream>) => {
    if (liveStartingRef.current || liveRef.current) return
    liveStartingRef.current = true
    setState('greeting')
    setError(null)
    setProximityHint(false)

    try {
      const micStream = await micGesture
      micStreamRef.current = micStream
      setMicBlocked(false)

      const [apiKey, initialContext] = await Promise.all([
        fetchTotemGeminiApiKey(),
        fetchTotemLiveContext(userTextsRef.current).catch(() => ({
          contextBlock:
            'CLIENTE CON QUIEN ESTÁS HABLANDO: el visitante aún no dio nombre DNI CUIT ni OP. Pedilos solo si pregunta por su trabajo.',
          fingerprint: 'empty',
          plotCenterKnowledge: undefined,
          numeroOp: null
        }))
      ])
      lastContextFpRef.current = initialContext.fingerprint

      const live = new TotemPlotAILive(apiKey)
      liveRef.current = live
      setLiveActive(true)

      await live.start({
        initialContext,
        micStream,
        callbacks: {
        onOpen: () => {
          setError(null)
          setState('listening')
          live.sendGreetingNudge()
          armIdleReset()

          const seed = pendingSeedRef.current
          if (seed) {
            pendingSeedRef.current = null
            userTextsRef.current = [seed]
            window.setTimeout(() => {
              live.sendTextTurn(seed)
              void refreshLiveContext()
            }, 1200)
          }
        },
        onUserTranscript: (text) => {
          clearIdleReset()
          armIdleReset()
          const t = text.trim()
          if (!t) return
          pushTranscript('cliente', t)
          // la transcripción llega en pedacitos: los que llegan juntos se unen en una sola frase
          const now = Date.now()
          const prev = userTextsRef.current
          if (prev.length && now - lastUserAtRef.current < 2000) {
            const merged = `${prev[prev.length - 1]} ${t}`.trim()
            userTextsRef.current = [...prev.slice(0, -1), merged].slice(-24)
          } else if (!prev.includes(t)) {
            userTextsRef.current = [...prev, t].slice(-24)
          }
          lastUserAtRef.current = now
          scheduleContextRefresh()
          if (IMAGE_TRIGGER.test(t)) {
            // respaldo: si el modelo no llama a mostrar_imagen en unos segundos, se genera con lo que dijo la persona
            if (imageFallbackTimerRef.current) clearTimeout(imageFallbackTimerRef.current)
            imageFallbackTimerRef.current = setTimeout(() => {
              imageFallbackTimerRef.current = null
              void handleImageRequest(userTextsRef.current[userTextsRef.current.length - 1] || t)
            }, 4500)
          } else if (!imageBusyRef.current) {
            setState('thinking')
          }
        },
        onToolCall: async (name, args) => {
          clearIdleReset()
          armIdleReset()
          if (name === 'mostrar_imagen') {
            const descripcion = String(args.descripcion ?? '').trim()
            if (!descripcion) return { estado: 'error', mensaje: 'Falta la descripción de la imagen.' }
            void handleImageRequest(descripcion)
            return { estado: 'generando', mensaje: 'La imagen se está generando y va a aparecer en la pantalla en unos segundos.' }
          }
          if (name === 'consultar_precios') {
            const producto = String(args.producto ?? '').trim()
            if (!producto) return { estado: 'error', mensaje: 'Falta el producto a cotizar.' }
            const cantidad = Number(args.cantidad)
            const resultado = await fetchTotemPrecios(producto, Number.isFinite(cantidad) ? cantidad : undefined)
            return { estado: 'ok', resultado }
          }
          if (name === 'consultar_orden') {
            const ctx = await fetchTotemLiveContext(userTextsRef.current, {
              op: String(args.numero_op ?? '').trim() || undefined,
              dni: String(args.dni ?? '').trim() || undefined,
              cuit: String(args.cuit ?? '').trim() || undefined,
              nombre: String(args.nombre ?? '').trim() || undefined
            })
            if (ctx.numeroOp) setContextHint(`OP ${ctx.numeroOp} encontrada en el sistema`)
            return { estado: 'ok', resultado: ctx.contextBlock.slice(0, 6000) }
          }
          return { estado: 'error', mensaje: 'Herramienta desconocida.' }
        },
        onReconnecting: (reconnecting) => {
          setContextHint(reconnecting ? 'Reconectando…' : null)
        },
        onModelTranscript: (text) => {
          pushTranscript('plotai', text)
          // además se vigila si promete una imagen que nunca pidió generar
          const now = Date.now()
          const acc = modelTextRef.current
          acc.text = now - acc.at > 4000 ? text : `${acc.text} ${text}`
          acc.at = now
          const recientes = now - lastImageAtRef.current < 15_000 || now - lastImageDoneAtRef.current < 60_000
          if (!recientes && !imageBusyRef.current && IMAGE_PROMISE.test(acc.text)) {
            if (imageFallbackTimerRef.current) clearTimeout(imageFallbackTimerRef.current)
            imageFallbackTimerRef.current = setTimeout(() => {
              imageFallbackTimerRef.current = null
              const pedido = userTextsRef.current.slice(-2).join('. ') || acc.text
              void handleImageRequest(pedido)
            }, 3500)
          }
        },
        onSpeakingChange: (speaking) => {
          if (speaking) armIdleReset()
          if (imageBusyRef.current) return
          setState(speaking ? 'speaking' : 'listening')
        },
        onError: (err) => {
          console.error('[Totem Gemini Live]', err)
          if (stateRef.current === 'idle' || stateRef.current === 'greeting') {
            setError(mapTotemLiveErrorMessage(err.message || 'Error en RubiaAI'))
          }
        },
        onClose: () => {
          if (intentionalStopRef.current) {
            intentionalStopRef.current = false
            return
          }
          if (stateRef.current !== 'idle') {
            resetToIdle()
          }
        }
        }
      })
    } catch (e) {
      const msg = e instanceof Error ? mapTotemLiveErrorMessage(e.message) : 'No se pudo iniciar RubiaAI'
      setError(msg)
      if (msg.toLowerCase().includes('bloqueado') || msg.toLowerCase().includes('denegado')) {
        setMicBlocked(true)
      }
      stopLiveSession()
      setState('idle')
    } finally {
      liveStartingRef.current = false
    }
  }, [armIdleReset, clearIdleReset, handleImageRequest, pushTranscript, refreshLiveContext, resetToIdle, scheduleContextRefresh, stopLiveSession])

  useEffect(() => {
    return () => {
      stopLiveSession()
      stopTotemVideo()
    }
  }, [stopLiveSession, stopTotemVideo])

  // solo desarrollo: window.__totemImage('un gato astronauta') prueba el flujo real de imágenes sin usar la voz
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as {
      __totemImage?: (p: string) => Promise<void>
      __totemSay?: (who: 'cliente' | 'plotai', text: string) => void
    }
    w.__totemImage = handleImageRequest
    w.__totemSay = pushTranscript
    return () => {
      delete w.__totemImage
      delete w.__totemSay
    }
  }, [handleImageRequest, pushTranscript])

  useEffect(() => {
    const el = transcriptListRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [transcript])

  // paralaje del fondo: las capas se mueven distinto según dónde toca o mira la persona
  useEffect(() => {
    const el = pageRef.current
    if (!el) return
    let raf = 0
    let nx = 0
    let ny = 0
    const apply = () => {
      raf = 0
      el.style.setProperty('--px', nx.toFixed(3))
      el.style.setProperty('--py', ny.toFixed(3))
    }
    const onMove = (e: PointerEvent) => {
      nx = (e.clientX / window.innerWidth) * 2 - 1
      ny = (e.clientY / window.innerHeight) * 2 - 1
      if (!raf) raf = requestAnimationFrame(apply)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  useEffect(() => {
    if (state !== 'idle' || !cameraReady || !videoRef.current || !canvasRef.current) return
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = 64
    const h = 48
    canvas.width = w
    canvas.height = h

    let lastFrame: number[] | null = null
    let sameCount = 0
    let timeoutId: ReturnType<typeof setTimeout>

    const onPersonDetected = () => {
      if (stateRef.current !== 'idle' || liveStartingRef.current || liveRef.current) return
      setProximityHint(true)
    }

    const check = () => {
      if (stateRef.current !== 'idle') return
      if (video.readyState < 2) {
        timeoutId = setTimeout(check, CHECK_INTERVAL_MS)
        return
      }
      ctx.drawImage(video, 0, 0, w, h)
      const img = ctx.getImageData(0, 0, w, h)
      const gray: number[] = []
      for (let i = 0; i < img.data.length; i += 4) {
        gray.push((img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3)
      }
      if (lastFrame && lastFrame.length === gray.length) {
        let diff = 0
        for (let i = 0; i < gray.length; i++) diff += Math.abs(gray[i] - lastFrame[i])
        const change = diff / (gray.length * 255)
        if (change > MOTION_THRESHOLD) {
          sameCount++
          if (sameCount >= MOTION_CHECKS) {
            sameCount = 0
            onPersonDetected()
            return
          }
        } else sameCount = 0
      }
      lastFrame = gray
      timeoutId = setTimeout(check, CHECK_INTERVAL_MS)
    }

    timeoutId = setTimeout(check, 1500)
    return () => clearTimeout(timeoutId)
  }, [state, cameraReady])

  const handleTapStart = () => {
    if (state !== 'idle' || liveStartingRef.current || liveRef.current) return
    if (!isTotemSecureContext()) {
      setError('El tótem debe abrirse con HTTPS para usar el micrófono.')
      return
    }
    setError(null)
    const micPromise = beginTotemMediaOnGesture().then(async ({ micStream, videoStream }) => {
      await attachTotemVideoStream(videoStream)
      return micStream
    })
    void startLiveSession(micPromise)
  }

  const handleTapStartButton = (e: MouseEvent) => {
    e.stopPropagation()
    handleTapStart()
  }

  const handleEndSession = (e: MouseEvent) => {
    e.stopPropagation()
    resetToIdle()
  }

  const handleSuggestion = (e: MouseEvent, seed: string) => {
    e.stopPropagation()
    pendingSeedRef.current = seed
    handleTapStart()
  }

  // Solo para mirar la pantalla en cada estado sin hablar de verdad (?robotdemo=listening, etc.)
  const demo = demoState()
  const shown: TotemState = demo ?? state
  const shownTranscript = demo && demo !== 'idle' && transcript.length === 0 ? DEMO_TRANSCRIPT : transcript

  return (
    <div
      ref={pageRef}
      className="totem-page"
      data-state={shown}
      data-live={liveActive ? 'on' : 'off'}
      data-proximity={proximityHint ? 'near' : 'far'}
      data-holo={holo.capable ? 'on' : 'off'}
      data-holo-image={holo.active ? 'on' : 'off'}
    >
      <div className="totem-bg" aria-hidden>
        <div className="totem-bg-layer totem-bg-layer--far">
          <div className="totem-bg-plate" />
        </div>
        <div className="totem-bg-layer totem-bg-layer--near">
          <div className="totem-bg-near" />
        </div>
        <div className="totem-bg-aurora totem-bg-aurora--a" />
        <div className="totem-bg-aurora totem-bg-aurora--b" />
        <div className="totem-bg-aurora totem-bg-aurora--c" />
        <div className="totem-bg-orbs">
          <span className="totem-bg-orb totem-bg-orb--1" />
          <span className="totem-bg-orb totem-bg-orb--2" />
          <span className="totem-bg-orb totem-bg-orb--3" />
          <span className="totem-bg-orb totem-bg-orb--4" />
        </div>
        <div className="totem-bg-grid" />
        <div className="totem-bg-noise" />
      </div>

      <div className="totem-video-wrap">
        <video ref={videoRef} className="totem-video" muted playsInline />
        <canvas ref={canvasRef} className="totem-canvas" aria-hidden />
      </div>

      <div className="totem-bg-glow" aria-hidden />
      <div className="totem-scanline" aria-hidden />

      <TotemTopBar />

      <div className="totem-ui">
        <div className="totem-hero">
          <div className="totem-hero-ring totem-hero-ring--outer" aria-hidden />
          <div className="totem-hero-ring totem-hero-ring--inner" aria-hidden />
          <div className="totem-hero-stage totem-hero-stage--ready">
            <TotemPlotAIRobotStage
              state={state}
              imageUrl={generatedImageUrl}
              imageGenerating={imageGenerating}
              onHoloChange={handleHoloChange}
            />
          </div>
          {shown === 'idle' && !holo.active && <TotemFloatingTags />}
        </div>

        <div className="totem-panel">
          <motion.div
            className="totem-conversation-box"
            initial={{ opacity: 0, x: 70, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ ...SPRING_SOFT, opacity: { duration: 0.5 }, delay: 0.4 }}
          >
            <AnimatePresence mode="wait">
              {shown === 'idle' ? (
                <motion.div
                  key="idle"
                  className="totem-idle"
                  exit={{ opacity: 0, y: -12, transition: { duration: 0.18 } }}
                >
                  <motion.span
                    className={`totem-eyebrow${proximityHint ? ' totem-eyebrow--near' : ''}`}
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ ...SPRING_SOFT, opacity: { duration: 0.4 }, delay: 0.5 }}
                  >
                    {proximityHint ? 'Te detectamos — activá el micrófono' : 'Asistente virtual'}
                  </motion.span>

                  <TotemHeadline line1="¡Hola!" line2="¿En qué te ayudo?" />

                  <motion.p
                    className="totem-lead"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRING_SOFT, opacity: { duration: 0.4 }, delay: 1 }}
                  >
                    Preguntame lo que necesites: precios, el estado de tu pedido o cómo imprimir.
                  </motion.p>

                  <motion.div
                    className="totem-cta-row"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRING_SOFT, opacity: { duration: 0.4 }, delay: 1.1 }}
                  >
                    <button
                      type="button"
                      className={`totem-tap-cta${proximityHint ? ' totem-tap-cta--proximity' : ''}${micBlocked ? ' totem-tap-cta--blocked' : ''}`}
                      onClick={handleTapStartButton}
                    >
                      <span className="totem-tap-cta__mic" aria-hidden>
                        <motion.span
                          style={{ display: 'grid' }}
                          animate={{ rotate: [0, -14, 12, -6, 0], scale: [1, 1.12, 1.12, 1.04, 1] }}
                          transition={loop(2.4, 0.9, 4.5)}
                        >
                          <MicIcon />
                        </motion.span>
                      </span>
                      <span className="totem-tap-cta__label">
                        {micBlocked ? 'Reintentar micrófono' : 'Tocá para hablar'}
                      </span>
                      <motion.span
                        className="totem-tap-cta__shine"
                        aria-hidden
                        style={{ skewX: -18 }}
                        initial={{ x: '-160%' }}
                        animate={{ x: ['-160%', '420%'] }}
                        transition={loop(2, 1.2, 4.5)}
                      />
                    </button>
                    {/* un solo botón protagonista: la ayuda aparece solo cuando hace falta */}
                    {!cameraWarning && proximityHint && (
                      <p className="totem-idle-camera-hint">Estás cerca del tótem. Tocá el botón para hablar con PlotAI.</p>
                    )}
                    {cameraWarning && <p className="totem-camera-warn">{cameraWarning}</p>}
                  </motion.div>

                  <p className="totem-chips-title">O elegí un tema</p>
                  <div className="totem-chips">
                    {SUGGESTIONS.map((s, i) => (
                      <SuggestionChip
                        key={s.label}
                        icon={s.icon}
                        label={s.label}
                        index={i}
                        onPick={(e) => handleSuggestion(e, s.seed)}
                      />
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="active"
                  className="totem-active"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12, transition: { duration: 0.18 } }}
                  transition={{ ...SPRING_SOFT, opacity: { duration: 0.3 } }}
                >
                  <TotemVoiceBars state={shown} />
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={shown}
                      className="totem-state totem-state--label"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.2 }}
                    >
                      {STATE_LABEL[shown]}
                    </motion.p>
                  </AnimatePresence>
                  {shown === 'speaking' && (
                    <p className="totem-barge-hint">Podés interrumpir hablando cuando quieras.</p>
                  )}
                  {contextHint && <p className="totem-context-hint">{contextHint}</p>}
                  <button type="button" className="totem-end-cta" onClick={handleEndSession}>
                    Finalizar conversación
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {(shown !== 'idle' || shownTranscript.length > 0) && (
            <motion.div
              className="totem-transcript"
              role="log"
              aria-live="polite"
              aria-label="Conversación"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_SOFT, opacity: { duration: 0.35 } }}
            >
              <div className="totem-transcript__head">Conversación</div>
              <div className="totem-transcript__list" ref={transcriptListRef}>
                {shownTranscript.length === 0 ? (
                  <p className="totem-transcript__empty">Cuando hables, la charla va a aparecer acá.</p>
                ) : (
                  shownTranscript.map((line, i) => (
                    <motion.div
                      key={line.id}
                      className={`totem-msg totem-msg--${line.who}${i === shownTranscript.length - 1 ? ' totem-msg--last' : ''}`}
                      initial={{ opacity: 0, y: 14, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ ...SPRING, opacity: { duration: 0.25 } }}
                    >
                      <span className="totem-msg__who">{line.who === 'cliente' ? 'Vos' : 'RubiaAI'}</span>
                      <p className="totem-msg__text">{line.text}</p>
                    </motion.div>
                  ))
                )}
                {shown === 'thinking' && <TotemTypingDots />}
              </div>
            </motion.div>
          )}

          {generatedImageUrl && !holo.capable && (
            <div className="totem-generated-image-wrap">
              <img src={generatedImageUrl} alt="Imagen generada" className="totem-generated-image" />
            </div>
          )}
          {error && (
            <div className="totem-error-wrap">
              <p className="totem-error">{error}</p>
              {state === 'idle' && (
                <button type="button" className="totem-mic-retry" onClick={handleTapStartButton}>
                  Activar micrófono
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <TotemTicker />
    </div>
  )
}

/** Sugerencia tocable. La demora de entrada se apaga después, para que el toque responda al instante. */
function SuggestionChip({
  icon,
  label,
  index,
  onPick
}: {
  icon: string
  label: string
  index: number
  onPick: (e: MouseEvent) => void
}) {
  const [entered, setEntered] = useState(false)
  return (
    <motion.button
      type="button"
      className="totem-chip"
      initial={{ opacity: 0, y: 26, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...SPRING, opacity: { duration: 0.35 }, delay: entered ? 0 : 1.3 + index * 0.1 }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.94 }}
      onAnimationComplete={() => setEntered(true)}
      onClick={onPick}
    >
      <motion.span
        className="totem-chip__ico"
        aria-hidden
        animate={{ rotate: [0, -12, 10, 0], y: [0, -3, 0] }}
        transition={loop(3.5 + index * 0.7, 0.9, 7)}
      >
        {icon}
      </motion.span>
      {label}
    </motion.button>
  )
}
