import { useEffect, useState, type AnchorHTMLAttributes, type ImgHTMLAttributes } from 'react'
import { abrirArchivo, enlaceVisible, rutaPrivada } from '../utils/archivoPrivado'

/** Igual que <img>, también para fotos del bucket privado. */
export function ImagenPrivada({ src, alt = '', ...resto }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const [visible, setVisible] = useState<{ src: string; enlace?: string } | null>(null)

  useEffect(() => {
    if (!rutaPrivada(src)) return
    let vigente = true
    enlaceVisible(src).then(
      (enlace) => vigente && setVisible({ src, enlace }),
      () => vigente && setVisible({ src })
    )
    return () => {
      vigente = false
    }
  }, [src])

  if (!rutaPrivada(src)) return <img src={src} alt={alt} {...resto} />
  // Mientras se pide el enlace no hay imagen. Si se rechaza, la dirección original falla y avisa por onError.
  const actual = visible?.src === src ? (visible.enlace ?? src) : undefined
  return <img src={actual} alt={alt} {...resto} />
}

/** Igual que <a>, también para archivos del bucket privado. */
export function EnlacePrivado({ href, children, ...resto }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      href={href}
      {...resto}
      onClick={(e) => {
        if (!rutaPrivada(href)) return
        e.preventDefault()
        void abrirArchivo(href)
      }}
    >
      {children}
    </a>
  )
}
