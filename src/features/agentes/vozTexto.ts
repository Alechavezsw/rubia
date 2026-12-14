/** Prepara una respuesta del agente para leerla en voz alta. */

const EN_PANTALLA = 'El resto está en pantalla.'
const MAX = 700

const pesos = (_: string, entero: string, centavos?: string) => {
  const n = entero.replace(/\./g, '')
  const c = Number(centavos || 0)
  return `${n} ${n === '1' ? 'peso' : 'pesos'}${c ? ` con ${c}` : ''}`
}

/** Saca el formato y deja montos y unidades como se dicen. Las tablas no se leen. */
export function textoParaVoz(md: string): string {
  let resumido = false
  const lineas = md
    .replace(/```[\s\S]*?(```|$)/g, () => ((resumido = true), '\n'))
    .split('\n')
    .filter((l) => (/^\s*\|/.test(l) ? ((resumido = true), false) : !/^\s*([-*_]\s*){3,}$/.test(l)))
    .map((l) =>
      l
        .replace(/^\s*(#{1,6}|>|[-*•]|\d+[.)])\s+/, '')
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/[*_`~]+/g, '')
        .replace(/\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/g, pesos)
        .replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1')
        .replace(/m²|\bm2\b/g, 'metros cuadrados')
        .replace(/\bOP\b/g, 'O P')
        .replace(/[\p{Extended_Pictographic}️«»]/gu, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean)
    .map((l) => (/[.!?:;…]$/.test(l) ? l : `${l}.`))

  let texto = ''
  for (const frase of lineas.join(' ').match(/[^.!?…]+(?:[.!?…]+(?=\s|$)|[.!?…](?=\S))*[.!?…]*\s*/g) || []) {
    if (texto && texto.length + frase.length > MAX) {
      resumido = true
      break
    }
    texto += frase
  }
  texto = texto.trim()
  return resumido ? `${texto} ${EN_PANTALLA}`.trim() : texto
}

/** Trozos cortos: Chrome corta las lecturas largas a los 15 segundos. */
export function partirParaVoz(texto: string, max = 180): string[] {
  const partes: string[] = []
  let actual = ''
  for (const palabra of texto.split(' ')) {
    const cierra = /[.!?:;…]$/.test(actual)
    if (actual && (actual.length + palabra.length + 1 > max || (cierra && actual.length > max / 2))) {
      partes.push(actual)
      actual = ''
    }
    actual = actual ? `${actual} ${palabra}` : palabra
  }
  return actual ? [...partes, actual] : partes
}

/** La voz más parecida a la nuestra: argentina, después latina, después cualquier español. */
export function elegirVoz<T extends { lang: string; name: string }>(voces: T[]): T | null {
  const puntos = (v: T) => {
    const l = v.lang.replace('_', '-').toLowerCase()
    if (!l.startsWith('es')) return 0
    const region = l === 'es-ar' ? 30 : /^es-(419|uy|us|mx|cl|co|pe)/.test(l) ? 20 : 10
    return region + (/natural|online|google|premium|enhanced/i.test(v.name) ? 5 : 0)
  }
  return voces.reduce<T | null>((mejor, v) => (puntos(v) > (mejor ? puntos(mejor) : 0) ? v : mejor), null)
}
