/**
 * Animaciones de entrada de Rubia Motors, con anime.js.
 *
 * Se enciende una sola vez al arrancar la app (`iniciarAnimaciones`) y mira el DOM: cuando aparece
 * un panel, una tarjeta o un indicador, lo hace entrar en escena una sola vez. No hay nada que se
 * repita ni que se mueva mientras se trabaja.
 *  - cabeceras: bajan desde arriba;
 *  - bloques y paneles: suben y aparecen;
 *  - indicadores: suben con un pequeño rebote y su número cuenta desde cero;
 *  - tarjetas, filas y columnas: suben escalonadas.
 * Con "reducir movimiento" activado en el sistema no se anima nada.
 */
import { animate, set, type JSAnimation } from 'animejs'

export const sinMovimiento = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

// ——— Tipos de entrada ———

type Entrada = {
  selector: string
  desde: { translateY: number; scale?: number }
  duracion: number
  ease: string
}

const ENTRADAS: Entrada[] = [
  {
    selector: '.tp-header, .rm-nav, .crm-header, .inicio__hero',
    desde: { translateY: -18 },
    duracion: 380,
    ease: 'outQuint'
  },
  {
    selector: '.filters-bar, .board-panel, .rm-cabecera, .rm-filtros, .inicio__panel',
    desde: { translateY: 22 },
    duracion: 380,
    ease: 'outQuint'
  },
  {
    selector: '.rm-kpi, .inicio__kpi, .rend__kpi-meta',
    desde: { translateY: 18, scale: 0.92 },
    duracion: 380,
    ease: 'outBack(1.4)'
  },
  {
    selector: '.board-column, .rm-auto, .rm-fila, .rm-columna, .rm-tarjeta, .ventas-pipeline__col',
    desde: { translateY: 34, scale: 0.97 },
    duracion: 380,
    ease: 'outQuint'
  }
]

const TODAS = ENTRADAS.map((e) => e.selector).join(', ')
const entradaDe = (el: Element) => ENTRADAS.find((e) => el.matches(e.selector))!

/** Lo que ya entró no vuelve a animarse. */
const yaEntraron = new WeakSet<Element>()

/** Pasados estos lugares la demora deja de crecer: una lista larga no tarda en aparecer. */
const ESCALONES = 12
const PASO_MS = 22

function guardarEstilo(el: Element) {
  const estilo = (el as HTMLElement).style
  const previo = { transform: estilo.transform, opacity: estilo.opacity }
  return () => {
    estilo.transform = previo.transform
    estilo.opacity = previo.opacity
  }
}

function hacerEntrar(elementos: Element[]) {
  const alto = window.innerHeight + 120
  const nuevos = elementos.filter((el) => !yaEntraron.has(el) && el.isConnected)
  nuevos.forEach((el) => yaEntraron.add(el))
  // Lo que está fuera de la pantalla aparece directamente: no tiene sentido animar lo que no se ve.
  const visibles = nuevos.filter((el) => el.getBoundingClientRect().top < alto)
  visibles.forEach((el, i) => {
    const entrada = entradaDe(el)
    const restaurar = guardarEstilo(el)
    // El punto de partida se fija antes de que el navegador pinte, para que no parpadee.
    set(el, { opacity: 0, translateY: entrada.desde.translateY, scale: entrada.desde.scale ?? 1 })
    animate(el, {
      opacity: 1,
      translateY: 0,
      scale: 1,
      delay: 40 + Math.min(i, ESCALONES) * PASO_MS,
      duration: entrada.duracion,
      ease: entrada.ease,
      // Al terminar se devuelve el estilo original, así el CSS (hover, transform) sigue mandando.
      onComplete: restaurar
    })
  })
}

// ——— Contadores: el número de un indicador cuenta desde cero al entrar ———

const CONTADOR = '.rm-kpi strong, .inicio__kpi > strong, .rend__kpi-meta strong, [data-contador]'
const NUMERO = /^(\D*?)(\d{1,3}(?:\.\d{3})+|\d+)(\D*)$/
const formato = new Intl.NumberFormat('es-AR')
/** Lo último que escribió el contador en cada nodo: si el texto es otro, lo cambió React. */
const escritos = new WeakMap<Text, string>()
/** Indicadores que entraron en cero porque los datos todavía no llegaban: cuentan cuando llegan. */
const esperando = new WeakMap<Text, number>()
const ESPERA_DATOS_MS = 4000

