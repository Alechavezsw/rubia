import { supabase } from '../services/supabaseClient'

/**
 * Archivos del bucket privado `legajos`: fotos del personal, recibos, certificados y documentos de baja.
 * En la base se guarda la dirección común del archivo, que por sí sola no abre nada.
 * Para verlo se pide un enlace temporal con el pase de la persona; qué puede ver cada uno
 * lo deciden las reglas de supabase/006_cierre_publico.sql.
 */
export const BUCKET_PRIVADO = 'legajos'
const DURACION_S = 3600

/** Ruta dentro del bucket privado, o null si la dirección es de otro lado. */
export function rutaPrivada(url: string | null | undefined): string | null {
  const ruta = (url ?? '').match(/\/storage\/v1\/object\/public\/legajos\/([^?#]+)/)?.[1]
  return ruta ? decodeURIComponent(ruta) : null
}

const enlaces = new Map<string, { enlace: Promise<string>; hasta: number }>()

/** Dirección que el navegador puede abrir. Las que no son privadas vuelven igual. */
export function enlaceVisible(url: string): Promise<string> {
  const ruta = rutaPrivada(url)
  if (!ruta) return Promise.resolve(url)
  // La dirección completa incluye ?v=…, que cambia al reemplazar una foto.
  const guardado = enlaces.get(url)
  if (guardado && guardado.hasta > Date.now()) return guardado.enlace
  const enlace = pedirEnlace(ruta)
  enlaces.set(url, { enlace, hasta: Date.now() + (DURACION_S - 300) * 1000 })
  enlace.catch(() => enlaces.delete(url))
  return enlace
}

async function pedirEnlace(ruta: string): Promise<string> {
  if (!supabase) throw new Error('No hay conexión con la base')
  const { data, error } = await supabase.storage.from(BUCKET_PRIVADO).createSignedUrl(ruta, DURACION_S)
  if (error || !data?.signedUrl) throw new Error('No se pudo abrir el archivo, o no tenés permiso para verlo.')
  return data.signedUrl
}

/** Abre el archivo en otra pestaña. La pestaña se abre antes de pedir el enlace para que no la bloquee el navegador. */
export async function abrirArchivo(url: string): Promise<void> {
  const ventana = window.open('', '_blank')
  if (ventana) ventana.opener = null
  try {
    const enlace = await enlaceVisible(url)
    if (ventana) ventana.location.href = enlace
    else window.location.href = enlace
  } catch (e) {
    ventana?.close()
    window.alert(e instanceof Error ? e.message : 'No se pudo abrir el archivo')
  }
}
