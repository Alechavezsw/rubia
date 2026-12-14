import { useEffect, useMemo, useState, type ClipboardEvent } from 'react'
import apiService from '../../services/api'
import type { SectorRecord, Venta } from '../../types/api'
import OpFichaGuiaModal from '../OpFichaGuiaModal'
import { improveOpDescriptionWithPlotAI } from '../../utils/improveOpDescriptionPlotAI'
import { normalizeHoraEstimada } from '../../utils/horaEstimada'
import { pillColorFromString } from '../../utils/pillColorFromString'
import { opSectoresRequierenFotosLugar } from '../../utils/sectoresFotosLugar'
import { crearOpDesdeVenta } from '../../utils/crearOpDesdeVenta'
import { fechaEntregaDesdeVenta } from '../../utils/fechaEntregaVenta'
import { metrosDesdeItemsVenta } from '../../utils/unidadPrecio'
import { uploadAttachmentAndGetUrl } from '../../utils/storage'
import { COLOR_CLAUDE, ESTADO_CLAUDE, ETIQUETA_AI, alternarSector, esVentaClaude } from '../../constants/claude'

const SECTORES_KANBAN = [
  'Claude',
  'Ingreso y Peritaje',
  'Peritaje en Proceso',
  'En Espera',
  'Taller Mecánico',
  'Chapa y Pintura',
  'Estética y Lavado',
  'Gestoría',
  'Fotos y Publicación',
  'Listo para la Venta',
  'Entrega al Cliente'
]

const COMPLEJIDAD = ['Baja', 'Media', 'Alta']
const PRIORIDAD = ['Normal', 'Alta', 'Media', 'Baja']

type Props = {
  venta: Venta
  creadorNombre: string
  observaciones?: string
  /** Destino sugerido cuando la venta no es del asistente. */
  sectorPorDefecto?: string
  onCreated: (numeroOp: string, ordenId: number) => void
}

function descripcionInicial(venta: Venta, observaciones?: string): string {
  const lineas = [`Venta ${venta.numero_venta}`, `Cliente: ${venta.cliente_nombre}`]
  for (const item of venta.items ?? []) {
    const cant = item.cantidad != null ? ` × ${item.cantidad}` : ''
    lineas.push(`- ${item.descripcion}${cant}`)
  }
  const obs = (observaciones || '').trim()
  if (obs) lineas.push('', obs)
  return lineas.join('\n')
}

