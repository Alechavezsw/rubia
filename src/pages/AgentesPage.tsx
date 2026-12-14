import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  confirmAgentAction,
  listAgents,
  streamAgent,
  type AgentChatMessage,
  type AgentInfo,
  type AgentPart,
  type AgentStreamEvent
} from '../services/agentsClient'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUp,
  ArrowUpRight,
  Bot,
  Check,
  FileText,
  Globe,
  Handshake,
  History,
  Loader2,
  Mic,
  Paperclip,
  ShieldCheck,
  Sparkles,
  Square,
  SquarePen,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
  type LucideIcon
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { abrirFormularioAgente } from '../features/agentes/formularioAgente'
import TarjetaOperacion, { resultadoDelHistorial, type ResultadoOperacion } from '../features/agentes/TarjetaOperacion'
import { useDictado } from '../features/agentes/useDictado'
import { useVoz } from '../features/agentes/useVoz'
import { prepararArchivoParaIA } from '../utils/archivoParaIA'
import { borrarCharla, guardarCharla, leerHistorial, nuevaCharlaId, tituloDe, type Charla } from '../utils/agentesHistorial'
import './AgentesPage.css'

type ToolChip = { name: string; ok?: boolean }
type Pending = { token: string; descripcion: string; estado: 'pendiente' | 'enviando' | 'hecho' | 'error'; detalle?: string }
/** OP, venta o presupuesto que armó el agente Ventas. Venta y presupuesto se registran desde la tarjeta. */
type Formulario = {
  id: string
  tipo: 'op' | 'venta' | 'presupuesto'
  descripcion: string
  datos: unknown
  advertencias?: string[]
  abierto?: boolean
  creada?: number
  resultado?: ResultadoOperacion
}
/** base64/dataUrl faltan en charlas recuperadas del historial (solo queda el nombre). */
type Adjunto = { nombre: string; mimeType: string; base64?: string; dataUrl?: string }
type UiMessage = {
  role: 'user' | 'assistant'
  text: string
  adjuntos?: Adjunto[]
  tools: ToolChip[]
  confirms: Pending[]
  /** Falta en charlas guardadas antes de que existiera. */
  formularios?: Formulario[]
  error?: string
}

const TOOL_LABEL: Record<string, string> = {
  describir_tabla: 'Leyendo esquema',
  consultar_tabla: 'Consultando Supabase',
  resumir_tabla: 'Calculando totales',
  registrar_compromiso: 'Proponiendo compromiso',
  registrar_gasto: 'Proponiendo gasto',
  marcar_vencimiento_cumplido: 'Proponiendo cumplido',
  horario_atencion: 'Horario',
  buscar_cliente: 'Buscando cliente',
  buscar_articulo: 'Buscando artículos',
  preparar_op: 'Preparando OP',
  preparar_venta: 'Preparando venta',
  presupuestos_parecidos: 'Mirando presupuestos anteriores',
  preparar_presupuesto: 'Armando presupuesto',
  web_search: 'Buscando en la web',
  presupuestos_a_seguir: 'Buscando presupuestos a seguir',
  link_whatsapp: 'Armando WhatsApp',
  cuenta_cliente: 'Mirando cuenta del cliente',
  estado_op: 'Consultando OP',
  resumen_ventas: 'Calculando ventas',
  cambiar_estado_presupuesto: 'Proponiendo cambio de estado',
  alertas_comerciales: 'Revisando alertas',
  bandeja_portal: 'Revisando la bandeja del portal',
  ver_pedido_portal: 'Leyendo el pedido',
  ver_presupuesto_portal: 'Leyendo el presupuesto',
  cliente_portal: 'Mirando al cliente',
  responder_mensaje_portal: 'Proponiendo respuesta',
  cambiar_estado_pedido_portal: 'Proponiendo cambio de estado',
  responder_presupuesto_portal: 'Proponiendo respuesta al presupuesto'
}

const SUGERENCIAS: Record<string, string[]> = {
  general: ['¿Cuántas órdenes hay por estado?', 'Órdenes con entrega vencida', '¿Qué artículos tienen stock bajo?'],
  comercial: [
    'Armá un presupuesto para…',
    'Registrá una venta para…',
    'Pasá a venta el presupuesto…',
    'Buscá al cliente…',
    '¿A cuánto venimos cotizando el vinilo UV?',
    '¿Qué tengo que atender hoy?',
    '¿Qué presupuestos tengo que seguir hoy?',
    '¿En qué está la OP…',
    '¿Cómo vienen las ventas este mes?',
    'Buscá inmobiliarias de San Juan que podrían necesitar cartelería'
  ],
  portal: [
    '¿Qué atiendo primero en el portal?',
    'Respondé los mensajes que están esperando',
    '¿Qué compras hay que preparar?',
    'Revisá el presupuesto enviado más viejo',
    '¿Quién pidió acceso al portal?'
  ],
  erp: ['Cargá el gasto de este ticket', 'Compromisos que vencen esta semana', 'Gastos de este mes por categoría', '¿Cuánto hay pendiente de cobro?'],
  rrhh: ['Postulantes nuevos de este mes', 'Novedades de la semana', '¿Quiénes ingresaron este año?']
}

