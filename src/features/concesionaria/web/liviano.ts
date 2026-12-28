import { useEffect, useState } from 'react'
import { sinMovimiento } from '../../../animaciones/motor'

/** Lo que hace que la web ande en equipos modestos: fotos del tamaño justo y una portada sin efectos pesados. */

// ——— Fotos ———

/** Tienen que ser los mismos que `images.sizes` en vercel.json: otro ancho lo rechaza el servidor. */
export const ANCHOS = [256, 480, 828, 1200, 1920]
const ACHICABLE = /^https:\/\/gestion\.rubiamotors\.com\/images\//
const ACHICADA = '/_vercel/image?'

/** Dirección de la foto achicada por Vercel para `ancho` px de pantalla. Las originales pesan hasta 3 MB. */
export function foto(url: string, ancho: number, densidad = globalThis.devicePixelRatio || 1, activo: boolean = import.meta.env?.PROD): string {
  if (!activo || !ACHICABLE.test(url)) return url
  const px = ancho * Math.min(densidad, 2)
  // Se tolera un 15 % de menos: no se nota y evita saltar a un tamaño mucho más pesado.
  const w = ANCHOS.find((a) => a >= px * 0.85) ?? ANCHOS[ANCHOS.length - 1]
  return `${ACHICADA}url=${encodeURIComponent(url)}&w=${w}&q=75`
}

/** La original de una foto achicada, o null si no lo es. */
export const original = (src: string): string | null => {
  const i = src.indexOf(ACHICADA)
  return i < 0 ? null : new URLSearchParams(src.slice(i + ACHICADA.length)).get('url')
}

/** Si el servicio que achica falla o llega a su límite, se muestra la foto original. */
export function useFotosDeRespaldo() {
  useEffect(() => {
    const falla = (e: Event) => {
      const img = e.target
      const url = img instanceof HTMLImageElement && original(img.src)
      if (url) (img as HTMLImageElement).src = url
    }
    window.addEventListener('error', falla, true)
    return () => window.removeEventListener('error', falla, true)
  }, [])
}

// ——— Modo liviano ———

const CLAVE = 'rubia:web:liviana'
type Equipo = { hardwareConcurrency?: number; deviceMemory?: number; connection?: { saveData?: boolean } }

/** Pocos núcleos, poca memoria o ahorro de datos. Los navegadores que no informan un dato no cuentan como lentos por eso. */
export const equipoModesto = (n: Equipo): boolean =>
  (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4 || n.connection?.saveData === true

/** Se recuerda: el que anduvo lento una vez entra directo en modo liviano. */
function marcado(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

const TRAMO = 40
const LENTO_MS = 26

/**
 * `liviana`: portada quieta, sin lienzos ni escenas atadas al scroll. Se decide al entrar.
 * `aliviada`: el equipo parecía rápido pero al bajar no llegó a 40 cuadros por segundo. Se apagan los adornos sin
 * cambiar la altura de la página, para que no salte lo que se está mirando; la próxima visita ya entra liviana.
 */
export function useLiviana(): { liviana: boolean; aliviada: boolean } {
  const [liviana] = useState(() => sinMovimiento() || equipoModesto(navigator as Equipo) || marcado())
  const [aliviada, setAliviada] = useState(false)
  useEffect(() => {
    if (liviana || aliviada) return
    let pedido = 0
    let hasta = 0
    let antes = 0
    let suma = 0
    let cuadros = 0
    const cuadro = (t: number) => {
      // Un hueco largo es la pestaña que volvió, no lentitud.
      if (antes && t - antes < 1000) {
        suma += t - antes
        cuadros++
      }
      antes = t
      if (cuadros >= TRAMO) {
        if (suma / cuadros > LENTO_MS) {
          setAliviada(true)
          try {
            localStorage.setItem(CLAVE, '1')
          } catch {
            // Navegación privada: vale para esta visita.
          }
          return
        }
        suma = cuadros = 0
      }
      pedido = t < hasta ? requestAnimationFrame(cuadro) : 0
    }
    // Solo se mide mientras se baja: es cuando se nota.
    const bajar = () => {
      hasta = performance.now() + 250
      if (pedido) return
      antes = 0
      pedido = requestAnimationFrame(cuadro)
    }
    window.addEventListener('scroll', bajar, { passive: true })
    return () => {
      cancelAnimationFrame(pedido)
      window.removeEventListener('scroll', bajar)
    }
  }, [liviana, aliviada])
  return { liviana, aliviada }
}
