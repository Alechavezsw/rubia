import { useCallback, useEffect, useRef, useState } from 'react'
import { elegirVoz, partirParaVoz, textoParaVoz } from './vozTexto'

const CLAVE = 'plotai_voz'
const sintesis = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)

function guardada(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

/**
 * Lee las respuestas con la voz del navegador. Arranca apagada (puede haber un cliente
 * escuchando precios o deudas) y se acuerda de la elección en ese dispositivo.
 */
export function useVoz() {
  const [activa, setActiva] = useState(guardada)
  const activaRef = useRef(activa)
  // Chrome deja de hablar si se pierde la referencia a lo que está leyendo.
  const enCurso = useRef<SpeechSynthesisUtterance[]>([])

  const callar = useCallback(() => {
    enCurso.current = []
    sintesis()?.cancel()
  }, [])

  const hablar = useCallback((texto: string) => {
    const s = sintesis()
    if (!s) return
    s.cancel()
    const voz = elegirVoz(s.getVoices())
    enCurso.current = partirParaVoz(textoParaVoz(texto)).map((parte) => {
      const u = new SpeechSynthesisUtterance(parte)
      u.lang = voz?.lang.replace('_', '-') || 'es-AR'
      if (voz) u.voice = voz
      return u
    })
    enCurso.current.forEach((u) => s.speak(u))
  }, [])

  /** Lee solo si la voz está prendida en ese momento (puede haber cambiado mientras respondía). */
  const leer = useCallback((texto: string) => activaRef.current && hablar(texto), [hablar])

  /** iPhone solo deja hablar si la voz se usó en un toque del usuario: se llama al enviar. */
  const habilitar = useCallback(() => {
    callar()
    if (activaRef.current) sintesis()?.speak(new SpeechSynthesisUtterance(''))
  }, [callar])

  const alternar = useCallback(() => {
    const on = !activaRef.current
    activaRef.current = on
    setActiva(on)
    try {
      localStorage.setItem(CLAVE, on ? '1' : '0')
    } catch {
      /* sin storage: vale para esta vez */
    }
    if (on) hablar('Listo, te leo las respuestas.')
    else callar()
  }, [hablar, callar])

  useEffect(() => {
    // La primera consulta suele venir vacía: así las voces ya están cargadas al responder.
    sintesis()?.getVoices()
    return callar
  }, [callar])

  return { soportada: Boolean(sintesis()), activa, alternar, leer, callar, habilitar }
}
