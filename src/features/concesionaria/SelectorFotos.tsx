import { subirFoto } from './almacen'
import { useAccion } from './ui'

export default function SelectorFotos({ fotos, onCambio, unica }: { fotos: string[]; onCambio: (f: string[]) => void; unica?: boolean }) {
  const { correr, ocupado, error } = useAccion()
  const agregar = (archivos: File[]) =>
    correr(async () => {
      let out = unica ? [] : [...fotos]
      for (const a of archivos) {
        out = [...out, await subirFoto(a)]
        onCambio(out)
      }
    })
  return (
    <div className="rm-fotos">
      {fotos.map((f, i) => (
        <figure key={f}>
          <img src={f} alt={`Foto ${i + 1}`} loading="lazy" />
          <figcaption>
            {i === 0 ? <span>{unica ? '' : 'Portada'}</span> : <button type="button" onClick={() => onCambio([f, ...fotos.filter((x) => x !== f)])}>Hacer portada</button>}
            <button type="button" aria-label={`Quitar foto ${i + 1}`} onClick={() => onCambio(fotos.filter((x) => x !== f))}>Quitar</button>
          </figcaption>
        </figure>
      ))}
      {(!unica || !fotos.length) && (
        <label className="rm-subir">
          {ocupado ? 'Subiendo…' : unica ? 'Agregar foto' : 'Agregar fotos'}
          <input
            className="rm-oculto"
            type="file"
            accept="image/*"
            multiple={!unica}
            disabled={ocupado}
            onChange={(e) => {
              const lista = [...(e.target.files ?? [])]
              e.target.value = ''
              if (lista.length) void agregar(lista)
            }}
          />
        </label>
      )}
      {error && <p className="rm-error rm-ancho" role="alert">{error}</p>}
    </div>
  )
}