function contar(nodo: Text) {
  // Se cambia el texto del nodo que ya existe: así React lo sigue actualizando normalmente.
  const original = nodo.nodeValue ?? ''
  const partes = NUMERO.exec(original.trim())
  if (!partes) return
  const cifra = partes[2]
  const final = Number(cifra.replace(/\./g, ''))
  if (!Number.isFinite(final) || final < 2) return
  const conPuntos = cifra.includes('.')
  const valor = { n: 0 }
  escritos.set(nodo, original)
  const animacion: JSAnimation = animate(valor, {
    n: final,
    duration: Math.min(1300, 600 + final * 3),
    ease: 'outExpo',
    onUpdate: () => {
      // Si React cambió el texto mientras tanto, manda React.
      if (nodo.nodeValue !== escritos.get(nodo)) return void animacion.pause()
      const texto = original.replace(cifra, conPuntos ? formato.format(Math.round(valor.n)) : String(Math.round(valor.n)))
      escritos.set(nodo, texto)
      nodo.nodeValue = texto
    },
    onComplete: () => {
      if (nodo.nodeValue === escritos.get(nodo)) nodo.nodeValue = original
      escritos.delete(nodo)
    }
  })
}

function contarAlEntrar(el: Element) {
  if (el.childNodes.length > 3) return
  const nodo = [...el.childNodes].find(
    (n): n is Text => n.nodeType === Node.TEXT_NODE && Boolean(n.nodeValue?.trim())
  )
  if (!nodo) return
  const numero = NUMERO.exec(nodo.nodeValue!.trim())
  if (!numero) return
  if (Number(numero[2].replace(/\./g, '')) < 2) esperando.set(nodo, Date.now() + ESPERA_DATOS_MS)
  else contar(nodo)
}

/** El indicador entró en cero y al rato llegó el dato: cuenta una sola vez, como parte de la entrada. */
function llegaronDatos(nodo: Text) {
  const limite = esperando.get(nodo)
  if (limite == null) return
  esperando.delete(nodo)
  if (Date.now() <= limite && nodo.nodeValue !== escritos.get(nodo)) contar(nodo)
}

// ——— Observador ———

function revisar(raiz: Element, entran: Element[]) {
  const buscar = (selector: string) => [...(raiz.matches(selector) ? [raiz] : []), ...raiz.querySelectorAll(selector)]
  entran.push(...buscar(TODAS))
  buscar(CONTADOR).forEach(contarAlEntrar)
}

let iniciado = false

export function iniciarAnimaciones(): void {
  if (iniciado || typeof document === 'undefined' || sinMovimiento()) return
  iniciado = true
  document.documentElement.dataset.anime = 'on'

  const entran: Element[] = []
  revisar(document.body, entran)
  hacerEntrar(entran)

  // Corre antes de que el navegador pinte lo nuevo, así lo que entra no se ve un instante fuera de lugar.
  new MutationObserver((cambios) => {
    const tanda: Element[] = []
    for (const cambio of cambios) {
      if (cambio.type === 'characterData') {
        llegaronDatos(cambio.target as Text)
        continue
      }
      cambio.addedNodes.forEach((nodo) => {
        if (nodo.nodeType === Node.ELEMENT_NODE) revisar(nodo as Element, tanda)
        // React a veces reemplaza el texto entero en vez de cambiarlo.
        else if (nodo.nodeType === Node.TEXT_NODE && nodo.parentElement?.matches(CONTADOR)) {
          const viejo = [...cambio.removedNodes].find((n) => n.nodeType === Node.TEXT_NODE) as Text | undefined
          if (viejo && esperando.has(viejo)) {
            esperando.set(nodo as Text, esperando.get(viejo)!)
            llegaronDatos(nodo as Text)
          }
        }
      })
    }
    hacerEntrar(tanda)
  }).observe(document.body, { childList: true, subtree: true, characterData: true })
}
