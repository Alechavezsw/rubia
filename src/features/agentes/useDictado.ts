import { useCallback, useEffect, useRef, useState } from 'react'

type Resultado = { isFinal: boolean; 0: { transcript: string } }
type Reconocedor = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<Resultado> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

/** Agrega lo dictado a lo que ya estaba escrito, con un solo espacio en el medio. */
export function unirDictado(base: string, dictado: string): string {
  const d = dictado.replace(/\s+/g, ' ').trim()
  if (!d) return base
  return !base || /\s$/.test(base) ? base + d : `${base} ${d}`
}

/** Qué decirle al usuario. '' = no es un error (cortó él). */
export function errorDictado(codigo: string): string {
  if (codigo === 'aborted') return ''
  if (codigo === 'not-allowed') return 'El micrófono está bloqueado: habilitalo desde el candado de la barra de direcciones.'
  if (codigo === 'audio-capture') return 'No se encontró ningún micrófono.'
  if (codigo === 'no-speech') return 'No se escuchó nada. Probá de nuevo.'
  if (codigo === 'network') return 'El dictado necesita internet: revisá la conexión.'
  return 'Este navegador no pudo iniciar el dictado. Probá con Chrome o Edge.'
}

const Clase = () => {
  const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor }
  return w.SpeechRecognition || w.webkitSpeechRecognition
}

/**
 * Dictado con el reconocimiento de voz del navegador: escribe en el cuadro mientras se habla y
 * nunca envía solo. `soportado` es false en los navegadores que no lo traen (Firefox).
 */
export function useDictado(setTexto: (t: string) => void) {
  const [escuchando, setEscuchando] = useState(false)
  const [error, setError] = useState('')
  const actual = useRef<Reconocedor | null>(null)

  /** Corta y descarta lo que llegue después (al enviar o escribir a mano no tiene que volver a llenar el cuadro). */
  const cancelar = useCallback(() => {
    const r = actual.current
    if (!r) return
    actual.current = null
    setEscuchando(false)
    r.abort()
  }, [])

  const alternar = useCallback(
    (base: string) => {
      // Al parar, el navegador todavía entrega la última frase: se cierra en onend.
      if (actual.current) return actual.current.stop()
      const C = Clase()
      if (!C) return
      const r = new C()
      r.lang = 'es-AR'
      // En Android el modo continuo repite las frases: ahí corta solo al hacer una pausa.
      r.continuous = !/Android/i.test(navigator.userAgent)
      r.interimResults = true
      r.onresult = (e) => {
        if (actual.current === r) setTexto(unirDictado(base, Array.from(e.results, (x) => x[0].transcript).join(' ')))
      }
      r.onerror = (e) => {
        if (actual.current === r) setError(errorDictado(e.error))
      }
      r.onend = () => {
        if (actual.current !== r) return
        actual.current = null
        setEscuchando(false)
      }
      setError('')
      actual.current = r
      try {
        r.start()
        setEscuchando(true)
      } catch {
        actual.current = null
        setError(errorDictado('start'))
      }
    },
    [setTexto]
  )

  useEffect(() => cancelar, [cancelar])

  /** Para consultar desde algo que empezó antes (una respuesta en curso). */
  const activo = useCallback(() => Boolean(actual.current), [])

  return { soportado: Boolean(Clase()), escuchando, error, alternar, cancelar, activo }
}
