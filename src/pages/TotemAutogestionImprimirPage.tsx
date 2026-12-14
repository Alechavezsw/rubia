import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { valorConfig } from '../features/configuracion/configSistema'
import { useNavigate } from 'react-router-dom'
import apiService from '../services/api'
import type { ClienteRecord } from '@/types/api'
import { TOTEM_PRINT_MAX_FILES } from '@/constants/totemPrint'
import {
  buildTotemArchivoManifest,
  parseTotemArchivoManifest,
  summarizeTotemArchivoNombres,
  type TotemArchivoItem
} from '@/utils/totemArchivoManifest'
import {
  resolveTotemPrintColorQuote,
  type PrintColorDetection,
  type PrintFormat,
  type PrintPagePreview,
  type TotemPrintColorModo,
  type TotemPrintFaz
} from '@/utils/totemPrintDocument'
import {
  TOTEM_PRINT_PAPEL_DEFAULT,
  gruposTotemPrintPapel,
  isTotemPrintPapelId,
  type TotemPrintPapelId
} from '@/utils/totemPrintPapel'
import {
  allPagesRange,
  buildJobsPayload,
  formatHojasResumen,
  jobKeyFromArchivo,
  jobLabelCorto,
  normalizeCopias,
  quoteForJob,
  summarizeJobsTipoImpresion,
  syncTotemPrintJobs,
  togglePageInList,
  totalHojasSeleccionadas,
  type TotemPrintJobSpec
} from '@/utils/totemPrintJobs'
import {
  cargarPreciosUnitariosTotem,
  cotizarImpresionTotem,
  formatTotemPrintArs,
  formatTotemPrintArsShort,
  unitPriceForTone,
  type TotemPrintCatalogoPrecios,
  type TotemPrintQuote
} from '../services/totemPrintPricingService'
import TotemPrintPreviewMonitor from '../components/totem/TotemPrintPreviewMonitor'
import TotemPhotoEditor, {
  type TotemPhotoEditorResult,
  type TotemPhotoEditorTab
} from '../components/totem/TotemPhotoEditor'
import TotemMercadoPagoPayPanel from '../components/totem/TotemMercadoPagoPayPanel'
import type { TotemImpresionCheckoutDraft } from '../services/totemMpApi'
import { TotemKioskIcon } from '../components/totem/TotemKioskIcons'
import './TotemAutogestionImprimirPage.css'

const digitsOnly = (s: string) => String(s ?? '').replace(/\D/g, '')

/** Contacto del tótem (Administración → Configuraciones → Empresa). */
const totemEmail = () => valorConfig('empresa.email_totem', 'rubiamotors.ventas@gmail.com')
const waChatUrl = () => `https://wa.me/${valorConfig('empresa.whatsapp', '5492645488440').replace(/\D/g, '')}`

type Step = 'form' | 'pay' | 'done'
type FormStage = 'datos' | 'archivo' | 'opciones'
type OrigenArchivo = 'WhatsApp' | 'Drive' | 'Email' | 'Pendrive' | 'CelularQR'

const FORM_STAGES: { id: FormStage; n: number; label: string; hint: string }[] = [
  { id: 'datos', n: 1, label: 'Tus datos', hint: 'Nombre y contacto' },
  { id: 'archivo', n: 2, label: 'Archivo', hint: 'Subilo con el celular' },
  { id: 'opciones', n: 3, label: 'Imprimir', hint: 'Papel, color y copias' }
]

const PRINT_GUIDE: Record<
  FormStage,
  { title: string; cases: { label: string; text: string }[] }
> = {
  datos: {
    title: 'Guía · Tus datos',
    cases: [
      {
        label: 'Ya soy cliente',
        text: 'Escribí tu nombre. Cuando aparezca la lista, tocá tu ficha: DNI y teléfono se completan solos.'
      },
      {
        label: 'Primera vez / no aparezco',
        text: 'Completá Nombre, DNI/CUIT y Teléfono a mano. No hace falta estar registrado.'
      },
      {
        label: 'Me equivoqué de persona',
        text: 'Tocá «Borrar datos del cliente» y volvé a buscar o a escribir los tuyos.'
      }
    ]
  },
  archivo: {
    title: 'Guía · Archivo',
    cases: [
      {
        label: 'El archivo está en el celular',
        text: 'Abrí la cámara, escaneá el QR grande y subí el PDF o las fotos. La tablet se actualiza sola.'
      },
      {
        label: 'Quiero agregar otro archivo',
        text: 'Cuando ya haya uno recibido, tocá «Agregar más con otro QR» (hasta el máximo permitido).'
      },
      {
        label: 'Me equivoqué de archivo',
        text: 'Tocá «Quitar archivos y generar nuevo QR» y volvé a escanear.'
      },
      {
        label: 'Indicaciones especiales',
        text: 'En Descripción (opcional) anotá qué hojas van a color, B/N o qué no imprimir. Lo ve mostrador.'
      }
    ]
  },
  opciones: {
    title: 'Guía · Cómo imprimir',
    cases: [
      {
        label: 'Imprimir todo el archivo',
        text: 'Dejá las hojas marcadas en la vista previa y elegí formato, papel y color.'
      },
      {
        label: 'Solo algunas hojas',
        text: 'En la vista previa, tocá las hojas que no querés: se desmarcan y no se cobran.'
      },
      {
        label: 'Varias copias',
        text: 'En «Copias» elegí ×2, ×3… Multiplica las hojas seleccionadas del archivo activo.'
      },
      {
        label: 'Color o blanco y negro',
        text: '«Automático» detecta del PDF. Si preferís, forzá «Todo a color» o «Todo B/N».'
      }
    ]
  }
}

export default function TotemAutogestionImprimirPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('form')
  const [formStage, setFormStage] = useState<FormStage>('datos')
  const [error, setError] = useState<string | null>(null)

  const [clienteNombre, setClienteNombre] = useState('')
  const [clienteDni, setClienteDni] = useState('')
  const [clienteTelefono, setClienteTelefono] = useState('')
  const [cantidadHojas, setCantidadHojas] = useState(1)
  const [formatoImpresion, setFormatoImpresion] = useState<PrintFormat>('A4')
  const [tipoPapel, setTipoPapel] = useState<TotemPrintPapelId>(TOTEM_PRINT_PAPEL_DEFAULT)
  const [fazImpresion, setFazImpresion] = useState<TotemPrintFaz>('simple')
  const [modoColor, setModoColor] = useState<TotemPrintColorModo>('auto')
  const [printJobs, setPrintJobs] = useState<TotemPrintJobSpec[]>([])
  const [activeJobIndex, setActiveJobIndex] = useState(0)
  const [origenArchivo] = useState<OrigenArchivo>('CelularQR')
  const [archivoUrl, setArchivoUrl] = useState('')
  const [archivoNombre, setArchivoNombre] = useState('')
  const [descripcionImpresion, setDescripcionImpresion] = useState('')
  const [archivosCargados, setArchivosCargados] = useState<TotemArchivoItem[]>([])
  /** Versiones editadas (recorte / ajustes / RubiaAI) por URL del archivo original; son las que se imprimen. */
  const [ediciones, setEdiciones] = useState<Record<string, TotemArchivoItem>>({})
  const [editorFoto, setEditorFoto] = useState<{ index: number; tab: TotemPhotoEditorTab } | null>(null)
  const [printQuote, setPrintQuote] = useState<TotemPrintQuote | null>(null)
  const [printQuoteLoading, setPrintQuoteLoading] = useState(false)
  const [printQuoteError, setPrintQuoteError] = useState<string | null>(null)
  const [preciosLista1, setPreciosLista1] = useState<TotemPrintCatalogoPrecios | null>(null)

  const [nombreSugerencias, setNombreSugerencias] = useState<ClienteRecord[]>([])
  const [nombreLoading, setNombreLoading] = useState(false)
  const [nombreMenuOpen, setNombreMenuOpen] = useState(false)
  const [dniLoading, setDniLoading] = useState(false)
  const [clienteId, setClienteId] = useState<number | null>(null)

  const [pendriveArchivos, setPendriveArchivos] = useState<TotemArchivoItem[]>([])
  const [driveArchivos, setDriveArchivos] = useState<TotemArchivoItem[]>([])
  const [origenPulse, setOrigenPulse] = useState(false)

  const [qrUploadPageUrl, setQrUploadPageUrl] = useState<string | null>(null)
  const [qrLinkSrc, setQrLinkSrc] = useState<string | null>(null)
  const [qrSesionError, setQrSesionError] = useState<string | null>(null)
  const [qrSesionCompleta, setQrSesionCompleta] = useState(false)
  const [qrSessionNonce, setQrSessionNonce] = useState(0)

  const nombreWrapRef = useRef<HTMLDivElement>(null)
  const origenSectionRef = useRef<HTMLDivElement>(null)
  const pendriveInputRef = useRef<HTMLInputElement>(null)
  const pollRef = useRef<number | null>(null)
  const lastEmptyScrollAt = useRef(0)
  const hojasEditadasManualRef = useRef(false)
  const qrArchivosAcumuladosRef = useRef<TotemArchivoItem[]>([])
  const lastAnalysisRef = useRef<{
    pageCount: number
    colorDetection: PrintColorDetection
    colorPages: number
    bwPages: number
    pageCountsBySource: number[]
    previews: PrintPagePreview[]
  } | null>(null)

  const [hojasAutoDetectadas, setHojasAutoDetectadas] = useState(false)
  const [colorAutoDetectado, setColorAutoDetectado] = useState(false)

  const [result, setResult] = useState<{
    id: number
    numeroVenta?: string | null
    mpPaymentId?: string | null
    mpPreferenceId?: string | null
    valorTotal?: number | null
  } | null>(null)

  const [checkoutDraft, setCheckoutDraft] = useState<TotemImpresionCheckoutDraft | null>(null)

  const dniDigits = useMemo(() => digitsOnly(clienteDni), [clienteDni])

  const archivosOriginales = useMemo(() => {
    if (origenArchivo === 'Pendrive') return pendriveArchivos
    if (origenArchivo === 'CelularQR' && archivosCargados.length > 0) return archivosCargados
    if (origenArchivo === 'Drive') return driveArchivos
    return []
  }, [origenArchivo, pendriveArchivos, archivosCargados, driveArchivos])

  const conEdiciones = useCallback(
    (lista: TotemArchivoItem[]) => lista.map((a) => ediciones[a.url] ?? a),
    [ediciones]
  )

  const archivosActivos = useMemo(() => conEdiciones(archivosOriginales), [archivosOriginales, conEdiciones])

  const editedSourceIndexes = useMemo(
    () => archivosOriginales.flatMap((a, i) => (ediciones[a.url] ? [i] : [])),
    [archivosOriginales, ediciones]
  )

  const previewSources = useMemo(
    () => archivosActivos.map((a) => ({ source: a.url, name: a.nombre })),
    [archivosActivos]
  )

  const jobDefaults = useMemo(
    () => ({
      formato: formatoImpresion,
      papel: tipoPapel,
      faz: fazImpresion,
      modoColor
    }),
    [formatoImpresion, tipoPapel, fazImpresion, modoColor]
  )
  const jobDefaultsRef = useRef(jobDefaults)
  jobDefaultsRef.current = jobDefaults

  useEffect(() => {
    setPrintJobs((prev) => syncTotemPrintJobs(archivosActivos, prev, jobDefaultsRef.current))
    setActiveJobIndex((i) => (archivosActivos.length === 0 ? 0 : Math.min(i, archivosActivos.length - 1)))
  }, [archivosActivos])

  const activeJob = printJobs[activeJobIndex] ?? null

  useEffect(() => {
    if (!activeJob) return
    setFormatoImpresion(activeJob.formato)
    setTipoPapel(activeJob.papel)
    setFazImpresion(activeJob.faz)
    setModoColor(activeJob.modoColor)
    // Solo al cambiar de archivo activo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJob?.key])

  const patchActiveJob = useCallback(
    (patch: Partial<TotemPrintJobSpec>) => {
      setPrintJobs((prev) => {
        if (prev.length === 0) return prev
        const idx = Math.min(activeJobIndex, prev.length - 1)
        return prev.map((j, i) => (i === idx ? { ...j, ...patch } : j))
      })
    },
    [activeJobIndex]
  )

  const aplicarEdicionFoto = useCallback(
    async (index: number, result: TotemPhotoEditorResult) => {
      const original = archivosOriginales[index]
      const actual = archivosActivos[index]
      if (!original || !actual) throw new Error('No se encontró el archivo que estabas editando.')
      const nombreBase =
        original.nombre || (archivosOriginales.length === 1 ? archivoNombre.trim() : '') || actual.nombre || 'imagen'
      const up = await apiService.subirArchivoEditadoTotem(result.blob, nombreBase)
      if (!up.success || !up.data) {
        throw new Error(up.error || 'No se pudo guardar la foto editada. Probá de nuevo.')
      }
      const item: TotemArchivoItem = { url: up.data.url, nombre: up.data.nombre, bytes: up.data.bytes }
      // Conserva copias/papel/formato del archivo: el trabajo pasa a apuntar a la versión editada.
      setPrintJobs((prev) =>
        prev.map((j) =>
          j.url === actual.url
            ? { ...j, url: item.url, key: jobKeyFromArchivo(item, index), nombre: item.nombre }
            : j
        )
      )
      setEdiciones((prev) => ({ ...prev, [original.url]: item }))
      setEditorFoto(null)
    },
    [archivosOriginales, archivosActivos, archivoNombre]
  )

  const revertirEdicionFoto = useCallback(
    (index: number) => {
      const original = archivosOriginales[index]
      const actual = archivosActivos[index]
      if (!original || !actual) return
      setPrintJobs((prev) =>
        prev.map((j) =>
          j.url === actual.url
            ? {
                ...j,
                url: original.url,
                key: jobKeyFromArchivo(original, index),
                nombre: original.nombre || j.nombre
              }
            : j
        )
      )
      setEdiciones((prev) => {
        const next = { ...prev }
        delete next[original.url]
        return next
      })
    },
    [archivosOriginales, archivosActivos]
  )

  const hojasTotalesSeleccionadas = useMemo(() => totalHojasSeleccionadas(printJobs), [printJobs])

  useEffect(() => {
    if (printJobs.length > 0) {
      setCantidadHojas(Math.max(1, hojasTotalesSeleccionadas || 1))
    }
  }, [printJobs, hojasTotalesSeleccionadas])

  const tieneDatosCliente =
    clienteId != null ||
    clienteNombre.trim().length > 0 ||
    clienteDni.trim().length > 0 ||
    clienteTelefono.trim().length > 0

  const limpiarSeleccionArchivo = useCallback(() => {
    setError(null)
    if (pollRef.current != null) {
      window.clearInterval(pollRef.current)
      pollRef.current = null
    }
    setArchivosCargados([])
    setPendriveArchivos([])
    setDriveArchivos([])
    setEdiciones({})
    setEditorFoto(null)
    qrArchivosAcumuladosRef.current = []
    setArchivoNombre('')
    setQrSesionCompleta(false)
    setPrintJobs([])
    setActiveJobIndex(0)
    hojasEditadasManualRef.current = false
    setCantidadHojas(1)
    setModoColor('auto')
    setHojasAutoDetectadas(false)
    setColorAutoDetectado(false)
    lastAnalysisRef.current = null
    setPrintQuote(null)
    setPrintQuoteError(null)
    if (pendriveInputRef.current) pendriveInputRef.current.value = ''
    if (origenArchivo === 'Drive') {
      setArchivoUrl('')
    } else if (origenArchivo === 'CelularQR') {
      setQrSessionNonce((n) => n + 1)
    } else if (origenArchivo === 'Pendrive') {
      setArchivoUrl('')
    }
  }, [origenArchivo])

  const limpiarDatosCliente = useCallback(() => {
    setClienteId(null)
    setClienteNombre('')
    setClienteDni('')
    setClienteTelefono('')
    setNombreSugerencias([])
    setNombreMenuOpen(false)
  }, [])

  const applyArchivosFromManifest = useCallback((rawUrl: string, rawNombre?: string | null) => {
    const manifest = parseTotemArchivoManifest(rawUrl)
    if (manifest.files.length === 0) return
    setArchivoUrl(rawUrl)
    setArchivosCargados(manifest.files)
    setArchivoNombre(rawNombre?.trim() || summarizeTotemArchivoNombres(manifest.files))
  }, [])

  const colorQuote = useMemo(() => {
    if (printJobs.length > 0) {
      const tipo = summarizeJobsTipoImpresion(printJobs)
      let color_pages = 0
      let bw_pages = 0
      for (const job of printJobs) {
        const q = quoteForJob(job)
        color_pages += q.color_pages
        bw_pages += q.bw_pages
      }
      return { tipo_impresion: tipo, color_pages, bw_pages }
    }
    return resolveTotemPrintColorQuote({
      formato: formatoImpresion,
      modoColor,
      cantidadHojas,
      papel: tipoPapel,
      faz: fazImpresion,
      analysis: lastAnalysisRef.current
    })
  }, [
    printJobs,
    formatoImpresion,
    modoColor,
    cantidadHojas,
    tipoPapel,
    fazImpresion,
    colorAutoDetectado,
    hojasAutoDetectadas,
    hojasTotalesSeleccionadas
  ])

  const handlePrintAnalysis = useCallback(
    (data: {
      pageCount: number
      colorDetection: PrintColorDetection
      colorPages: number
      bwPages: number
      pageCountsBySource: number[]
      previews: PrintPagePreview[]
    }) => {
      lastAnalysisRef.current = data
      setPrintJobs((prev) =>
        prev.map((job, index) => {
          const filePages = data.pageCountsBySource[index] ?? job.pageCount
          const filePreviews = data.previews.filter((p) => p.sourceIndex === index)
          const colorPagesDetected = filePreviews.filter((p) => p.color === 'color').length
          const bwPagesDetected = filePreviews.filter((p) => p.color === 'bw').length
          const colorDetection: PrintColorDetection =
            colorPagesDetected > 0 && bwPagesDetected > 0
              ? 'mixed'
              : colorPagesDetected > 0
                ? 'color'
                : 'bw'
          const shouldInitPages = job.pageCount === 0 || job.hojasSeleccionadas.length === 0
          return {
            ...job,
            pageCount: Math.max(filePages, job.pageCount),
            colorDetection,
            colorPagesDetected,
            bwPagesDetected,
            hojasSeleccionadas: shouldInitPages
              ? allPagesRange(Math.max(filePages, 1))
              : job.hojasSeleccionadas.filter((p) => p <= Math.max(filePages, 1))
          }
        })
      )
      if (!hojasEditadasManualRef.current) {
        setCantidadHojas(Math.max(1, Math.min(999, data.pageCount)))
        setHojasAutoDetectadas(true)
      }
      setColorAutoDetectado(true)
    },
    []
  )

  useEffect(() => {
    hojasEditadasManualRef.current = false
    setHojasAutoDetectadas(false)
    setColorAutoDetectado(false)
    lastAnalysisRef.current = null
  }, [previewSources])

  useEffect(() => {
    if (step !== 'form' || preciosLista1) return
    let cancelled = false
    void (async () => {
      const r = await cargarPreciosUnitariosTotem()
      if (cancelled || !r.ok || !r.precios) return
      setPreciosLista1(r.precios)
    })()
    return () => {
      cancelled = true
    }
  }, [step, preciosLista1])

  /** Tono Lista 1 según modo (auto → según detección; mixto → color). */
  const lista1Tone = useMemo((): 'color' | 'bw' => {
    if (modoColor === 'bn') return 'bw'
    if (modoColor === 'color') return 'color'
    const t = colorQuote.tipo_impresion.toLowerCase()
    if (t.includes('blanco') || t.includes('negro') || t.includes('b/n')) return 'bw'
    return 'color'
  }, [modoColor, colorQuote.tipo_impresion])

  const unitActual = useMemo(() => {
    if (!preciosLista1) return null
    return unitPriceForTone(preciosLista1[formatoImpresion]?.[tipoPapel], lista1Tone)
  }, [preciosLista1, formatoImpresion, tipoPapel, lista1Tone])

  const withUnit = useCallback((label: string, unit: number | null | undefined) => {
    if (unit == null || !Number.isFinite(unit)) return label
    return `${label} — ${formatTotemPrintArsShort(unit)}`
  }, [])

  useEffect(() => {
    if (!colorQuote.tipo_impresion.trim() || (printJobs.length > 0 ? hojasTotalesSeleccionadas < 1 : cantidadHojas < 1)) {
      setPrintQuote(null)
      setPrintQuoteError(printJobs.length > 0 && hojasTotalesSeleccionadas < 1 ? 'Seleccioná al menos una hoja para imprimir.' : null)
      return
    }

    let cancelled = false
    setPrintQuoteLoading(true)
    setPrintQuoteError(null)

    const t = window.setTimeout(() => {
      void (async () => {
        if (printJobs.length > 0) {
          const activeJobs = printJobs.filter((j) => j.hojasSeleccionadas.length > 0)
          const items: TotemPrintQuote['items'] = []
          let total = 0
          for (const job of activeJobs) {
            const q = quoteForJob(job)
            const r = await cotizarImpresionTotem({
              formato: job.formato,
              tipo_impresion: q.tipo_impresion,
              cantidad_hojas: q.cantidad_hojas,
              color_pages: q.color_pages,
              bw_pages: q.bw_pages,
              papel: job.papel,
              faz: job.faz
            })
            if (cancelled) return
            if (!r.ok || !r.quote) {
              setPrintQuote(null)
              setPrintQuoteError(r.error || `No se pudo cotizar «${job.nombre}».`)
              setPrintQuoteLoading(false)
              return
            }
            for (const line of r.quote.items) {
              items.push({
                ...line,
                descripcion: `${job.nombre}: ${line.descripcion}`
              })
            }
            total += r.quote.total
          }
          if (cancelled) return
          setPrintQuote({ total, items, lista: 'lista_1' })
          setPrintQuoteError(null)
          setPrintQuoteLoading(false)
          return
        }

        const r = await cotizarImpresionTotem({
          formato: formatoImpresion,
          tipo_impresion: colorQuote.tipo_impresion,
          cantidad_hojas: cantidadHojas,
          color_pages: colorQuote.color_pages,
          bw_pages: colorQuote.bw_pages,
          papel: tipoPapel,
          faz: fazImpresion
        })
        if (cancelled) return
        setPrintQuoteLoading(false)
        if (!r.ok || !r.quote) {
          setPrintQuote(null)
          setPrintQuoteError(r.error || 'No se pudo calcular el precio.')
          return
        }
        setPrintQuote(r.quote)
        setPrintQuoteError(null)
      })()
    }, 320)

    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [
    printJobs,
    hojasTotalesSeleccionadas,
    formatoImpresion,
    tipoPapel,
    fazImpresion,
    modoColor,
    cantidadHojas,
    colorQuote,
    colorAutoDetectado,
    hojasAutoDetectadas
  ])

  useEffect(() => {
    if (step !== 'done') return
    const t = window.setTimeout(() => navigate('/totem/autogestion', { replace: true }), 60_000)
    return () => window.clearTimeout(t)
  }, [step, navigate])

  useEffect(() => {
    if (origenArchivo === 'WhatsApp') setArchivoUrl(waChatUrl())
    else if (origenArchivo === 'Email') {
      const subj = encodeURIComponent('Archivo para impresión (tótem autogestión)')
      setArchivoUrl(`mailto:${totemEmail()}?subject=${subj}`)
    } else if (origenArchivo === 'Drive') setArchivoUrl('')
    else if (origenArchivo === 'Pendrive') setArchivoUrl('')
    else if (origenArchivo === 'CelularQR') {
      setArchivoUrl('')
      setArchivosCargados([])
    }
  }, [origenArchivo])

  useEffect(() => {
    if (origenArchivo !== 'Pendrive') {
      setPendriveArchivos([])
      if (pendriveInputRef.current) pendriveInputRef.current.value = ''
    }
    if (origenArchivo !== 'Drive') {
      setDriveArchivos([])
    }
    if (origenArchivo !== 'CelularQR') {
      qrArchivosAcumuladosRef.current = []
    }
  }, [origenArchivo])

  useEffect(() => {
    if (origenArchivo !== 'CelularQR') {
      if (pollRef.current != null) {
        window.clearInterval(pollRef.current)
        pollRef.current = null
      }
      setQrUploadPageUrl(null)
      setQrLinkSrc(null)
      setQrSesionError(null)
      return
    }

    let cancelled = false
    setQrSesionError(null)
    setQrUploadPageUrl(null)
    setQrLinkSrc(null)
    // No vaciar archivos ya recibidos: permite “agregar más” con un QR nuevo.
    setArchivoUrl('')
    setQrSesionCompleta(false)

    void (async () => {
      const r = await apiService.crearSesionQrUploadTotem()
      if (cancelled) return
      if (!r.success || !r.data?.session_id) {
        setQrSesionError(r.error || 'No se pudo crear la sesión. ¿Está aplicada la migración del tótem QR?')
        return
      }
      const id = r.data.session_id
      const url = `${window.location.origin}/totem/subir-archivo/${id}`
      setQrUploadPageUrl(url)

      pollRef.current = window.setInterval(() => {
        void (async () => {
          const s = await apiService.obtenerSesionQrUploadTotem(id)
          if (!s.success || !s.data) return
          const d = s.data
          if (d.ok === false) return

          if (d.estado === 'completada' && d.archivo_url) {
            const nuevos = parseTotemArchivoManifest(String(d.archivo_url)).files
            const prev = qrArchivosAcumuladosRef.current
            const merged = [...prev]
            for (const f of nuevos) {
              if (!merged.some((x) => x.url === f.url)) merged.push(f)
            }
            if (merged.length > TOTEM_PRINT_MAX_FILES) {
              setError(`Máximo ${TOTEM_PRINT_MAX_FILES} archivos. Se guardaron los primeros.`)
              merged.splice(TOTEM_PRINT_MAX_FILES)
            }
            qrArchivosAcumuladosRef.current = merged
            setArchivosCargados(merged)
            setArchivoUrl(buildTotemArchivoManifest(merged))
            setArchivoNombre(
              d.archivo_nombre?.trim() && prev.length === 0
                ? String(d.archivo_nombre)
                : summarizeTotemArchivoNombres(merged)
            )
            setQrSesionCompleta(true)
            if (pollRef.current != null) {
              window.clearInterval(pollRef.current)
              pollRef.current = null
            }
          } else if (d.archivos && d.archivos.length > 0 && d.archivo_url) {
            applyArchivosFromManifest(String(d.archivo_url), d.archivo_nombre)
          }
        })()
      }, 2200)
    })()

    return () => {
      cancelled = true
      if (pollRef.current != null) {
        window.clearInterval(pollRef.current)
        pollRef.current = null
      }
    }
  }, [origenArchivo, applyArchivosFromManifest, qrSessionNonce])

  useEffect(() => {
    if (!qrUploadPageUrl) {
      setQrLinkSrc(null)
      return
    }
    let cancelled = false
    void import('qrcode').then((QR) => {
      QR.default
        .toDataURL(qrUploadPageUrl, {
          margin: 1,
          width: 240,
          color: { dark: '#0c1222', light: '#ffffff' }
        })
        .then((src) => {
          if (!cancelled) setQrLinkSrc(src)
        })
        .catch(() => {
          if (!cancelled) setQrLinkSrc(null)
        })
    })
    return () => {
      cancelled = true
    }
  }, [qrUploadPageUrl])

  const applyClienteDetectado = useCallback((c: ClienteRecord) => {
    const nom = [c.nombre, c.apellido].filter(Boolean).join(' ').trim()
    setClienteId(c.id)
    if (nom) setClienteNombre(nom)
    const dni = digitsOnly(c.dni_cuit || '')
    if (dni) setClienteDni(dni)
    const tel = String(c.telefono ?? '').trim()
    if (tel) setClienteTelefono(tel)
    setNombreSugerencias([])
    setNombreMenuOpen(false)
  }, [])

  const pickCliente = useCallback(
    (c: ClienteRecord) => {
      applyClienteDetectado(c)
    },
    [applyClienteDetectado]
  )

  useEffect(() => {
    let cancelled = false
    const q = clienteNombre.trim()
    if (q.length < 3) {
      setNombreSugerencias([])
      setNombreLoading(false)
      setNombreMenuOpen(false)
      return
    }

    setNombreLoading(true)
    const t = window.setTimeout(() => {
      void (async () => {
        const res = await apiService.buscarClientes(q)
        if (cancelled) return
        setNombreLoading(false)
        if (!res.success || !res.data) {
          setNombreSugerencias([])
          setNombreMenuOpen(false)
          return
        }

        const lista = res.data
        const unico = lista.length === 1 ? lista[0]! : null
        if (unico) {
          const linea = [unico.nombre, unico.apellido].filter(Boolean).join(' ').trim()
          const dniUnico = digitsOnly(unico.dni_cuit ?? '')
          const coincideDni = dniDigits.length >= 7 && dniUnico === dniDigits
          const coincideNombre = linea.toLowerCase() === q.toLowerCase()
          if (coincideDni || coincideNombre) {
            applyClienteDetectado(unico)
            return
          }
        }

        setNombreSugerencias(lista)
        setNombreMenuOpen(lista.length > 0)

        // Solo en paso archivo tiene sentido pulsar el bloque QR; en «Tus datos» no hay origen.
        if (lista.length === 0 && formStage === 'archivo' && origenSectionRef.current) {
          const now = Date.now()
          if (now - lastEmptyScrollAt.current > 5000) {
            lastEmptyScrollAt.current = now
            requestAnimationFrame(() => {
              origenSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              setOrigenPulse(true)
              window.setTimeout(() => setOrigenPulse(false), 1600)
            })
          }
        }
      })()
    }, 380)

    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [clienteNombre, dniDigits, applyClienteDetectado, formStage])

  useEffect(() => {
    if (dniDigits.length < 7) {
      setDniLoading(false)
      if (dniDigits.length === 0) setClienteId(null)
      return
    }

    let cancelled = false
    setDniLoading(true)
    const t = window.setTimeout(() => {
      void (async () => {
        const res = await apiService.buscarClientes(dniDigits)
        if (cancelled) return
        setDniLoading(false)
        if (!res.success || !res.data) {
          setClienteId(null)
          return
        }
        const match = res.data.find((c) => digitsOnly(c.dni_cuit ?? '') === dniDigits)
        if (match) {
          applyClienteDetectado(match)
          return
        }
        setClienteId(null)
      })()
    }, 420)

    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [dniDigits, applyClienteDetectado])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      const el = nombreWrapRef.current
      if (!el?.contains(e.target as Node)) setNombreMenuOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const canSend = () => {
    if (!clienteNombre.trim()) return 'Ingresá tu nombre.'
    if (!dniDigits || dniDigits.length < 7) return 'Ingresá un DNI/CUIT válido.'
    if (!clienteTelefono.trim()) return 'Ingresá un teléfono.'
    if (!Number.isFinite(cantidadHojas) || cantidadHojas < 1) return 'Cantidad de hojas inválida.'
    if (printJobs.length > 0 && hojasTotalesSeleccionadas < 1) {
      return 'Seleccioná al menos una hoja para imprimir en el monitor.'
    }
    if (printQuoteLoading) return 'Calculando precio de Lista 1…'
    if (!printQuote || printQuote.total < 1) {
      return printQuoteError || 'Esperá el cálculo del precio según Lista 1.'
    }
    if (!colorQuote.tipo_impresion.trim()) return 'Indicá el tipo de impresión (color o B/N).'
    if (!origenArchivo) return 'Elegí origen del archivo.'
    if (!archivoNombre.trim()) return 'Ingresá el nombre del archivo.'

    if (origenArchivo === 'Drive') {
      const u = archivoUrl.trim()
      if (driveArchivos.length === 0 && !u.startsWith('http')) {
        return 'Agregá al menos un link de Drive.'
      }
    }
    if (origenArchivo === 'Pendrive') {
      if (pendriveArchivos.length === 0) return 'Seleccioná uno o más archivos desde tu PC.'
    }
    if (origenArchivo === 'CelularQR') {
      if (!qrSesionCompleta || archivosCargados.length === 0) {
        return 'Escaneá el QR con el celular y subí el archivo para continuar.'
      }
    }
    if (origenArchivo === 'WhatsApp' || origenArchivo === 'Email') {
      return 'Para pagar con Mercado Pago en el tótem, subí el archivo por celular (QR) o desde esta PC.'
    }
    if (origenArchivo === 'Drive') {
      return 'Para pagar con Mercado Pago en el tótem, subí el archivo por celular (QR) o desde esta PC.'
    }
    return null
  }

  const canAvanzarDatos = () => {
    if (!clienteNombre.trim()) return 'Ingresá tu nombre.'
    if (!dniDigits || dniDigits.length < 7) return 'Ingresá un DNI/CUIT válido.'
    if (!clienteTelefono.trim()) return 'Ingresá un teléfono.'
    return null
  }

  const canAvanzarArchivo = () => {
    if (!qrSesionCompleta || archivosCargados.length === 0) {
      return 'Escaneá el QR con el celular y subí el archivo.'
    }
    return null
  }

  const irEtapaAnterior = () => {
    setError(null)
    if (step === 'done') {
      navigate('/totem/consulta-cliente')
      return
    }
    if (step === 'pay') {
      setStep('form')
      setCheckoutDraft(null)
      setFormStage('opciones')
      return
    }
    if (formStage === 'archivo') setFormStage('datos')
    else if (formStage === 'opciones') setFormStage('archivo')
    else navigate('/totem/consulta-cliente')
  }

  const irEtapaSiguiente = () => {
    setError(null)
    if (formStage === 'datos') {
      const v = canAvanzarDatos()
      if (v) {
        setError(v)
        return
      }
      setFormStage('archivo')
      return
    }
    if (formStage === 'archivo') {
      const v = canAvanzarArchivo()
      if (v) {
        setError(v)
        return
      }
      setFormStage('opciones')
    }
  }

  const etapaActiva: FormStage | 'pay' | 'done' =
    step === 'pay' || step === 'done' ? step : formStage

  const buildCheckoutDraft = (): TotemImpresionCheckoutDraft | null => {
    let urlFinal = archivoUrl.trim()
    let nombreFinal = archivoNombre.trim()

    if (origenArchivo === 'Pendrive') {
      urlFinal = buildTotemArchivoManifest(conEdiciones(pendriveArchivos))
      nombreFinal = summarizeTotemArchivoNombres(conEdiciones(pendriveArchivos))
    } else if (origenArchivo === 'CelularQR') {
      urlFinal = buildTotemArchivoManifest(conEdiciones(archivosCargados))
      nombreFinal = summarizeTotemArchivoNombres(conEdiciones(archivosCargados))
    } else if (origenArchivo === 'Drive') {
      urlFinal = buildTotemArchivoManifest(conEdiciones(driveArchivos))
      nombreFinal = summarizeTotemArchivoNombres(conEdiciones(driveArchivos))
    }

    if (!urlFinal) return null

    const notas = descripcionImpresion.trim()
    const tipoBase = colorQuote.tipo_impresion.trim()
    const tipoConNotas = notas ? `${tipoBase} | Notas: ${notas}` : tipoBase
    const jobsPayload = printJobs.length > 0 ? buildJobsPayload(printJobs) : undefined
    const primaryJob = jobsPayload?.[0]

    return {
      cliente_nombre: clienteNombre.trim(),
      cliente_dni: dniDigits,
      cliente_telefono: clienteTelefono.trim(),
      cantidad_hojas: Math.max(1, Math.floor(hojasTotalesSeleccionadas || cantidadHojas)),
      tipo_impresion: tipoConNotas,
      origen_archivo: origenArchivo === 'CelularQR' ? 'Celular (QR)' : origenArchivo,
      archivo_url: urlFinal,
      archivo_nombre: nombreFinal,
      valor_total: printQuote?.total ?? 0,
      formato_impresion: primaryJob?.formato || formatoImpresion,
      papel_impresion: primaryJob?.papel || tipoPapel,
      faz_impresion: primaryJob?.faz || fazImpresion,
      modo_color: primaryJob?.modo_color || modoColor,
      color_pages: colorQuote.color_pages,
      bw_pages: colorQuote.bw_pages,
      descripcion: notas || undefined,
      jobs: jobsPayload
    }
  }

  const handlePay = () => {
    setError(null)
    const v = canSend()
    if (v) {
      setError(v)
      return
    }
    const draft = buildCheckoutDraft()
    if (!draft) {
      setError('No se pudo preparar el archivo para el pago.')
      return
    }
    setCheckoutDraft(draft)
    setStep('pay')
  }

  return (
      <div className="totem-print-page totem-print-page--tablet">
        <header className="totem-print-header">
          <button type="button" className="totem-print-back" onClick={irEtapaAnterior}>
            {formStage === 'datos' && step === 'form' ? '← Inicio' : '← Atrás'}
          </button>
          <ol className="totem-print-steps" aria-label="Pasos para imprimir">
            {FORM_STAGES.map((s) => {
              const done =
                etapaActiva === 'pay' ||
                etapaActiva === 'done' ||
                FORM_STAGES.findIndex((x) => x.id === formStage) > FORM_STAGES.findIndex((x) => x.id === s.id)
              const current = etapaActiva === s.id
              return (
                <li
                  key={s.id}
                  className={`totem-print-step totem-print-step--${s.id}${current ? ' is-current' : ''}${done ? ' is-done' : ''}`}
                >
                  <span className="totem-print-step__n">{done && !current ? '✓' : s.n}</span>
                  <span className="totem-print-step__copy">
                    <strong>{s.label}</strong>
                    <small>{s.hint}</small>
                  </span>
                </li>
              )
            })}
            <li className={`totem-print-step totem-print-step--pay${etapaActiva === 'pay' || etapaActiva === 'done' ? ' is-current is-done' : ''}`}>
              <span className="totem-print-step__n">{etapaActiva === 'done' ? '✓' : 4}</span>
              <span className="totem-print-step__copy">
                <strong>Pagar</strong>
                <small>Mercado Pago</small>
              </span>
            </li>
          </ol>
        </header>

        <main className="totem-print-main">
          {step === 'form' && (
            <section className="totem-print-card">
              <div
                className={`totem-print-body${
                  formStage === 'opciones' ? ' totem-print-body--split' : ' totem-print-body--stack'
                }`}
              >
                {formStage !== 'opciones' && formStage !== 'datos' ? (
                  <div
                    className={`totem-print-guideAside totem-print-guideAside--banner totem-print-guideAside--${formStage}`}
                    aria-label={PRINT_GUIDE[formStage].title}
                  >
                    <div className="totem-print-guideAside__head">
                      <p className="totem-print-guideAside__eyebrow">Instructivo</p>
                      <h2 className="totem-print-guideAside__title">{PRINT_GUIDE[formStage].title}</h2>
                    </div>
                    <ol className="totem-print-guideList totem-print-guideList--row">
                      {PRINT_GUIDE[formStage].cases.map((c, i) => (
                        <li key={c.label} className="totem-print-guideCase">
                          <span className="totem-print-guideCase__n" aria-hidden>
                            {i + 1}
                          </span>
                          <div className="totem-print-guideCase__body">
                            <strong className="totem-print-guideCase__label">{c.label}</strong>
                            <p className="totem-print-guideCase__text">{c.text}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}

                {formStage === 'datos' ? (
                <div className="totem-print-datosPanel">
                  <header className="totem-print-datosPanel__head">
                    <p className="totem-print-datosPanel__kicker">Paso 1</p>
                    <h3 className="totem-print-datosPanel__title">Tus datos</h3>
                    <p className="totem-print-datosPanel__hint">
                      Escribí tu nombre. Si ya sos cliente, completamos DNI y teléfono.
                    </p>
                  </header>

                  <label className="totem-print-datosNombre">
                    <span className="totem-print-datosNombre__label">Nombre y apellido</span>
                    <div className="totem-print-nombreWrap" ref={nombreWrapRef}>
                      <input
                        value={clienteNombre}
                        onChange={(e) => {
                          setClienteNombre(e.target.value)
                          setClienteId(null)
                        }}
                        onFocus={() => {
                          if (nombreSugerencias.length > 0) setNombreMenuOpen(true)
                        }}
                        autoComplete="off"
                        placeholder="Ej: Ana Pérez"
                        className={clienteId != null ? 'totem-print-input--matched' : undefined}
                      />
                      {nombreLoading && clienteNombre.trim().length >= 3 && (
                        <div className="totem-print-nombreHint">Buscando en el sistema…</div>
                      )}
                      {nombreMenuOpen && nombreSugerencias.length > 0 && (
                        <ul className="totem-print-suggest" role="listbox">
                          {nombreSugerencias.map((c) => {
                            const line = [c.nombre, c.apellido].filter(Boolean).join(' ').trim()
                            const extra = [c.dni_cuit, c.telefono].filter(Boolean).join(' · ')
                            return (
                              <li key={c.id}>
                                <button
                                  type="button"
                                  className="totem-print-suggestBtn"
                                  onClick={() => pickCliente(c)}
                                >
                                  <span className="totem-print-suggestTitle">{line || c.nombre}</span>
                                  {extra ? <span className="totem-print-suggestMeta">{extra}</span> : null}
                                </button>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  </label>

                  <div className="totem-print-datosRow">
                    <label>
                      DNI / CUIT
                      <input
                        inputMode="numeric"
                        value={clienteDni}
                        onChange={(e) => setClienteDni(e.target.value)}
                        placeholder="Solo números"
                        className={clienteId != null ? 'totem-print-input--matched' : undefined}
                      />
                      {dniLoading && dniDigits.length >= 7 && (
                        <span className="totem-print-hojasHint">Buscando cliente por DNI…</span>
                      )}
                    </label>
                    <label>
                      Teléfono
                      <input
                        inputMode="tel"
                        value={clienteTelefono}
                        onChange={(e) => {
                          setClienteTelefono(e.target.value)
                          setClienteId(null)
                        }}
                        placeholder="Ej: 264…"
                        className={clienteId != null ? 'totem-print-input--matched' : undefined}
                      />
                    </label>
                  </div>

                  {(clienteId != null || tieneDatosCliente) && (
                    <div className="totem-print-datosFoot">
                      {clienteId != null ? (
                        <div className="totem-print-clienteOk" role="status">
                          <span className="totem-print-clienteOk__icon" aria-hidden>
                            <TotemKioskIcon name="check" size="strip" />
                          </span>
                          <span>
                            <strong>Cliente registrado</strong> — DNI y teléfono listos.
                          </span>
                        </div>
                      ) : (
                        <span className="totem-print-datosFoot__spacer" />
                      )}
                      {tieneDatosCliente ? (
                        <button type="button" className="totem-print-clearBtn" onClick={limpiarDatosCliente}>
                          Borrar datos
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
                ) : (
                <div className="totem-print-grid">
                {formStage === 'opciones' && (
                <>
                <p className="totem-print-span2 totem-print-stageLead totem-print-stageLead--opciones">
                  <strong>Paso 3 · Cómo imprimir</strong>
                  Elegí papel, color y copias. Tocá las hojas en la vista previa si no querés imprimir todo.
                </p>
                <label>
                  Cantidad de hojas
                  <input
                    inputMode="numeric"
                    value={String(printJobs.length > 0 ? hojasTotalesSeleccionadas : cantidadHojas)}
                    readOnly={printJobs.length > 0}
                    onChange={(e) => {
                      if (printJobs.length > 0) return
                      hojasEditadasManualRef.current = true
                      setHojasAutoDetectadas(false)
                      setCantidadHojas(Math.max(1, Math.min(999, Number(e.target.value || '1'))))
                    }}
                  />
                  {printJobs.length > 0 ? (
                    <span className="totem-print-hojasHint">
                      Se calcula con las hojas marcadas × copias
                      {activeJob
                        ? ` · ${activeJob.nombre}: ${formatHojasResumen(
                            activeJob.hojasSeleccionadas,
                            activeJob.pageCount,
                            activeJob.copias
                          )}`
                        : ''}
                    </span>
                  ) : (
                    hojasAutoDetectadas && (
                      <span className="totem-print-hojasHint">Detectado automáticamente del archivo</span>
                    )
                  )}
                </label>
                {printJobs.length > 0 && (
                  <label>
                    Copias
                    <select
                      value={String(normalizeCopias(activeJob?.copias ?? 1))}
                      onChange={(e) => {
                        const v = normalizeCopias(e.target.value)
                        patchActiveJob({ copias: v })
                        hojasEditadasManualRef.current = true
                      }}
                      aria-label="Multiplicar hojas (copias)"
                      disabled={!activeJob}
                    >
                      {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          ×{n}
                          {n === 1 ? ' (una vez)' : ''}
                        </option>
                      ))}
                    </select>
                    <span className="totem-print-hojasHint">
                      Multiplica las hojas elegidas del archivo activo (ej. 3 hojas ×2 = 6).
                    </span>
                  </label>
                )}
                {printJobs.length > 1 && (
                  <div className="totem-print-span2 totem-print-jobTabs">
                    <span className="totem-print-jobTabs-label">Opciones por archivo</span>
                    <div className="totem-print-jobTabs-row">
                      {printJobs.map((job, i) => (
                        <button
                          key={job.key}
                          type="button"
                          className={`totem-print-jobTab${i === activeJobIndex ? ' is-active' : ''}`}
                          onClick={() => setActiveJobIndex(i)}
                        >
                          {job.nombre || `Archivo ${i + 1}`}
                        </button>
                      ))}
                    </div>
                    {activeJob && (
                      <span className="totem-print-hojasHint">{jobLabelCorto(activeJob)}</span>
                    )}
                  </div>
                )}
                <label>
                  Formato
                  <select
                    value={formatoImpresion}
                    onChange={(e) => {
                      const v = e.target.value as PrintFormat
                      setFormatoImpresion(v)
                      patchActiveJob({ formato: v })
                    }}
                  >
                    {(['A4', 'A3', 'A3E'] as PrintFormat[]).map((f) => {
                      const label =
                        f === 'A3E' ? 'A3 extendido (32×45 cm)' : f
                      const unit = unitPriceForTone(preciosLista1?.[f]?.[tipoPapel], lista1Tone)
                      return (
                        <option key={f} value={f}>
                          {withUnit(label, unit)}
                        </option>
                      )
                    })}
                  </select>
                </label>
                <label className="totem-print-span2">
                  Caras
                  <select
                    value={fazImpresion}
                    onChange={(e) => {
                      const v = e.target.value === 'doble' ? 'doble' : 'simple'
                      setFazImpresion(v)
                      patchActiveJob({ faz: v })
                    }}
                    aria-label="Simple faz o doble faz"
                  >
                    <option value="simple">{withUnit('Simple faz', unitActual)}</option>
                    <option value="doble">
                      {withUnit(
                        'Doble faz',
                        unitActual != null ? unitActual * 2 : null
                      )}
                    </option>
                  </select>
                  {fazImpresion === 'doble' && (
                    <span className="totem-print-hojasHint">
                      Doble faz: se cobran 2 caras por hoja (Lista 1).
                    </span>
                  )}
                </label>
                <label className="totem-print-span2">
                  Tipo de papel
                  <select
                    value={tipoPapel}
                    onChange={(e) => {
                      const v = e.target.value
                      if (isTotemPrintPapelId(v)) {
                        setTipoPapel(v)
                        patchActiveJob({ papel: v })
                      }
                    }}
                    aria-label="Tipo de papel"
                  >
                    {gruposTotemPrintPapel().map(({ group, options }) => (
                      <optgroup key={group} label={group}>
                        {options.map((o) => {
                          const entry = preciosLista1?.[formatoImpresion]?.[o.id]
                          let unit: number | null = null
                          if (entry?.unico) {
                            unit = entry.color
                          } else if (lista1Tone === 'bw') {
                            unit = entry?.bw ?? null
                          } else {
                            unit = entry?.color ?? null
                          }
                          return (
                            <option key={o.id} value={o.id}>
                              {withUnit(o.label, unit)}
                            </option>
                          )
                        })}
                      </optgroup>
                    ))}
                  </select>
                  {(tipoPapel === 'obra_240' || tipoPapel.startsWith('adh_') || tipoPapel.startsWith('esp_')) && (
                    <span className="totem-print-hojasHint">
                      {tipoPapel === 'obra_240'
                        ? 'Precio Lista 1: Obra 120–180 g (no hay ítem 240 g).'
                        : tipoPapel.startsWith('adh_')
                          ? 'Precio Lista 1: Papel adhesivo del formato elegido.'
                          : 'Precio Lista 1: Papel especial del formato (texturado / metalizado / perlado).'}
                    </span>
                  )}
                </label>
                <label className="totem-print-span2">
                  Color / blanco y negro
                  <select
                    value={modoColor}
                    onChange={(e) => {
                      const v = e.target.value as TotemPrintColorModo
                      setModoColor(v)
                      patchActiveJob({ modoColor: v })
                    }}
                    aria-label="Modo de color"
                  >
                    {(() => {
                      const entry = preciosLista1?.[formatoImpresion]?.[tipoPapel]
                      const colorU = entry?.color ?? null
                      const bwU = entry?.bw ?? null
                      const autoU = lista1Tone === 'bw' ? bwU : colorU
                      return (
                        <>
                          <option value="auto">{withUnit('Automático (del archivo)', autoU)}</option>
                          <option value="color">{withUnit('Todo a color', colorU)}</option>
                          <option value="bn">{withUnit('Todo blanco y negro', bwU)}</option>
                        </>
                      )
                    })()}
                  </select>
                  {modoColor === 'auto' && colorAutoDetectado && (
                    <span className="totem-print-hojasHint">Detectado: {colorQuote.tipo_impresion}</span>
                  )}
                  {modoColor === 'color' && (
                    <span className="totem-print-hojasHint">
                      Se cobrarán las {printJobs.length > 0 ? hojasTotalesSeleccionadas : cantidadHojas} hoja(s) como
                      color (Lista 1).
                    </span>
                  )}
                  {modoColor === 'bn' && (
                    <span className="totem-print-hojasHint">
                      Se cobrarán las {printJobs.length > 0 ? hojasTotalesSeleccionadas : cantidadHojas} hoja(s) como
                      blanco y negro (Lista 1).
                    </span>
                  )}
                </label>
                </>
                )}
                {formStage === 'archivo' && (
                <>
                <p className="totem-print-span2 totem-print-stageLead totem-print-stageLead--archivo">
                  <strong>Paso 2 · Escaneá el QR</strong>
                  Abrí la cámara del celular y subí el PDF o las fotos.
                </p>
                <div
                  className={`totem-print-span2 totem-print-origenBlock totem-print-origenBlock--qrOnly ${origenPulse ? 'totem-print-origenBlock--pulse' : ''}`}
                  ref={origenSectionRef}
                >
                    <div className="totem-print-origenPanel totem-print-origenPanel--qr">
                      {qrSesionError ? (
                        <p className="totem-print-qrError">{qrSesionError}</p>
                      ) : (
                        <div className="totem-print-waRow">
                          {qrLinkSrc ? (
                            <img className="totem-print-qr" src={qrLinkSrc} alt="Código QR para subir archivo desde el celular" width={280} height={280} />
                          ) : (
                            <div className="totem-print-qrFallback">Generando código…</div>
                          )}
                          <div className="totem-print-waAside">
                            <span className="totem-print-qrBadge">Celular</span>
                            <p className="totem-print-origenLead">
                              1. Abrí la cámara · 2. Escaneá · 3. Subí el archivo. La tablet se actualiza sola.
                            </p>
                            {qrSesionCompleta && archivosCargados.length > 0 ? (
                              <>
                                <ul className="totem-print-fileList">
                                  {archivosCargados.map((f, i) => (
                                    <li key={`${f.url}-${i}`}>
                                      <span className="totem-print-fileList__name">{f.nombre || `Archivo ${i + 1}`}</span>
                                    </li>
                                  ))}
                                </ul>
                                <p className="totem-print-fileOk">
                                  {archivosCargados.length} archivo(s) recibido(s) desde el celular.
                                </p>
                              </>
                            ) : archivosCargados.length > 0 ? (
                              <p className="totem-print-waHint">Recibiendo archivos… confirmá en el celular.</p>
                            ) : (
                              <p className="totem-print-waHint">Esperando subida… no hace falta tocar nada más.</p>
                            )}
                            {qrUploadPageUrl && (
                              <a className="totem-print-waLink totem-print-waLink--ghost" href={qrUploadPageUrl} target="_blank" rel="noopener noreferrer">
                                Abrir enlace en este equipo
                              </a>
                            )}
                            {qrSesionCompleta && archivosCargados.length > 0 && archivosCargados.length < TOTEM_PRINT_MAX_FILES && (
                              <button
                                type="button"
                                className="totem-print-addFileBtn totem-print-addFileBtn--block"
                                onClick={() => {
                                  setError(null)
                                  setQrSesionCompleta(false)
                                  setQrSessionNonce((n) => n + 1)
                                }}
                              >
                                + Agregar más con otro QR ({archivosCargados.length}/{TOTEM_PRINT_MAX_FILES})
                              </button>
                            )}
                            {(archivosCargados.length > 0 || qrSesionCompleta) && (
                              <button
                                type="button"
                                className="totem-print-clearBtn totem-print-clearBtn--block"
                                onClick={limpiarSeleccionArchivo}
                              >
                                Quitar archivos y generar nuevo QR
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                </div>

                <label className="totem-print-span2">
                  Nombre del archivo
                  <input value={archivoNombre} onChange={(e) => setArchivoNombre(e.target.value)} placeholder="Ej: cartel_frente.pdf" />
                </label>
                <label className="totem-print-span2">
                  Descripción / indicaciones
                  <textarea
                    className="totem-print-desc"
                    value={descripcionImpresion}
                    onChange={(e) => setDescripcionImpresion(e.target.value.slice(0, 500))}
                    rows={3}
                    placeholder="Ej: hoja 1 a color, hojas 2 a 5 en blanco y negro. Imprimir solo el frente…"
                    maxLength={500}
                  />
                  <span className="totem-print-hojasHint">
                    Opcional. Lo ve mostrador (ej. qué hojas van a color o B/N). {descripcionImpresion.length}/500
                  </span>
                </label>
                </>
                )}
                {formStage === 'opciones' && (
                <>
                <label className="totem-print-span2 totem-print-readonlyField">
                  Valor a cobrar (Lista 1)
                  <div className="totem-print-priceTotal" aria-live="polite">
                    {printQuoteLoading
                      ? 'Calculando…'
                      : printQuote
                        ? formatTotemPrintArs(printQuote.total)
                        : '—'}
                  </div>
                  {printQuote?.items.map((item, idx) => (
                    <div key={`${item.codigo || item.descripcion}-${idx}`} className="totem-print-priceLine">
                      {item.cantidad} × {item.descripcion}: {formatTotemPrintArs(item.subtotal)}
                    </div>
                  ))}
                  {printQuoteError && !printQuoteLoading && (
                    <span className="totem-print-qrError">{printQuoteError}</span>
                  )}
                </label>
                </>
                )}
              </div>
                )}

              {formStage === 'opciones' ? (
                <aside className="totem-print-sideCol">
                  <div
                    className="totem-print-guideAside totem-print-guideAside--opciones totem-print-guideAside--compact"
                    aria-label={PRINT_GUIDE.opciones.title}
                  >
                    <p className="totem-print-guideAside__eyebrow">Instructivo</p>
                    <h2 className="totem-print-guideAside__title">{PRINT_GUIDE.opciones.title}</h2>
                    <ol className="totem-print-guideList">
                      {PRINT_GUIDE.opciones.cases.map((c, i) => (
                        <li key={c.label} className="totem-print-guideCase">
                          <span className="totem-print-guideCase__n" aria-hidden>
                            {i + 1}
                          </span>
                          <div className="totem-print-guideCase__body">
                            <strong className="totem-print-guideCase__label">{c.label}</strong>
                            <p className="totem-print-guideCase__text">{c.text}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="totem-print-previewAside">
                    <TotemPrintPreviewMonitor
                      sources={previewSources}
                      formatoImpresion={formatoImpresion}
                      modoColor={modoColor}
                      tipoPapel={tipoPapel}
                      fazImpresion={fazImpresion}
                      activeSourceIndex={activeJobIndex}
                      onActiveSourceChange={setActiveJobIndex}
                      selectedPages={activeJob?.hojasSeleccionadas}
                      pageCountForActive={activeJob?.pageCount}
                      copias={activeJob?.copias ?? 1}
                      onEditImage={(sourceIndex, tab) => setEditorFoto({ index: sourceIndex, tab })}
                      editedSourceIndexes={editedSourceIndexes}
                      onRevertEdit={revertirEdicionFoto}
                      onTogglePage={(sourceIndex, pageInSource) => {
                        setPrintJobs((prev) =>
                          prev.map((j, i) =>
                            i === sourceIndex
                              ? {
                                  ...j,
                                  hojasSeleccionadas: togglePageInList(j.hojasSeleccionadas, pageInSource)
                                }
                              : j
                          )
                        )
                        hojasEditadasManualRef.current = true
                      }}
                      onSelectAllPages={(sourceIndex) => {
                        setPrintJobs((prev) =>
                          prev.map((j, i) =>
                            i === sourceIndex
                              ? { ...j, hojasSeleccionadas: allPagesRange(Math.max(1, j.pageCount)) }
                              : j
                          )
                        )
                        hojasEditadasManualRef.current = true
                      }}
                      onClearPages={(sourceIndex) => {
                        setPrintJobs((prev) =>
                          prev.map((j, i) => (i === sourceIndex ? { ...j, hojasSeleccionadas: [] } : j))
                        )
                        hojasEditadasManualRef.current = true
                      }}
                      onAnalysis={handlePrintAnalysis}
                    />
                  </div>
                </aside>
              ) : null}
              </div>

              {error && <div className="totem-print-error">{error}</div>}

              <div className="totem-print-actions totem-print-actions--tablet">
                <button type="button" className="totem-print-secondary" onClick={irEtapaAnterior}>
                  {formStage === 'datos' ? '← Inicio' : '← Atrás'}
                </button>
                {formStage !== 'opciones' ? (
                  <button type="button" className="totem-print-primary" onClick={irEtapaSiguiente}>
                    Siguiente →
                  </button>
                ) : (
                  <button type="button" className="totem-print-primary" onClick={handlePay}>
                    Pagar y enviar
                  </button>
                )}
              </div>
            </section>
          )}

          {step === 'pay' && checkoutDraft && (
            <section className="totem-print-card">
              <button
                type="button"
                className="totem-print-back totem-print-back--inline"
                onClick={irEtapaAnterior}
              >
                ← Volver
              </button>
              <TotemMercadoPagoPayPanel
                draft={checkoutDraft}
                onPaid={({ solicitudId, mpPaymentId, mpPreferenceId }) => {
                  setResult({
                    id: solicitudId,
                    mpPaymentId,
                    mpPreferenceId,
                    valorTotal: checkoutDraft.valor_total ?? null
                  })
                  setStep('done')
                }}
              />
            </section>
          )}

          {step === 'done' && result && (
            <section className="totem-print-card totem-print-card--done">
              <h2>Pago confirmado</h2>
              <p className="totem-print-success">
                Solicitud enviada a impresión: <strong>#{result.id}</strong>
              </p>
              {result.mpPaymentId ? (
                <p className="totem-print-hint">
                  Mercado Pago — Pago: <strong>{result.mpPaymentId}</strong>
                </p>
              ) : null}
              <p className="totem-print-hint">Ya podés retirar cuando esté impreso.</p>
              <div className="totem-print-actions">
                <button type="button" className="totem-print-primary" onClick={() => navigate('/totem/autogestion')}>
                  Volver al inicio
                </button>
              </div>
            </section>
          )}
        </main>

        {editorFoto && archivosActivos[editorFoto.index] && (
          <TotemPhotoEditor
            key={archivosActivos[editorFoto.index].url}
            src={archivosActivos[editorFoto.index].url}
            name={archivosActivos[editorFoto.index].nombre}
            formato={printJobs[editorFoto.index]?.formato ?? formatoImpresion}
            initialTab={editorFoto.tab}
            onClose={() => setEditorFoto(null)}
            onApply={(result) => aplicarEdicionFoto(editorFoto.index, result)}
          />
        )}
      </div>
  )
}
