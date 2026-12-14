import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowUpRight, Check, FileText, Loader2, MessageCircle, Paperclip, ShieldCheck } from 'lucide-react'
import apiService from '../../services/api'
import {
  DEFAULT_CONFIG_CONDICIONES_VENTA,
  cuentasParaTransferencia,
  listaFromMedioPago,
  mediosPagoActivos,
  type ConfigCondicionesVenta,
  type MedioPagoCodigo
} from '../../constants/ventasCondicionesPago'
import type { CuentaBancariaRecord } from '../../types/api'
import { CONDICIONES_IVA_CLIENTE } from '../../utils/afipFacturaUi'
import { etiquetaUnidadCorta, unidadDesdeDescripcionItem } from '../../utils/unidadPrecio'
import {
  MEDIOS_SOLO_FORMULARIO,
  condicionIvaDe,
  importeLinea,
  leerPesos,
  nombreCliente,
  operacionVencida,
  problemaPresupuesto,
  problemaVenta,
  totalOperacion,
  type CobroElegido,
  type LineaOperacion,
  type PresupuestoOperacion,
  type VentaOperacion
} from './operacion'
import { ResultadoIncierto, enviarPresupuesto, registrarPresupuesto, registrarVenta } from './registrarOperacion'

/** Cómo terminó: se guarda con la charla y se le cuenta al agente en el mensaje siguiente. */
export type ResultadoOperacion = {
  estado: 'guardando' | 'hecho' | 'incierto' | 'error'
  id?: number
  numero?: string
  numeroOp?: string
  avisos?: string[]
  error?: string
}

type Props = {
  tipo: 'venta' | 'presupuesto'
  descripcion: string
  datos: unknown
  advertencias?: string[]
  creada?: number
  resultado?: ResultadoOperacion
  puedeRegistrar: boolean
  quien: { id: number; nombre: string }
  /** Última foto o PDF de la charla: se ofrece como comprobante de la transferencia. */
  adjunto: File | null
  onResultado: (r: ResultadoOperacion) => void
  onAbrirFormulario: () => void
  onNavegar: (ruta: string) => void
}

const pesos = (n: number) => n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })
const fechaCorta = (ymd: string) => ymd.split('-').reverse().join('/')
const nombreLista = (l: string) => (l === 'lista_2' ? 'lista 2' : 'lista 1')

/** Si quedó «guardando» en el historial, se recargó la página a mitad de camino. */
export const resultadoDelHistorial = (r?: ResultadoOperacion): ResultadoOperacion | undefined =>
  r?.estado === 'guardando' ? { estado: 'incierto' } : r

function Lineas({ items }: { items: LineaOperacion[] }) {
  return (
    <ul className="ag-op-lineas">
      {items.map((l, i) => (
        <li key={i}>
          <span>
            {l.descripcion}
            <small>
              {l.cantidad.toLocaleString('es-AR')} {etiquetaUnidadCorta(unidadDesdeDescripcionItem(l.descripcion) || l.unidad_medida || 'u')} ×{' '}
              {pesos(l.precio_unitario)}
              {l.descuento > 0 ? ` − ${pesos(l.descuento)}` : ''}
            </small>
          </span>
          <b>{pesos(importeLinea(l))}</b>
        </li>
      ))}
    </ul>
  )
}

