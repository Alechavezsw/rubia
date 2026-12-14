/**
 * Historial de charlas con los agentes, guardado en este navegador (por usuario).
 * Sin adjuntos (solo su nombre) para no llenar el almacenamiento.
 */
export type HistMensaje = {
  role: 'user' | 'assistant'
  text: string
  adjuntos?: { nombre: string; mimeType: string }[]
  confirms: { token: string; descripcion: string; estado: 'pendiente' | 'enviando' | 'hecho' | 'error'; detalle?: string }[]
  tools: { name: string; ok?: boolean }[]
  error?: string
}
export type Charla = { id: string; agentId: string; titulo: string; updatedAt: number; mensajes: HistMensaje[] }

const MAX_CHARLAS = 30
const clave = (usuarioId: number | string | null | undefined) => `plotlab-agentes-historial:${usuarioId ?? 'anon'}`

export function leerHistorial(usuarioId: number | string | null | undefined): Charla[] {
  try {
    const raw = localStorage.getItem(clave(usuarioId))
    const arr = raw ? (JSON.parse(raw) as Charla[]) : []
    return Array.isArray(arr) ? arr.sort((a, b) => b.updatedAt - a.updatedAt) : []
  } catch {
    return []
  }
}

export function guardarCharla(usuarioId: number | string | null | undefined, charla: Charla): Charla[] {
  // Las propuestas sin confirmar no sobreviven a una recarga: el token vence a los 15 min.
  const limpia: Charla = {
    ...charla,
    mensajes: charla.mensajes.map((m) => ({
      ...m,
      adjuntos: m.adjuntos?.map(({ nombre, mimeType }) => ({ nombre, mimeType })),
      confirms: m.confirms.map((c) => (c.estado === 'pendiente' || c.estado === 'enviando' ? { ...c, estado: 'error' as const, detalle: 'Sin confirmar' } : c))
    }))
  }
  const lista = [limpia, ...leerHistorial(usuarioId).filter((c) => c.id !== charla.id)].slice(0, MAX_CHARLAS)
  for (let n = lista.length; n > 0; n--) {
    try {
      localStorage.setItem(clave(usuarioId), JSON.stringify(lista.slice(0, n)))
      return lista.slice(0, n)
    } catch {
      // Almacenamiento lleno: se descartan las charlas más viejas.
    }
  }
  return []
}

export function borrarCharla(usuarioId: number | string | null | undefined, id: string): Charla[] {
  const lista = leerHistorial(usuarioId).filter((c) => c.id !== id)
  try {
    localStorage.setItem(clave(usuarioId), JSON.stringify(lista))
  } catch {
    /* noop */
  }
  return lista
}

export function nuevaCharlaId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function tituloDe(texto: string): string {
  const t = texto.replace(/\s+/g, ' ').trim()
  return t.length > 60 ? `${t.slice(0, 57)}…` : t || 'Charla'
}