export default function VentaOpSimplificada({ venta, creadorNombre, observaciones, sectorPorDefecto, onCreated }: Props) {
  const deClaude = esVentaClaude({ origen: venta.origen, observaciones: observaciones ?? venta.observaciones })
  const [sectores, setSectores] = useState<SectorRecord[]>([])
  const [etiquetasDisp, setEtiquetasDisp] = useState<Array<{ nombre: string; color: string }>>([])
  const [fechaEntrega, setFechaEntrega] = useState(() =>
    fechaEntregaDesdeVenta({
      fecha_venta: venta.fecha_venta,
      observaciones: observaciones ?? venta.observaciones
    })
  )
  const [horaEstimada, setHoraEstimada] = useState('')
  const [sectorSearch, setSectorSearch] = useState('')
  const [sectorOpen, setSectorOpen] = useState(false)
  const [selectedSectores, setSelectedSectores] = useState<string[]>(() =>
    !deClaude && sectorPorDefecto ? [sectorPorDefecto] : []
  )
  const [tagInput, setTagInput] = useState('')
  const [tagOpen, setTagOpen] = useState(false)
  const [tags, setTags] = useState<string[]>(() => (deClaude ? [ETIQUETA_AI] : []))
  const [tagColors, setTagColors] = useState<Map<string, string>>(
    () => new Map([[ETIQUETA_AI.toLowerCase(), COLOR_CLAUDE]])
  )
  const [complejidad, setComplejidad] = useState('Media')
  const [prioridad, setPrioridad] = useState('Normal')
  const [descripcion, setDescripcion] = useState(() => descripcionInicial(venta, observaciones))
  const metrosAuto = useMemo(() => metrosDesdeItemsVenta(venta.items), [venta.items])
  const [metrosTocados, setMetrosTocados] = useState(false)
  const [metros, setMetros] = useState(metrosAuto)
  const [plotAi, setPlotAi] = useState(false)
  const [guiaOpen, setGuiaOpen] = useState(false)
  const [portadaPreview, setPortadaPreview] = useState('')
  const [portadaUrl, setPortadaUrl] = useState('')
  const [portadaNombre, setPortadaNombre] = useState('')
  const [subiendoPortada, setSubiendoPortada] = useState(false)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!metrosTocados) setMetros(metrosAuto)
  }, [metrosAuto, metrosTocados])

  useEffect(() => {
    let cancelled = false
    void Promise.all([apiService.getSectores(), apiService.getEtiquetasDisponibles()]).then(
      ([sec, etq]) => {
        if (cancelled) return
        if (sec.success && sec.data) {
          const validos = sec.data.filter((s) => s.activo !== false && SECTORES_KANBAN.includes(s.nombre))
          setSectores(validos)
          // Venta del asistente: entra por su columna (si la BD ya la tiene) salvo que se elija otra.
          if (deClaude) {
            const destino = validos.some((s) => s.nombre === ESTADO_CLAUDE) ? ESTADO_CLAUDE : sectorPorDefecto
            if (destino) setSelectedSectores((prev) => (prev.length ? prev : [destino]))
          }
        }
        if (etq.success && etq.data) setEtiquetasDisp(etq.data)
      }
    )
    return () => {
      cancelled = true
    }
  }, [deClaude, sectorPorDefecto])

  const sectoresLista = useMemo(
    () =>
      sectores.length
        ? sectores
        : SECTORES_KANBAN.map((nombre, i) => ({
            id: -(i + 1),
            nombre,
            color: '#64748b',
            activo: true
          })),
    [sectores]
  )

  const sectoresFiltrados = useMemo(() => {
    const q = sectorSearch.trim().toLowerCase()
    return sectoresLista
      .filter((s) => (q ? s.nombre.toLowerCase().includes(q) : true))
      .slice(0, q ? 12 : 8)
  }, [sectoresLista, sectorSearch])

  const tagSuggestions = useMemo(() => {
    const q = tagInput.trim().toLowerCase()
    return etiquetasDisp
      .map((e) => e.nombre)
      .filter((n) => n && !tags.some((t) => t.toLowerCase() === n.toLowerCase()))
      .filter((n) => (q ? n.toLowerCase().includes(q) : true))
      .slice(0, 8)
  }, [etiquetasDisp, tagInput, tags])

  const toggleSector = (nombre: string) => {
    setSelectedSectores((prev) => alternarSector(prev, nombre))
    setSectorSearch('')
  }

  const colorTag = (nombre: string) =>
    tagColors.get(nombre.toLowerCase()) ||
    etiquetasDisp.find((e) => e.nombre.toLowerCase() === nombre.toLowerCase())?.color ||
    pillColorFromString(nombre)

  const agregarTag = async (raw: string) => {
    const value = raw.trim()
    if (!value || tags.some((t) => t.toLowerCase() === value.toLowerCase())) return
    setTags((prev) => [...prev, value])
    setTagInput('')
    setTagOpen(false)
    const existente = etiquetasDisp.find((e) => e.nombre.toLowerCase() === value.toLowerCase())
    const color = existente?.color || pillColorFromString(value)
    setTagColors((prev) => new Map(prev).set(value.toLowerCase(), color))
    if (!existente) {
      try {
        await apiService.guardarEtiquetaDisponible(value)
      } catch {
        /* el color local alcanza para mostrar la pastilla */
      }
    }
  }

  const subirPortada = async (file: File) => {
    setSubiendoPortada(true)
    const preview = URL.createObjectURL(file)
    setPortadaPreview(preview)
    setPortadaNombre(file.name)
    try {
      const url = await uploadAttachmentAndGetUrl(file, 'capturas')
      setPortadaUrl(url)
    } catch (e) {
      setPortadaPreview('')
      setPortadaUrl('')
      alert(e instanceof Error ? e.message : 'No se pudo subir la captura.')
    } finally {
      setSubiendoPortada(false)
    }
  }

  const onPastePortada = (e: ClipboardEvent) => {
    const items = e.clipboardData?.items
    if (!items?.length) return
    const imageItem = Array.from(items).find((it) => it.kind === 'file' && it.type.startsWith('image/'))
    if (!imageItem) return
    const file = imageItem.getAsFile()
    if (!file) return
    e.preventDefault()
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/jpeg' ? 'jpg' : 'img'
    void subirPortada(new File([file], `captura-${Date.now()}.${ext}`, { type: file.type }))
  }

  const mejorar = async () => {
    setPlotAi(true)
    try {
      const improved = await improveOpDescriptionWithPlotAI({
        currentDescription: descripcion,
        clientOrTitle: venta.cliente_nombre,
        opNumber: venta.numero_venta,
        sector: selectedSectores.join(', ') || undefined
      })
      if (!improved) {
        alert('RubiaAI no devolvió texto. Intentá de nuevo.')
        return
      }
      setDescripcion(improved)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Error al mejorar con PlotAI.')
    } finally {
      setPlotAi(false)
    }
  }

  const crear = async () => {
    if (venta.numero_op) return
    if (!selectedSectores.length) {
      alert('Elegí al menos un sector.')
      return
    }
    // Sin fecha, createOrden pondría la de hoy y la ficha nacería vencida.
    if (!fechaEntrega) {
      alert('Indicá la fecha de entrega.')
      return
    }
    if (!descripcion.trim()) {
      alert('La descripción del trabajo es obligatoria.')
      return
    }
    if (subiendoPortada) {
      alert('Esperá a que termine de subirse la captura.')
      return
    }
    const requiereMetros = selectedSectores.includes('Estética y Lavado')
    const metrosNum = parseFloat(metros.replace(',', '.'))
    if (requiereMetros && !(metrosNum > 0)) {
      alert('Si la OP incluye Estética y Lavado, los metros cuadrados (m²) son obligatorios.')
      return
    }
    if (opSectoresRequierenFotosLugar(selectedSectores) && !portadaUrl) {
      alert('Gestoría / Fotos y Publicación piden una foto del lugar. Pegá la captura para usarla como portada.')
      return
    }

    const hora = normalizeHoraEstimada(horaEstimada)
    setGuardando(true)
    try {
      const orden = await crearOpDesdeVenta(venta, {
        sectores: selectedSectores,
        descripcion,
        fechaEntrega,
        prioridad,
        complejidad,
        horaEstimada: hora,
        etiquetas: tags,
        metros: metrosNum,
        portada: portadaUrl ? { url: portadaUrl, nombre: portadaNombre } : null,
        creadorNombre
      })
      onCreated(orden.numeroOp, orden.id)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Error al crear la OP')
    } finally {
      setGuardando(false)
    }
  }

  if (venta.numero_op) {
    return (
      <div className="vop-ok">
        <p>
          OP creada: <strong>{venta.numero_op}</strong>
        </p>
        <p className="vop-ok-sub">Venta {venta.numero_venta} · {venta.cliente_nombre}</p>
      </div>
    )
  }

  return (
    <div className="vop" onPaste={onPastePortada}>
      <header className="vop-head">
        <div>
          <p className="vop-kicker">Venta guardada</p>
          <h3>Crear OP</h3>
        </div>
        <span className="vop-chip">{venta.numero_venta}</span>
      </header>
      <p className="vop-lead">
        {venta.cliente_nombre}. Completá la ficha o cerrá si no hace falta una OP.
      </p>

      <div
        className={`vop-portada${portadaPreview ? ' has-image' : ''}`}
        tabIndex={0}
        onPaste={onPastePortada}
        role="group"
        aria-label="Portada de la OP"
      >
        {portadaPreview ? (
          <img src={portadaPreview} alt="Portada de la OP" />
        ) : (
          <div className="vop-portada-empty">
            <span className="vop-portada-mark" aria-hidden />
            <strong>Portada</strong>
            <p>Pegá una captura (Ctrl+V). Esa imagen queda en la ficha.</p>
          </div>
        )}
        <div className="vop-portada-actions">
          <label className="vop-file">
            {subiendoPortada ? 'Subiendo…' : portadaUrl ? 'Cambiar captura' : 'Elegir imagen'}
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={subiendoPortada}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void subirPortada(file)
                e.target.value = ''
              }}
            />
          </label>
          {portadaUrl && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setPortadaPreview('')
                setPortadaUrl('')
                setPortadaNombre('')
              }}
            >
              Quitar portada
            </button>
          )}
        </div>
      </div>

      <div className="vop-row">
        <label>
          Fecha entrega *
          <input type="date" required value={fechaEntrega} onChange={(e) => setFechaEntrega(e.target.value)} />
        </label>
        <label>
          Hora estimada
          <input
            type="time"
            step={60}
            value={horaEstimada}
            onChange={(e) => setHoraEstimada(normalizeHoraEstimada(e.target.value) || e.target.value)}
          />
        </label>
      </div>

      <label className="vop-block">
        Sectores de la OP (múltiple selección)
        <input
          type="text"
          placeholder="Buscar sectores..."
          value={sectorSearch}
          onChange={(e) => setSectorSearch(e.target.value)}
          onFocus={() => setSectorOpen(true)}
          onBlur={() => setTimeout(() => setSectorOpen(false), 150)}
        />
      </label>
      {sectorOpen && sectoresFiltrados.length > 0 && (
        <div className="vop-dropdown">
          {sectoresFiltrados.map((s) => (
            <button key={s.nombre} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => toggleSector(s.nombre)}>
              {selectedSectores.includes(s.nombre) ? '✓ ' : ''}
              {s.nombre}
            </button>
          ))}
        </div>
      )}
      {selectedSectores.length > 0 && (
        <div className="vop-pills">
          {selectedSectores.map((s) => (
            <span key={s}>
              {s}
              <button type="button" onClick={() => toggleSector(s)} aria-label={`Quitar ${s}`}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <label className="vop-block">
        Etiquetas (colores automáticos)
        <div className="vop-tag-row">
          <input
            type="text"
            placeholder="Ej: Urgente, Cliente VIP..."
            value={tagInput}
            onChange={(e) => {
              setTagInput(e.target.value)
              setTagOpen(true)
            }}
            onFocus={() => setTagOpen(true)}
            onBlur={() => setTimeout(() => setTagOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void agregarTag(tagSuggestions[0] || tagInput)
              }
            }}
          />
          <button type="button" className="btn-secondary" onClick={() => void agregarTag(tagInput)}>
            + Agregar
          </button>
        </div>
      </label>
      {tagOpen && tagSuggestions.length > 0 && (
        <div className="vop-dropdown">
          {tagSuggestions.map((n) => (
            <button key={n} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void agregarTag(n)}>
              <i style={{ background: colorTag(n) }} />
              {n}
            </button>
          ))}
        </div>
      )}
      {tags.length > 0 && (
        <div className="vop-pills">
          {tags.map((t) => (
            <span key={t} style={{ background: colorTag(t), color: '#fff', borderColor: colorTag(t) }}>
              {t}
              <button type="button" onClick={() => setTags((prev) => prev.filter((x) => x !== t))} aria-label={`Quitar ${t}`}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="vop-row">
        <label>
          Complejidad
          <select value={complejidad} onChange={(e) => setComplejidad(e.target.value)}>
            {COMPLEJIDAD.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
        <label>
          Prioridad
          <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)}>
            {PRIORIDAD.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="vop-desc-head">
        <span>Descripción del trabajo *</span>
        <div>
          <button type="button" className="btn-secondary" onClick={() => setGuiaOpen(true)}>
            Cómo llenar la ficha
          </button>
          <button type="button" className="btn-secondary vop-plotai" onClick={() => void mejorar()} disabled={plotAi}>
            {plotAi ? 'Mejorando…' : '✨ Mejorar con RubiaAI'}
          </button>
        </div>
      </div>
      <textarea
        rows={5}
        value={descripcion}
        onChange={(e) => setDescripcion(e.target.value)}
        placeholder="Qué se produce, cantidades, medidas, materiales, plazos, instalación o entrega..."
      />

      <label className="vop-block">
        Metros cuadrados (m²)
        <input
          type="text"
          inputMode="decimal"
          value={metros}
          onChange={(e) => {
            setMetrosTocados(true)
            setMetros(e.target.value)
          }}
          placeholder="Sale de los metros cargados en la venta"
        />
      </label>

      <button type="button" className="btn-primary vop-crear" onClick={() => void crear()} disabled={guardando || subiendoPortada}>
        {guardando ? 'Creando OP…' : 'Crear OP'}
      </button>

      {guiaOpen && <OpFichaGuiaModal open onClose={() => setGuiaOpen(false)} />}
    </div>
  )
}