/** Lo que el agente tiene que saber de una venta o presupuesto ya resuelto en la tarjeta. */
function notaResultado(f: Formulario): string | null {
  const r = f.resultado
  if (r?.estado === 'hecho') {
    const op = r.numeroOp ? ` con la OP ${r.numeroOp}` : ''
    const avisos = r.avisos?.length ? ` Avisos: ${r.avisos.join(' | ')}` : ''
    return `[El usuario registró desde la tarjeta: ${f.descripcion}. Quedó como ${f.tipo} ${r.numero}${op}.${avisos}]`
  }
  if (r?.estado === 'incierto' || r?.estado === 'guardando')
    return `[Se cortó al registrar: ${f.descripcion}. No se sabe si quedó guardada: hay que verificarlo antes de repetirla]`
  if (r?.estado === 'error') return `[Falló al registrar: ${f.descripcion}. ${r.error || ''}]`
  return null
}

const archivos = new WeakMap<Adjunto, File>()

/** El adjunto del chat como archivo, para usarlo de comprobante. null en charlas recuperadas (no guardan el archivo). */
function archivoDeAdjunto(a: Adjunto | undefined): File | null {
  if (!a?.base64) return null
  let f = archivos.get(a)
  if (!f) {
    const bytes = Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0))
    const ext = a.mimeType === 'application/pdf' ? 'pdf' : a.mimeType.split('/')[1] || 'jpg'
    f = new File([bytes], `${a.nombre.replace(/\.[^.]+$/, '')}.${ext}`, { type: a.mimeType })
    archivos.set(a, f)
  }
  return f
}

const MAX_ADJUNTOS = 4
// El cuerpo de una función de Vercel admite ~4,5 MB: se deja margen para el historial.
const MAX_BYTES_ADJUNTOS = 3_200_000

const AGENTE_ICONO: Record<string, LucideIcon> = { general: Bot, comercial: Handshake, portal: Globe, erp: Wallet, rrhh: Users, atencion: Sparkles }

/** Links externos https:// o internos de Rubia Motors (/clientes-web/…); nada de javascript: ni otros esquemas. */
const LINK_MD = /^\[([^\]]+)\]\((https:\/\/[^\s)]+|\/[a-z][a-z0-9\-\/]*)\)$/

/** Negrita, `código` y links [texto](https://…) dentro de una línea. Todo lo demás se muestra como texto (React escapa). */
function inline(text: string, key: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:https:\/\/[^\s)]+|\/[a-z][a-z0-9\-\/]*)\))/g).map((seg, j) => {
    const link = LINK_MD.exec(seg)
    if (link) {
      if (link[2].startsWith('/')) {
        return (
          <a
            key={`${key}-${j}`}
            href={link[2]}
            className="ag-link"
            onClick={(e) => {
              // Navega dentro de Rubia Motors sin recargar (React Router escucha popstate).
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return
              e.preventDefault()
              window.history.pushState({}, '', link[2])
              window.dispatchEvent(new PopStateEvent('popstate'))
            }}
          >
            {link[1]}
          </a>
        )
      }
      const esWa = /^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(link[2])
      return (
        <a key={`${key}-${j}`} href={link[2]} target="_blank" rel="noopener noreferrer" className={esWa ? 'ag-link ag-link--wa' : 'ag-link'}>
          {link[1]}
        </a>
      )
    }
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) return <strong key={`${key}-${j}`}>{seg.slice(2, -2)}</strong>
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) return <code key={`${key}-${j}`}>{seg.slice(1, -1)}</code>
    return seg
  })
}

const celdas = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())

