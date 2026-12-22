import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { animate, stagger } from 'animejs'
import { sinMovimiento } from '../animaciones/motor'
import './ClockWidget.css'

type ClockWidgetProps = {
  /** En header compacto: fecha corta (ej. jue 21 may). */
  compact?: boolean
}

const formatTime = (date: Date) =>
  date.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })

const ClockWidget = ({ compact = false }: ClockWidgetProps) => {
  const [time, setTime] = useState(new Date())
  const horaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const hora = formatTime(time)

  // Al entrar a la pantalla los caracteres de la hora caen de a uno, como un tablero de largada.
  // Antes de pintar, para que la hora no se vea un instante en su lugar y después desaparezca.
  useLayoutEffect(() => {
    if (sinMovimiento() || !horaRef.current) return
    const entrada = animate(horaRef.current.children, {
      translateY: ['-70%', '0%'],
      opacity: [0, 1],
      delay: stagger(45, { start: 150 }),
      duration: 620,
      ease: 'outBack(1.5)'
    })
    return () => {
      entrada.revert()
    }
  }, [])

  const formatDate = (date: Date) => {
    if (compact) {
      return date.toLocaleDateString('es-AR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short'
      })
    }
    return date.toLocaleDateString('es-AR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  return (
    <div className={`clock-widget${compact ? ' clock-widget--compact' : ''}`}>
      <div className="clock-time" ref={horaRef} aria-label={hora} role="timer">
        {[...hora].map((c, i) => (
          <span key={i} aria-hidden className={/\d/.test(c) ? 'clock-digito' : 'clock-separador'}>
            {c}
          </span>
        ))}
      </div>
      <div className="clock-date">{formatDate(time)}</div>
    </div>
  )
}

export default ClockWidget
