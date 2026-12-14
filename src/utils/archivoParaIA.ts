/**
 * Prepara un archivo para mandarlo a la IA (Claude): las fotos se achican y pasan
 * a JPEG (Claude acepta hasta 5 MB por imagen y las fotos de celular suelen pesar más).
 * Los PDF y otros archivos pasan tal cual.
 */

const MAX_LADO = 2000
const CALIDAD = 0.85

export type ArchivoIA = { mimeType: string; base64: string; dataUrl: string }

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(binary)
}

function esImagen(file: File): boolean {
  return file.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp|gif|bmp)$/i.test(file.name)
}

async function decodificar(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file)
    } catch {
      /* sigue con <img> (Safari decodifica HEIC por esta vía) */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function prepararArchivoParaIA(file: File): Promise<ArchivoIA> {
  if (!esImagen(file) || file.type === 'image/gif') {
    const base64 = bytesToBase64(new Uint8Array(await file.arrayBuffer()))
    const mimeType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream')
    return { mimeType, base64, dataUrl: `data:${mimeType};base64,${base64}` }
  }

  let img: ImageBitmap | HTMLImageElement
  try {
    img = await decodificar(file)
  } catch {
    throw new Error('No se pudo leer la imagen. Subila en JPG, PNG o PDF (las fotos HEIC del iPhone solo se leen desde Safari).')
  }
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height
  const escala = Math.min(1, MAX_LADO / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * escala))
  canvas.height = Math.max(1, Math.round(h * escala))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('El navegador no permite procesar la imagen.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  if ('close' in img) img.close()
  const dataUrl = canvas.toDataURL('image/jpeg', CALIDAD)
  return { mimeType: 'image/jpeg', base64: dataUrl.slice(dataUrl.indexOf(',') + 1), dataUrl }
}