/** Markdown liviano y seguro (sin HTML): títulos, listas, tablas, citas y párrafos. */
function renderMarkdown(text: string): ReactNode {
  const lines = text.replace(/\r/g, '').split('\n')
  const out: ReactNode[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const k = `b${i}`
    if (!line.trim()) {
      i++
      continue
    }
    if (line.trim().startsWith('```')) {
      const code: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++])
      i++
      out.push(<pre key={k}>{code.join('\n')}</pre>)
      continue
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line)
    if (h) {
      out.push(h[1].length <= 2 ? <h3 key={k}>{inline(h[2], k)}</h3> : <h4 key={k}>{inline(h[2], k)}</h4>)
      i++
      continue
    }
    if (line.trim().startsWith('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = celdas(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(celdas(lines[i++]))
      const num = (c: string) => /^[-$€US\s]*[\d.,]+\s*%?$/.test(c)
      const colNum = head.map((_, j) => rows.length > 0 && rows.every((r) => !r[j] || num(r[j])))
      out.push(
        <div key={k} className="ag-tabla">
          <table>
            <thead>
              <tr>{head.map((c, j) => <th key={j} className={colNum[j] ? 'is-num' : ''}>{inline(c, `${k}h${j}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>{r.map((c, j) => <td key={j} className={num(c) ? 'is-num' : ''}>{inline(c, `${k}r${ri}c${j}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }
    if (/^\s*([-*•])\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*([-*•])\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*•])\s+/, ''))
      out.push(<ul key={k}>{items.map((it, j) => <li key={j}>{inline(it, `${k}${j}`)}</li>)}</ul>)
      continue
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''))
      out.push(<ol key={k}>{items.map((it, j) => <li key={j}>{inline(it, `${k}${j}`)}</li>)}</ol>)
      continue
    }
    if (line.startsWith('>')) {
      out.push(<blockquote key={k}>{inline(line.replace(/^>\s?/, ''), k)}</blockquote>)
      i++
      continue
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      out.push(<hr key={k} />)
      i++
      continue
    }
    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|\s*[-*•]\s|\s*\d+[.)]\s|>|```|\s*\|)/.test(lines[i])
    )
      para.push(lines[i++])
    if (!para.length) para.push(lines[i++])
    out.push(
      <p key={k}>
        {para.map((p, j) => (
          <span key={j}>
            {inline(p, `${k}${j}`)}
            {j < para.length - 1 && <br />}
          </span>
        ))}
      </p>
    )
  }
  return out
}

export default function AgentesPage() {
  const [agentes, setAgentes] = useState<AgentInfo[]>([])
  const [configurado, setConfigurado] = useState(true)
  const [agentId, setAgentId] = useState('general')
  const [mensajes, setMensajes] = useState<UiMessage[]>([])
  const [input, setInput] = useState('')
  const dictado = useDictado(setInput)
  const voz = useVoz()
  const [enviando, setEnviando] = useState(false)
  const [errorCarga, setErrorCarga] = useState('')
  const { usuario, nombreVisible, canAccessMostradorViews, isTallerImprenta, isTallerGrafico } = useAuth()
  // Mismo permiso que el botón "Venta rápida" del tablero (FiltersBar).
  const puedeVender = Boolean(usuario) && (canAccessMostradorViews || isTallerImprenta || isTallerGrafico)
  const usuarioId = usuario?.id ?? null
  const location = useLocation()
  // Se abre como modal con #agentes?agente=erp&contexto=Gastos&q=... sobre la pantalla actual.
  const [searchParams] = useState(() => new URLSearchParams(location.hash.replace(/^#agentes\??/, '')))
  const [charlaId, setCharlaId] = useState(nuevaCharlaId)
  const [historial, setHistorial] = useState<Charla[]>(() => leerHistorial(usuarioId))
  const [verHistorial, setVerHistorial] = useState(false)
  const [contexto, setContexto] = useState('')
  const [adjuntos, setAdjuntos] = useState<Adjunto[]>([])
  const [errorAdjunto, setErrorAdjunto] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const finRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const navigate = useNavigate()

  // El cuadro de texto crece con el contenido (hasta ~8 líneas).
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 200) + 'px'
  }, [input])

  // Esc cierra el historial y, si no está abierto, la pantalla.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (verHistorial) setVerHistorial(false)
      else if (!enviando && !input.trim()) cerrar()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    listAgents()
      .then((r) => {
        setConfigurado(r.configurado)
        setAgentes(r.agentes)
        // Desde el botón contextual: /agentes?agente=erp&contexto=Gastos&q=...
        const pedido = searchParams.get('agente')
        if (pedido && r.agentes.some((a) => a.id === pedido)) setAgentId(pedido)
        else if (r.agentes.length && !r.agentes.some((a) => a.id === 'general')) setAgentId(r.agentes[0].id)
        const q = searchParams.get('q')
        if (q) setInput(q.slice(0, 2000))
        const ctx = searchParams.get('contexto')
        if (ctx) setContexto(ctx.slice(0, 120))
      })
      .catch((e: Error) => setErrorCarga(e.message))
    return () => abortRef.current?.abort()
    // Solo al entrar: los parámetros de la URL prellenan, no se re-aplican.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setHistorial(leerHistorial(usuarioId))
  }, [usuarioId])

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [mensajes])

  // Guarda la charla al terminar cada respuesta.
  useEffect(() => {
    if (enviando || !mensajes.length) return
    const primero = mensajes.find((m) => m.role === 'user')
    setHistorial(
      guardarCharla(usuarioId, {
        id: charlaId,
        agentId,
        titulo: tituloDe(primero?.text || ''),
        updatedAt: Date.now(),
        mensajes
      })
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enviando, mensajes])

  const actual = agentes.find((a) => a.id === agentId)

  function nuevaCharla(id = agentId) {
    if (enviando) return
    dictado.cancelar()
    voz.callar()
    setAgentId(id)
    setMensajes([])
    setAdjuntos([])
    setContexto('')
    setCharlaId(nuevaCharlaId())
    setVerHistorial(false)
  }

  function cambiarAgente(id: string) {
    nuevaCharla(id)
  }

  function abrirCharla(c: Charla) {
    if (enviando) return
    voz.callar()
    if (!agentes.some((a) => a.id === c.agentId)) return
    setAgentId(c.agentId)
    setMensajes(
      (c.mensajes as UiMessage[]).map((m) => ({
        ...m,
        formularios: m.formularios?.map((f) => ({ ...f, resultado: resultadoDelHistorial(f.resultado) }))
      }))
    )
    setCharlaId(c.id)
    setAdjuntos([])
    setContexto('')
    setVerHistorial(false)
  }

  function patchUltimo(fn: (m: UiMessage) => UiMessage) {
    setMensajes((prev) => {
      const copia = [...prev]
      copia[copia.length - 1] = fn(copia[copia.length - 1])
      return copia
    })
  }

  async function agregarArchivos(files: FileList | null) {
    if (!files?.length) return
    setErrorAdjunto('')
    const nuevos: Adjunto[] = []
    for (const file of Array.from(files)) {
      if (adjuntos.length + nuevos.length >= MAX_ADJUNTOS) {
        setErrorAdjunto(`Hasta ${MAX_ADJUNTOS} archivos por mensaje.`)
        break
      }
      const esPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
      if (!esPdf && !file.type.startsWith('image/')) {
        setErrorAdjunto(`${file.name}: solo fotos (JPG, PNG) o PDF.`)
        continue
      }
      try {
        const p = await prepararArchivoParaIA(file)
        nuevos.push({ nombre: file.name, mimeType: esPdf ? 'application/pdf' : p.mimeType, base64: p.base64, dataUrl: p.dataUrl })
      } catch (e) {
        setErrorAdjunto(`${file.name}: ${e instanceof Error ? e.message : 'no se pudo leer'}`)
      }
    }
    const total = [...adjuntos, ...nuevos].reduce((a, x) => a + (x.base64?.length || 0), 0)
    if (total > MAX_BYTES_ADJUNTOS) {
      setErrorAdjunto('Los archivos pesan demasiado juntos. Mandalos de a uno o usá fotos en vez de PDF escaneados.')
      return
    }
    setAdjuntos((prev) => [...prev, ...nuevos])
  }

  async function enviar(texto: string) {
    const t = texto.trim() || (adjuntos.length ? 'Te adjunto este comprobante.' : '')
    if (!t || enviando) return
    dictado.cancelar()
    voz.habilitar()
    const envAdjuntos = adjuntos
    // Primer mensaje desde el botón contextual: el agente sabe en qué pantalla estaba el usuario.
    const textoConContexto = contexto && !mensajes.length ? `[Viene de la pantalla «${contexto}» de Rubia Motors]\n\n${t}` : t
    // Los archivos viajan solo en el mensaje donde se adjuntaron; después queda una nota.
    const contenidoActual: string | AgentPart[] = envAdjuntos.length
      ? [
          ...envAdjuntos.map((a): AgentPart =>
            a.mimeType === 'application/pdf'
              ? { type: 'document', media_type: a.mimeType, data: a.base64 || '' }
              : { type: 'image', media_type: a.mimeType, data: a.base64 || '' }
          ),
          { type: 'text', text: textoConContexto }
        ]
      : textoConContexto
    const conversacion: AgentChatMessage[] = [
      ...mensajes
        .map((m) => {
          // El agente se entera de lo que el usuario confirmó o descartó en pantalla.
          const notas = m.confirms
            .map((c) =>
              c.estado === 'hecho'
                ? `[El usuario confirmó: ${c.descripcion}. ${c.detalle || ''}]`
                : c.estado === 'error'
                  ? `[Falló al guardar: ${c.descripcion}. ${c.detalle || ''}]`
                  : `[Pendiente sin confirmar: ${c.descripcion}]`
            )
            .join('\n')
          const forms = (m.formularios || [])
            .map((f) => notaResultado(f) ?? `[${f.abierto ? 'El usuario abrió el formulario' : 'Armado en pantalla, sin registrar todavía'}: ${f.descripcion}]`)
            .join('\n')
          const archivos = m.adjuntos?.length ? `[Adjuntó: ${m.adjuntos.map((a) => a.nombre).join(', ')}]` : ''
          return { role: m.role, content: [archivos, m.text, notas, forms].filter((x) => x.trim()).join('\n\n') }
        })
        .filter((m) => m.content.trim()),
      { role: 'user', content: contenidoActual }
    ]
    setMensajes((prev) => [
      ...prev,
      { role: 'user', text: t, adjuntos: envAdjuntos, tools: [], confirms: [] },
      { role: 'assistant', text: '', tools: [], confirms: [] }
    ])
    setInput('')
    setAdjuntos([])
    setErrorAdjunto('')
    setEnviando(true)
    const ac = new AbortController()
    abortRef.current = ac

    let respuesta = ''
    const onEvent = (e: AgentStreamEvent) => {
      if (e.type === 'text') {
        respuesta += e.delta
        patchUltimo((m) => ({ ...m, text: m.text + e.delta }))
      } else if (e.type === 'tool') patchUltimo((m) => ({ ...m, tools: [...m.tools, { name: e.name }] }))
      else if (e.type === 'tool_result')
        patchUltimo((m) => {
          const tools = [...m.tools]
          const idx = tools.map((x) => x.name).lastIndexOf(e.name)
          if (idx >= 0 && tools[idx].ok === undefined) tools[idx] = { ...tools[idx], ok: e.ok }
          return { ...m, tools }
        })
      else if (e.type === 'confirm')
        patchUltimo((m) => ({ ...m, confirms: [...m.confirms, { token: e.token, descripcion: e.descripcion, estado: 'pendiente' }] }))
      else if (e.type === 'formulario')
        patchUltimo((m) => ({
          ...m,
          formularios: [...(m.formularios || []), { id: `${Date.now()}-${Math.random()}`, tipo: e.tipo, descripcion: e.descripcion, datos: e.datos, advertencias: e.advertencias, creada: Date.now() }]
        }))
      else if (e.type === 'error') patchUltimo((m) => ({ ...m, error: e.message }))
    }

    try {
      await streamAgent({ agent: agentId, messages: conversacion, onEvent, signal: ac.signal })
      // Si ya está dictando lo siguiente, el micrófono escucharía la respuesta.
      if (!ac.signal.aborted && !dictado.activo()) voz.leer(respuesta)
    } catch (e) {
      if (!ac.signal.aborted) patchUltimo((m) => ({ ...m, error: e instanceof Error ? e.message : 'Error de conexión' }))
    } finally {
      setEnviando(false)
      abortRef.current = null
    }
  }

  async function confirmar(msgIdx: number, token: string) {
    const set = (estado: Pending['estado'], detalle?: string) =>
      setMensajes((prev) =>
        prev.map((m, i) =>
          i !== msgIdx ? m : { ...m, confirms: m.confirms.map((c) => (c.token === token ? { ...c, estado, detalle } : c)) }
        )
      )
    set('enviando')
    try {
      const r = (await confirmAgentAction(token)) as { id_compromiso?: number; resumen?: string; libro_iva?: string } | undefined
      const base = r?.resumen || (r?.id_compromiso ? `Guardado (#${r.id_compromiso})` : 'Guardado')
      set('hecho', [base, r?.libro_iva].filter(Boolean).join('. '))
    } catch (e) {
      set('error', e instanceof Error ? e.message : 'No se pudo guardar')
    }
  }

  function descartar(msgIdx: number, token: string) {
    setMensajes((prev) =>
      prev.map((m, i) => (i !== msgIdx ? m : { ...m, confirms: m.confirms.filter((c) => c.token !== token) }))
    )
  }

  function guardarResultado(msgIdx: number, id: string, resultado: ResultadoOperacion) {
    setMensajes((prev) =>
      prev.map((m, i) => (i !== msgIdx ? m : { ...m, formularios: (m.formularios || []).map((x) => (x.id === id ? { ...x, resultado } : x)) }))
    )
  }

  function irA(ruta: string) {
    abortRef.current?.abort()
    navigate(ruta)
  }

  /** Cierra Agentes y abre en el tablero el formulario de OP o venta con los datos del agente. */
  function abrirEnTablero(msgIdx: number, f: Formulario) {
    setMensajes((prev) =>
      prev.map((m, i) =>
        i !== msgIdx ? m : { ...m, formularios: (m.formularios || []).map((x) => (x.id === f.id ? { ...x, abierto: true } : x)) }
      )
    )
    abortRef.current?.abort()
    abrirFormularioAgente(f.tipo, f.datos)
    // OP y venta se abren en el tablero; el presupuesto en la pantalla de Ventas.
    const destino = f.tipo === 'presupuesto' ? ['/ventas'] : ['/', '/tablero']
    const yaEsta = destino.includes(location.pathname)
    navigate(yaEsta ? { pathname: location.pathname, search: location.search } : destino[0], { replace: yaEsta })
  }

  function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    void enviar(input)
  }

  function cerrar() {
    abortRef.current?.abort()
    navigate({ pathname: location.pathname, search: location.search }, { replace: true })
  }

  // Sin scroll de fondo mientras el modal está abierto.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const IconoActual = AGENTE_ICONO[agentId] || Bot
  const nombreUsuario = (usuario?.nombre || '').split(' ')[0]
  const ultimoTool = (m: UiMessage) => {
    const t = [...m.tools].reverse().find((x) => x.ok === undefined)
    return t ? TOOL_LABEL[t.name] || 'Trabajando' : 'Pensando'
  }

  return (
    <div
      className="agentes-page"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !enviando) cerrar()
      }}
    >
      <div className="ag-modal" role="dialog" aria-modal="true" aria-label="RubiaAI">
      <header className="ag-header">
        <div className="ag-brand">
          <span className="ag-brand-icon" aria-hidden>
            <img src="/favicon.png" alt="" width={24} height={24} decoding="async" />
            <span className="ag-brand-spark">✦</span>
          </span>
          <div>
            <h1>RubiaAI</h1>
            <p>Datos en vivo · nada se guarda sin tu confirmación</p>
          </div>
        </div>

        <nav className="ag-tabs" aria-label="Agentes">
          {agentes.map((a) => {
            const Icono = AGENTE_ICONO[a.id] || Bot
            return (
              <button
                key={a.id}
                type="button"
                className={a.id === agentId ? 'is-active' : ''}
                onClick={() => cambiarAgente(a.id)}
                disabled={enviando}
                title={a.descripcion}
              >
                <Icono size={16} aria-hidden />
                {a.nombre}
              </button>
            )
          })}
        </nav>

        <div className="ag-header-actions">
          <button type="button" className="ag-icon-btn" onClick={() => nuevaCharla()} disabled={enviando || !mensajes.length} title="Nueva charla" aria-label="Nueva charla">
            <SquarePen size={18} />
          </button>
          <button
            type="button"
            className={`ag-icon-btn ${verHistorial ? 'is-on' : ''}`}
            onClick={() => setVerHistorial((v) => !v)}
            aria-expanded={verHistorial}
            disabled={!historial.length}
            title="Charlas anteriores"
            aria-label="Charlas anteriores"
          >
            <History size={18} />
            {historial.length > 0 && <span className="ag-badge">{historial.length}</span>}
          </button>
          <button type="button" className="ag-icon-btn ag-close" onClick={cerrar} title="Cerrar (Esc)" aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
      </header>

      {verHistorial && (
        <section className="ag-historial" aria-label="Charlas anteriores">
          <div className="ag-historial-head">
            <strong>Charlas anteriores</strong>
            <button type="button" className="ag-icon-btn" onClick={() => setVerHistorial(false)} aria-label="Cerrar historial">
              <X size={16} />
            </button>
          </div>
          {historial.map((c) => {
            const ag = agentes.find((a) => a.id === c.agentId)
            const Icono = AGENTE_ICONO[c.agentId] || Bot
            return (
              <div key={c.id} className={`ag-historial-item ${c.id === charlaId ? 'is-actual' : ''}`}>
                <button type="button" className="ag-historial-abrir" onClick={() => abrirCharla(c)} disabled={!ag || enviando}>
                  <Icono size={15} aria-hidden />
                  <span className="ag-historial-titulo">{c.titulo}</span>
                  <span className="ag-historial-fecha">
                    {new Date(c.updatedAt).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </button>
                <button
                  type="button"
                  className="ag-historial-borrar"
                  aria-label={`Borrar charla ${c.titulo}`}
                  onClick={() => {
                    setHistorial(borrarCharla(usuarioId, c.id))
                    if (c.id === charlaId) nuevaCharla()
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            )
          })}
        </section>
      )}

      {errorCarga && <div className="ag-alert">No se pudieron cargar los agentes: {errorCarga}</div>}
      {!configurado && <div className="ag-alert">Falta ANTHROPIC_API_KEY en el servidor.</div>}

      <main className="ag-chat">
        <div className="ag-chat-inner">
          {mensajes.length === 0 && actual && (
            <div className="ag-empty">
              <span className="ag-empty-icon" aria-hidden>
                <IconoActual size={30} />
              </span>
              <h2>{nombreUsuario ? `Hola, ${nombreUsuario}` : actual.nombre}</h2>
              <p>
                Soy <strong>{actual.nombre}</strong>. {actual.descripcion}
              </p>
              <div className="ag-sugerencias">
                {(SUGERENCIAS[actual.id] || []).map((s) => (
                  <button key={s} type="button" onClick={() => {
                      if (s.includes('ticket')) fileRef.current?.click()
                      else if (s.endsWith('…')) {
                        // Sugerencia a completar: va al cuadro de texto en vez de enviarse.
                        setInput(`${s.slice(0, -1)} `)
                        inputRef.current?.focus()
                      } else void enviar(s)
                    }}>
                    <span>{s}</span>
                    <ArrowUpRight size={16} aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          )}

          {mensajes.map((m, i) => {
            const escribiendo = m.role === 'assistant' && enviando && i === mensajes.length - 1
            return (
              <div key={i} className={`ag-msg ag-msg--${m.role}`}>
                {m.role === 'assistant' && (
                  <span className="ag-avatar" aria-hidden>
                    <IconoActual size={16} />
                  </span>
                )}
                <div className="ag-msg-body">
                  {m.tools.length > 0 && (
                    <div className="ag-tools">
                      {m.tools.map((t, j) => (
                        <span key={j} className={`ag-tool ${t.ok === false ? 'is-error' : t.ok ? 'is-ok' : 'is-run'}`}>
                          {t.ok === undefined ? <Loader2 size={12} className="ag-spin" /> : t.ok ? <Check size={12} /> : <X size={12} />}
                          {TOOL_LABEL[t.name] || t.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {m.adjuntos && m.adjuntos.length > 0 && (
                    <div className="ag-adjuntos is-enviados">
                      {m.adjuntos.map((a, j) =>
                        a.mimeType === 'application/pdf' || !a.dataUrl ? (
                          <span key={j} className="ag-file">
                            <FileText size={14} /> {a.nombre}
                          </span>
                        ) : (
                          <img key={j} src={a.dataUrl} alt={a.nombre} />
                        )
                      )}
                    </div>
                  )}
                  {m.text ? (
                    <div className="ag-bubble">{m.role === 'assistant' ? renderMarkdown(m.text) : m.text}</div>
                  ) : (
                    escribiendo && (
                      <div className="ag-typing">
                        <span className="ag-dots" aria-hidden>
                          <i />
                          <i />
                          <i />
                        </span>
                        {ultimoTool(m)}…
                      </div>
                    )
                  )}
                  {m.confirms.map((c) => (
                    <div key={c.token} className={`ag-confirm is-${c.estado}`}>
                      <div className="ag-confirm-title">
                        {c.estado === 'hecho' ? <Check size={16} /> : <ShieldCheck size={16} />}
                        {c.descripcion}
                      </div>
                      {c.estado === 'pendiente' && (
                        <div className="ag-confirm-actions">
                          <button type="button" className="is-primary" onClick={() => void confirmar(i, c.token)}>
                            Confirmar y guardar
                          </button>
                          <button type="button" onClick={() => descartar(i, c.token)}>
                            Descartar
                          </button>
                        </div>
                      )}
                      {c.estado === 'enviando' && <div className="ag-confirm-detail">Guardando…</div>}
                      {c.detalle && <div className="ag-confirm-detail">{c.detalle}</div>}
                    </div>
                  ))}
                  {(m.formularios || []).map((f) =>
                    f.tipo !== 'op' ? (
                      <TarjetaOperacion
                        key={f.id}
                        tipo={f.tipo}
                        descripcion={f.descripcion}
                        datos={f.datos}
                        advertencias={f.advertencias}
                        creada={f.creada}
                        resultado={f.resultado}
                        puedeRegistrar={Boolean(usuario) && (f.tipo === 'presupuesto' || puedeVender)}
                        quien={{ id: Number(usuario?.id) || 0, nombre: nombreVisible || usuario?.nombre || '' }}
                        adjunto={archivoDeAdjunto(mensajes[i - 1]?.adjuntos?.at(-1))}
                        onResultado={(r) => guardarResultado(i, f.id, r)}
                        onAbrirFormulario={() => abrirEnTablero(i, f)}
                        onNavegar={irA}
                      />
                    ) : (
                    <div key={f.id} className={`ag-confirm ag-formulario${f.abierto ? ' is-hecho' : ''}`}>
                      <div className="ag-confirm-title">
                        {f.abierto ? <Check size={16} /> : <ArrowUpRight size={16} />}
                        {f.descripcion}
                      </div>
                      {f.advertencias && f.advertencias.length > 0 && (
                        <ul className="ag-advertencias">
                          {f.advertencias.map((a, k) => (
                            <li key={k}>
                              <AlertTriangle size={13} aria-hidden />
                              <span>{a}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="ag-confirm-actions">
                        <button type="button" className="is-primary" onClick={() => abrirEnTablero(i, f)}>
                          Abrir “Nueva OP” en el tablero
                        </button>
                      </div>
                      <div className="ag-confirm-detail">
                        {f.abierto ? 'Abierto: guardalo desde el formulario.' : 'No se guarda nada hasta que lo revises y guardes en el formulario.'}
                      </div>
                    </div>
                    )
                  )}
                  {m.error && <div className="ag-error">{m.error}</div>}
                </div>
              </div>
            )
          })}
          <div ref={finRef} />
        </div>
      </main>

      <footer className="ag-footer">
        {contexto && !mensajes.length && (
          <div className="ag-contexto">
            Desde <strong>{contexto}</strong>
            <button type="button" aria-label="Quitar contexto" onClick={() => setContexto('')}>
              <X size={13} />
            </button>
          </div>
        )}

        <form className="ag-composer" onSubmit={onSubmit}>
          {(adjuntos.length > 0 || errorAdjunto) && (
            <div className="ag-adjuntos">
              {adjuntos.map((a, j) => (
                <div key={j} className="ag-adjunto">
                  {a.mimeType === 'application/pdf' ? (
                    <span className="ag-file">
                      <FileText size={14} /> {a.nombre}
                    </span>
                  ) : (
                    <img src={a.dataUrl} alt={a.nombre} />
                  )}
                  <button type="button" aria-label={`Quitar ${a.nombre}`} onClick={() => setAdjuntos((prev) => prev.filter((_, k) => k !== j))}>
                    <X size={12} />
                  </button>
                </div>
              ))}
              {errorAdjunto && <span className="ag-adjunto-error">{errorAdjunto}</span>}
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            multiple
            hidden
            onChange={(e) => {
              void agregarArchivos(e.target.files)
              e.target.value = ''
            }}
          />
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => {
              dictado.cancelar()
              setInput(e.target.value)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void enviar(input)
              }
            }}
            placeholder={actual ? `Preguntale a ${actual.nombre}…` : 'Escribí tu consulta…'}
            rows={1}
            disabled={!actual}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault()
                void agregarArchivos(e.clipboardData.files)
              }
            }}
          />
          <div className="ag-composer-bar">
            <button
              type="button"
              className="ag-icon-btn"
              onClick={() => fileRef.current?.click()}
              disabled={!actual || enviando}
              title="Adjuntar foto o PDF (ticket, factura, comprobante)"
              aria-label="Adjuntar archivo"
            >
              <Paperclip size={18} />
            </button>
            {dictado.soportado && (
              <button
                type="button"
                className={`ag-icon-btn${dictado.escuchando ? ' is-grabando' : ''}`}
                onClick={() => {
                  voz.callar()
                  dictado.alternar(input)
                }}
                disabled={!actual}
                title={dictado.escuchando ? 'Terminar de dictar' : 'Dictar con el micrófono'}
                aria-label={dictado.escuchando ? 'Terminar de dictar' : 'Dictar con el micrófono'}
                aria-pressed={dictado.escuchando}
              >
                <Mic size={18} />
              </button>
            )}
            {voz.soportada && (
              <button
                type="button"
                className={`ag-icon-btn${voz.activa ? ' is-on' : ''}`}
                onClick={voz.alternar}
                title={voz.activa ? 'Dejar de leer las respuestas' : 'Leer las respuestas en voz alta'}
                aria-label="Leer las respuestas en voz alta"
                aria-pressed={voz.activa}
              >
                {voz.activa ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
            )}
            <span className={`ag-hint${dictado.escuchando ? ' is-on' : dictado.error ? ' is-error' : ''}`} role="status">
              {dictado.escuchando ? 'Escuchando… revisá el texto antes de enviar' : dictado.error || 'Enter para enviar · Shift+Enter nueva línea'}
            </span>
            {enviando ? (
              <button type="button" className="ag-send is-stop" onClick={() => abortRef.current?.abort()} aria-label="Detener">
                <Square size={14} fill="currentColor" />
              </button>
            ) : (
              <button type="submit" className="ag-send" disabled={(!input.trim() && !adjuntos.length) || !actual} aria-label="Enviar">
                <ArrowUp size={18} />
              </button>
            )}
          </div>
        </form>
      </footer>
      </div>
    </div>
  )
}