export default function TarjetaOperacion(props: Props) {
  const { tipo, resultado: r, quien } = props
  const venta = tipo === 'venta' ? (props.datos as VentaOperacion) : null
  const presupuesto = tipo === 'presupuesto' ? (props.datos as PresupuestoOperacion) : null
  const datos = (venta ?? presupuesto)!

  const [config, setConfig] = useState<ConfigCondicionesVenta>(DEFAULT_CONFIG_CONDICIONES_VENTA)
  const [cuentas, setCuentas] = useState<CuentaBancariaRecord[]>([])
  const [metodo, setMetodo] = useState<MedioPagoCodigo | ''>((venta?.cobro?.metodo as MedioPagoCodigo) || '')
  const [cuanto, setCuanto] = useState<'todo' | 'sena' | 'nada'>(venta?.cobro?.pendiente ? 'nada' : venta?.cobro?.monto ? 'sena' : 'todo')
  const [sena, setSena] = useState(venta?.cobro?.monto ? String(venta.cobro.monto).replace('.', ',') : '')
  const [idCuenta, setIdCuenta] = useState(0)
  const [iva, setIva] = useState('')
  const [comprobante, setComprobante] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState('')
  // El estado tarda un render: esto frena el doble clic.
  const enCurso = useRef(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const cerrada = r != null && r.estado !== 'error'
  const vencida = !cerrada && operacionVencida(props.creada)
  const editable = Boolean(venta) && props.puedeRegistrar && !cerrada && !vencida

  useEffect(() => {
    if (!editable) return
    let vigente = true
    void Promise.all([apiService.getConfiguracionCondicionesVenta(), apiService.getCuentasBancarias({ activa: true })]).then(([c, b]) => {
      if (!vigente) return
      if (c.success && c.data) setConfig(c.data)
      if (b.success && b.data) setCuentas(b.data)
    })
    return () => {
      vigente = false
    }
  }, [editable])

  const opciones = cuentasParaTransferencia(cuentas, config)
  const cuenta = opciones.find((c) => c.id === idCuenta) ?? (opciones.length === 1 ? opciones[0] : null)
  const paga = cuanto !== 'nada'
  const esTransferencia = paga && metodo === 'Transferencia'
  const pideSena = cuanto === 'sena' && metodo !== 'Cuenta Corriente'
  const cobro: CobroElegido = { metodo: paga ? metodo : '', pendiente: !paga, monto: pideSena ? leerPesos(sena) : null, cuenta }
  const condicionIva = venta ? condicionIvaDe(venta.cliente) || iva : ''
  const archivo = comprobante ?? props.adjunto
  const falta = venta
    ? problemaVenta(venta, cobro, { condicionIva, comprobante: Boolean(archivo), exigeComprobante: config.transferencia_requiere_comprobante })
    : problemaPresupuesto(presupuesto!)
  const irAlFormulario = paga && MEDIOS_SOLO_FORMULARIO.includes(metodo)
  const listaDelMedio = paga && metodo ? listaFromMedioPago(metodo, config) : null
  const otraLista = editable && venta?.lista && listaDelMedio && listaDelMedio !== venta.lista

  async function registrar() {
    if (enCurso.current || falta || cerrada || vencida) return
    enCurso.current = true
    props.onResultado({ estado: 'guardando' })
    try {
      if (venta) {
        const v = await registrarVenta(venta, cobro, { condicionIva, comprobante: esTransferencia ? archivo : null, quien })
        props.onResultado({ estado: 'hecho', id: v.idVenta, numero: v.numero, numeroOp: v.numeroOp, avisos: v.avisos })
      } else {
        const p = await registrarPresupuesto(presupuesto!, quien)
        props.onResultado({ estado: 'hecho', id: p.id, numero: p.numero })
      }
    } catch (e) {
      props.onResultado({
        estado: e instanceof ResultadoIncierto ? 'incierto' : 'error',
        error: e instanceof Error ? e.message : 'No se pudo guardar.'
      })
    } finally {
      enCurso.current = false
    }
  }

  async function enviar(medio: 'pdf' | 'whatsapp') {
    if (!r?.id) return
    setEnviando(true)
    setErrorEnvio('')
    try {
      await enviarPresupuesto(r.id, medio, quien)
    } catch (e) {
      setErrorEnvio(e instanceof Error ? e.message : 'No se pudo generar el PDF.')
    } finally {
      setEnviando(false)
    }
  }

  const hecho = r?.estado === 'hecho'
  const avisos = hecho ? r.avisos : props.advertencias
  const titulo = !hecho
    ? props.descripcion
    : venta
      ? `Venta ${r.numero} registrada${r.numeroOp ? ` y OP ${r.numeroOp} creada` : ''}`
      : `Presupuesto ${r.numero} guardado`
  const ayuda = !props.puedeRegistrar
    ? 'Tu usuario no puede cargar ventas: pasale estos datos a mostrador.'
    : vencida
      ? 'Se armó hace más de 12 horas: pedila de nuevo para tener precios al día.'
      : r?.error
        ? `No se guardó: ${r.error}`
        : irAlFormulario && venta?.op
          ? 'La OP se crea ahí mismo, al terminar la venta.'
          : falta || (venta ? 'Descuenta stock y entra en caja. No factura.' : 'Queda como borrador hasta que lo envíes.')

  return (
    <div className={`ag-confirm ag-op${hecho ? ' is-hecho' : r?.estado === 'error' || r?.estado === 'incierto' ? ' is-error' : ''}`}>
      <div className="ag-confirm-title">
        {hecho ? <Check size={16} aria-hidden /> : <ShieldCheck size={16} aria-hidden />}
        {titulo}
      </div>

      <div className="ag-op-cliente">
        <strong>{nombreCliente(datos.cliente)}</strong>
        {datos.cliente.dni_cuit && <span>{datos.cliente.dni_cuit}</span>}
        {datos.cliente.telefono && <span>{datos.cliente.telefono}</span>}
        {!datos.cliente.id_cliente && !cerrada && <span>Sin ficha elegida: se busca por nombre o CUIT, o se da de alta</span>}
      </div>
      <Lineas items={datos.items} />
      <div className="ag-op-total">
        <span>Total</span>
        <strong>{pesos(totalOperacion(datos.items))}</strong>
      </div>
      {venta?.op && (
        <p className="ag-op-ficha">
          <b>OP en {venta.op.sectores.join(', ')}</b> para el {fechaCorta(venta.fecha_entrega || '')}
          {venta.op.metros_cuadrados ? `, ${venta.op.metros_cuadrados.toLocaleString('es-AR')} m²` : ''}. {venta.op.descripcion}
        </p>
      )}

      {avisos && avisos.length > 0 && (
        <ul className="ag-advertencias">
          {avisos.map((a, k) => (
            <li key={k}>
              <AlertTriangle size={13} aria-hidden />
              <span>{a}</span>
            </li>
          ))}
        </ul>
      )}

      {editable && venta && (
        <div className="ag-op-campos">
          {!condicionIvaDe(venta.cliente) && (
            <label>
              Condición de IVA
              <select value={iva} onChange={(e) => setIva(e.target.value)}>
                <option value="">Elegir…</option>
                {CONDICIONES_IVA_CLIENTE.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Cobro
            <select value={cuanto} onChange={(e) => setCuanto(e.target.value as typeof cuanto)}>
              <option value="todo">Paga todo</option>
              <option value="sena">Deja seña</option>
              <option value="nada">Todavía no pagó</option>
            </select>
          </label>
          {paga && (
            <label>
              Medio
              <select value={metodo} onChange={(e) => setMetodo(e.target.value as MedioPagoCodigo)}>
                <option value="">Elegir…</option>
                {mediosPagoActivos(config).map((m) => (
                  <option key={m.codigo} value={m.codigo}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {pideSena && (
            <label>
              Seña en pesos
              <input inputMode="decimal" value={sena} onChange={(e) => setSena(e.target.value)} />
            </label>
          )}
          {esTransferencia && (
            <>
              <label>
                Cuenta
                <select value={cuenta?.id ?? ''} onChange={(e) => setIdCuenta(Number(e.target.value))}>
                  <option value="">Elegir…</option>
                  {opciones.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="ag-op-archivo" onClick={() => fileRef.current?.click()}>
                <Paperclip size={14} aria-hidden />
                <span>{archivo ? `Comprobante: ${archivo.name}` : 'Adjuntar comprobante'}</span>
              </button>
              <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => setComprobante(e.target.files?.[0] ?? null)} />
            </>
          )}
        </div>
      )}
      {otraLista && (
        <div className="ag-confirm-detail">
          {metodo} va con {nombreLista(listaDelMedio)} y estos precios son de {nombreLista(venta.lista!)}. Si corresponde, pedile a RubiaAI que la rearme.
        </div>
      )}

      {!cerrada && (
        <>
          {props.puedeRegistrar && (
            <div className="ag-confirm-actions">
              {!vencida && !irAlFormulario && (
                <button type="button" className="is-primary" onClick={() => void registrar()} disabled={Boolean(falta)}>
                  {presupuesto ? 'Guardar presupuesto' : venta?.op ? 'Registrar venta y crear OP' : 'Registrar venta'}
                </button>
              )}
              <button type="button" className={irAlFormulario ? 'is-primary' : undefined} onClick={props.onAbrirFormulario}>
                {irAlFormulario ? `Cobrar con ${metodo} en Venta rápida` : 'Editar en el formulario'}
              </button>
            </div>
          )}
          <div className="ag-confirm-detail">{ayuda}</div>
        </>
      )}
      {r?.estado === 'guardando' && (
        <div className="ag-confirm-detail" role="status">
          <Loader2 size={13} className="ag-spin" aria-hidden /> Guardando…
        </div>
      )}
      {r?.estado === 'incierto' && (
        <>
          <div className="ag-confirm-detail">Se cortó mientras guardaba y puede haber quedado cargada. Fijate en Ventas antes de repetirla.</div>
          <div className="ag-confirm-actions">
            <button type="button" onClick={() => props.onNavegar('/ventas')}>
              Ir a Ventas
            </button>
          </div>
        </>
      )}
      {hecho && venta && (
        <>
          <div className="ag-confirm-actions">
            <button type="button" onClick={() => props.onNavegar(`/ventas?ventaId=${r.id}`)}>
              Ver venta <ArrowUpRight size={14} aria-hidden />
            </button>
          </div>
          <div className="ag-confirm-detail">Falta facturarla: se hace desde la venta.</div>
        </>
      )}
      {hecho && presupuesto && (
        <>
          <div className="ag-confirm-actions">
            <button type="button" className="is-primary" disabled={enviando} onClick={() => void enviar('whatsapp')}>
              <MessageCircle size={14} aria-hidden /> Enviar por WhatsApp
            </button>
            <button type="button" disabled={enviando} onClick={() => void enviar('pdf')}>
              <FileText size={14} aria-hidden /> Descargar PDF
            </button>
          </div>
          <div className="ag-confirm-detail">{errorEnvio || 'WhatsApp baja el PDF y abre el chat para que lo adjuntes. Con cualquiera de los dos pasa a «enviado».'}</div>
        </>
      )}
    </div>
  )
}
