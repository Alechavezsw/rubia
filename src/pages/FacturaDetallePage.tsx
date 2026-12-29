import { useMemo, useState, useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import apiService from '../services/api'
import { crearCheque } from '../services/erpContableApi'
import { esVentaLocal } from '../constants/ventasOrigen'
import { syncVentaPlotLabACaja } from '../features/control-cajas/plotlabVentaCajaSync'
import type { CuentaPorCobrarRecord, FacturaVentaRecord, FacturaItemRecord } from '../types/api'
import {
  CONDICIONES_IVA_CLIENTE,
  conceptoLabel,
  formatFechaAr,
  hoyISO,
  normalizarCondicionIvaCliente,
  validarReceptorComprobante,
  type CondicionIvaCliente
} from '../utils/afipFacturaUi'
import AvisoCertificadoAfip from '../components/facturas/AvisoCertificadoAfip'
import { SaldoFavorNotaPanel, UsarSaldoFavorPanel } from '../components/facturas/SaldoFavorPanel'
import { anularFacturaAfip } from '../utils/anularFacturaAfip'
import { enviarFactura, puedeCompartirArchivos, type CanalEnvio } from '../utils/compartirFactura'
import {
  DISENOS_PDF_FACTURA,
  guardarDisenoPdfFactura,
  leerDisenoPdfFactura,
  type DisenoPdfFactura
} from '../utils/disenoPdfFactura'
import { descargarPdfFactura } from '../utils/pdfFactura'
import { uploadAttachmentAndGetUrl } from '../utils/storage'
import './FacturaDetallePage.css'

const formatMontoInput = (n: number) => {
  if (!Number.isFinite(n) || n <= 0) return ''
  return String(Math.round(n * 100) / 100)
}

const metodoAceptaComprobante = (m: string) => m === 'Transferencia' || m === 'Depósito'

/** Mismo umbral que el servidor: un "Enviando" más viejo se considera colgado y se puede reintentar. */
const ENVIO_AFIP_VENCIDO_MS = 3 * 60 * 1000

export default function FacturaDetallePage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [factura, setFactura] = useState<(FacturaVentaRecord & { items?: FacturaItemRecord[] }) | null>(null)
  const [cxc, setCxc] = useState<CuentaPorCobrarRecord | null>(null)
  const [loadingCobro, setLoadingCobro] = useState(false)
  const [loadingAfip, setLoadingAfip] = useState(false)
  const [anulando, setAnulando] = useState(false)
  const [descargandoPdf, setDescargandoPdf] = useState(false)
  const [showCobro, setShowCobro] = useState(false)
  const [cuentas, setCuentas] = useState<any[]>([])
  const [subiendoComprobante, setSubiendoComprobante] = useState(false)
  const [comprobanteNombre, setComprobanteNombre] = useState('')
  const [showEnviar, setShowEnviar] = useState(false)
  const [contacto, setContacto] = useState({ telefono: '', email: '' })
  const [enviando, setEnviando] = useState<CanalEnvio | null>(null)
  const [resultadoEnvio, setResultadoEnvio] = useState<{ ok: boolean; texto: string } | null>(null)
  const [disenoPdf, setDisenoPdf] = useState<DisenoPdfFactura>(() => leerDisenoPdfFactura())
  const [editCondicionIva, setEditCondicionIva] = useState<CondicionIvaCliente | ''>('')
  const [editDocumento, setEditDocumento] = useState('')
  const [guardandoReceptor, setGuardandoReceptor] = useState(false)

  const todayStr = useMemo(() => hoyISO(), [])
  type MetodoPago = 'Efectivo' | 'Transferencia' | 'Tarjeta' | 'Cheque' | 'Depósito' | 'Otro'
  const [cobroForm, setCobroForm] = useState({
    monto: '',
    fecha_pago: todayStr,
    metodo_pago: 'Transferencia' as MetodoPago,
    numero_comprobante: '',
    url_comprobante: '',
    id_cuenta_bancaria: '',
    observaciones: '',
    // Sólo para cobros con cheque: se ingresa a la cartera (Tesorería → Cheques y Compromisos).
    cheque_a_cartera: true,
    cheque_banco: '',
    cheque_fecha_pago: todayStr,
    cheque_echeq: false
  })

  const abrirFormCobro = () => {
    const pendiente = Number(cxc?.monto_pendiente || 0)
    setCobroForm((p) => ({
      ...p,
      monto: formatMontoInput(pendiente),
      fecha_pago: todayStr,
      url_comprobante: '',
      numero_comprobante: '',
      observaciones: '',
      cheque_a_cartera: true,
      cheque_banco: '',
      cheque_fecha_pago: todayStr,
      cheque_echeq: false
    }))
    setComprobanteNombre('')
    setShowCobro(true)
  }

  const handleAdjuntarComprobante = async (file: File | undefined) => {
    if (!file || !factura) return
    if (file.size > 8 * 1024 * 1024) {
      alert('El comprobante no puede superar 8 MB.')
      return
    }
    setSubiendoComprobante(true)
    try {
      const url = await uploadAttachmentAndGetUrl(file, `facturas/${factura.id}/cobros`)
      setCobroForm((p) => ({ ...p, url_comprobante: url }))
      setComprobanteNombre(file.name)
    } catch (ex) {
      alert(ex instanceof Error ? ex.message : 'No se pudo subir el comprobante.')
      setCobroForm((p) => ({ ...p, url_comprobante: '' }))
      setComprobanteNombre('')
    } finally {
      setSubiendoComprobante(false)
    }
  }

  useEffect(() => {
    if (id) {
      loadFactura(parseInt(id))
    }
  }, [id])

  // ?enviar=1 (después de emitir): abrir directo "Enviar al cliente".
  useEffect(() => {
    if (searchParams.get('enviar') !== '1') return
    setShowEnviar(true)
    const next = new URLSearchParams(searchParams)
    next.delete('enviar')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  useEffect(() => {
    if (!showEnviar) return
    document.querySelector('.factura-envio')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [showEnviar, factura?.estado_afip])

  useEffect(() => {
    let cancelled = false
    void apiService.getCuentasBancarias({ activa: true }).then((r) => {
      if (cancelled) return
      if (r.success && r.data) setCuentas(Array.isArray(r.data) ? r.data : [])
      else setCuentas([])
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Al abrir "Enviar al cliente" se completan teléfono y correo con la ficha del cliente (editables).
  const idCliente = factura?.id_cliente
  useEffect(() => {
    if (!showEnviar || !idCliente) return
    let cancelled = false
    void apiService.getClientePorId(idCliente).then((r) => {
      if (cancelled || !r.success || !r.data) return
      const cliente = r.data
      setContacto((p) => ({ telefono: p.telefono || cliente.telefono || '', email: p.email || cliente.email || '' }))
    })
    return () => {
      cancelled = true
    }
  }, [showEnviar, idCliente])

  // Sin ficha de cliente (consumidor final de mostrador): usar el contacto cargado en la venta.
  const idVenta = factura?.id_venta
  useEffect(() => {
    if (!showEnviar || idCliente || !idVenta) return
    let cancelled = false
    void apiService.getVenta(idVenta).then((r) => {
      if (cancelled || !r.success || !r.data) return
      const venta = r.data
      setContacto((p) => ({
        telefono: p.telefono || venta.cliente_telefono || '',
        email: p.email || venta.cliente_email || ''
      }))
    })
    return () => {
      cancelled = true
    }
  }, [showEnviar, idCliente, idVenta])

  const loadCxc = async (facturaId: number) => {
    try {
      const r = await apiService.getCuentaPorCobrarByFacturaId(facturaId)
      if (r.success) setCxc(r.data ?? null)
    } catch {
      // noop
    }
  }

  const loadFactura = async (facturaId: number) => {
    setLoading(true)
    try {
      const response = await apiService.getFactura(facturaId)
      if (response.success && response.data) {
        setFactura(response.data)
        let condicionInicial = normalizarCondicionIvaCliente(response.data.cliente_condicion_iva)
        // La factura guarda su propia copia; si quedó vacía, proponer la de la ficha del cliente.
        const esNotaCargada = String(response.data.tipo_comprobante || '').startsWith('Nota de')
        if (!condicionInicial && !esNotaCargada && response.data.id_cliente) {
          const cli = await apiService.getClientePorId(response.data.id_cliente)
          if (cli.success && cli.data) condicionInicial = normalizarCondicionIvaCliente(cli.data.condicion_iva)
        }
        setEditCondicionIva(condicionInicial || '')
        setEditDocumento(String(response.data.cliente_dni_cuit || ''))
        const tipo = String((response.data as any)?.tipo_comprobante || '')
        const esNotaCredito = tipo.startsWith('Nota de Crédito')
        const total = Number((response.data as any)?.total || 0)
        const esCobrable = (response.data as any)?.estado === 'Emitida' && !esNotaCredito && total > 0
        if (esCobrable) {
          await loadCxc(facturaId)
        } else {
          setCxc(null)
        }
      } else {
        alert('Error al cargar factura: ' + response.error)
        navigate('/erp/facturas')
      }
    } catch (error) {
      console.error('Error cargando factura:', error)
      alert('Error al cargar factura')
      navigate('/erp/facturas')
    } finally {
      setLoading(false)
    }
  }

  /** Emitir = autorizar en AFIP; con CAE el servidor genera CxC / ajuste de nota de crédito / asiento. */
  const handleEmitirAfip = async () => {
    if (!factura) return
    const soloEfectos = factura.estado_afip === 'Autorizada'
    const esNota = String(factura.tipo_comprobante || '').startsWith('Nota de')
    if (!soloEfectos && !esNota) {
      const condicion =
        normalizarCondicionIvaCliente(editCondicionIva || factura.cliente_condicion_iva) ||
        (factura.cliente_condicion_iva as CondicionIvaCliente | '' | null)
      const doc = (editDocumento || factura.cliente_dni_cuit || '').trim()
      const invalido = validarReceptorComprobante(factura.tipo_comprobante, condicion, doc)
      if (invalido) {
        alert(invalido + '\n\nCorregí la condición IVA / CUIT del cliente abajo y volvé a intentar.')
        return
      }
    }
    const mensaje = soloEfectos
      ? '¿Generar la cuenta por cobrar y el asiento que quedaron pendientes?'
      : '¿Emitir este comprobante? Se autoriza en AFIP y, con el CAE, se genera la cuenta por cobrar y el asiento contable.'
    if (!confirm(mensaje)) return

    setLoadingAfip(true)
    try {
      const response = await apiService.emitirFactura(factura.id)
      if (response.success) {
        const cae = response.data?.cae ? ` CAE: ${response.data.cae}` : ''
        alert(soloEfectos ? 'Pendientes generados.' : `Comprobante autorizado en AFIP.${cae}`)
        if (response.warning) alert(`Atención:\n\n${response.warning}`)
        // Recién autorizada: dejar listo el envío al cliente.
        if (!soloEfectos && response.data?.estado_afip === 'Autorizada') setShowEnviar(true)
      } else {
        alert('No se pudo emitir: ' + (response.error || 'desconocido'))
      }
      if (id) await loadFactura(parseInt(id))
    } catch (error) {
      console.error('Error emitiendo en AFIP:', error)
      alert('Error al emitir en AFIP')
    } finally {
      setLoadingAfip(false)
    }
  }

  const handleGuardarReceptor = async () => {
    if (!factura) return
    const condicion = normalizarCondicionIvaCliente(editCondicionIva)
    const doc = editDocumento.trim()
    if (!condicion) {
      alert('Elegí la condición IVA del cliente.')
      return
    }
    const invalido = validarReceptorComprobante(factura.tipo_comprobante, condicion, doc)
    if (invalido) {
      alert(invalido)
      return
    }
    setGuardandoReceptor(true)
    try {
      const r = await apiService.actualizarFactura(factura.id, {
        cliente_condicion_iva: condicion,
        cliente_dni_cuit: doc || null
      })
      if (!r.success) {
        alert(r.error || 'No se pudo guardar.')
        return
      }
      if (r.data) {
        setFactura(r.data as FacturaVentaRecord & { items?: FacturaItemRecord[] })
        // La base vieja ignoraba estos campos sin error: avisar en vez de aparentar que se guardó.
        if (normalizarCondicionIvaCliente(r.data.cliente_condicion_iva) !== condicion) {
          alert(
            'La base no guardó la condición IVA. Falta aplicar el patch ' +
              '2026-11-24_factura_receptor_editable.sql en Supabase.'
          )
        }
      } else if (id) await loadFactura(parseInt(id))
    } finally {
      setGuardandoReceptor(false)
    }
  }

  const elegirDisenoPdf = (valor: DisenoPdfFactura) => {
    setDisenoPdf(valor)
    guardarDisenoPdfFactura(valor)
  }

  const handleDescargarPdf = async () => {
    if (!factura || descargandoPdf) return
    setDescargandoPdf(true)
    try {
      await descargarPdfFactura(factura, { diseno: disenoPdf })
    } catch (error) {
      console.error('Error generando PDF de factura:', error)
      alert(error instanceof Error ? error.message : 'No se pudo generar el PDF de la factura.')
    } finally {
      setDescargandoPdf(false)
    }
  }

  const handleEnviar = async (canal: CanalEnvio) => {
    if (!factura || enviando) return
    setEnviando(canal)
    setResultadoEnvio(null)
    try {
      const r = await enviarFactura(factura, canal, contacto, disenoPdf)
      setResultadoEnvio({ ok: true, texto: r.mensaje })
    } catch (error) {
      setResultadoEnvio({ ok: false, texto: error instanceof Error ? error.message : 'No se pudo enviar la factura.' })
    } finally {
      setEnviando(null)
    }
  }

  const handleAnular = async () => {
    if (!factura || anulando) return
    const autorizada = factura.estado_afip === 'Autorizada'
    const aviso = autorizada
      ? `Se emite una nota de crédito por el total de ${factura.numero_factura} y ARCA deja sin efecto esta factura. ¿Seguir?`
      : 'Este borrador no tiene CAE. Se descarta y no se informa a ARCA. ¿Seguir?'
    if (!confirm(aviso)) return
    setAnulando(true)
    try {
      const resultado = await anularFacturaAfip(factura)
      alert(resultado.mensaje)
      if (resultado.notaId) {
        navigate(`/erp/facturas/${resultado.notaId}`)
        return
      }
      if (id) await loadFactura(parseInt(id))
    } finally {
      setAnulando(false)
    }
  }

  const handleRegistrarCobro = async () => {
    if (!factura || factura.estado !== 'Emitida') return
    if (!cxc) {
      alert('No se encontró la cuenta por cobrar asociada a esta factura.')
      return
    }

    const monto = Number(String(cobroForm.monto || '').replace(',', '.'))
    if (!Number.isFinite(monto) || monto <= 0) {
      alert('Ingresá un monto válido.')
      return
    }
    if (!cobroForm.fecha_pago) {
      alert('Seleccioná la fecha de cobro.')
      return
    }
    if (monto > Number(cxc.monto_pendiente || 0) + 0.00001) {
      alert('El monto no puede superar el pendiente.')
      return
    }
    const chequeACartera = cobroForm.metodo_pago === 'Cheque' && cobroForm.cheque_a_cartera
    if (chequeACartera && !cobroForm.numero_comprobante.trim()) {
      alert('Ingresá el número del cheque en "N° / referencia" para cargarlo a la cartera.')
      return
    }

    setLoadingCobro(true)
    try {
      const obsBase = cobroForm.observaciones?.trim() || ''
      const obsConUrl =
        cobroForm.url_comprobante && !obsBase.includes(cobroForm.url_comprobante)
          ? [obsBase, `Comprobante: ${cobroForm.url_comprobante}`].filter(Boolean).join('\n')
          : obsBase || null

      const r = await apiService.registrarCobro({
        id_cuenta_por_cobrar: cxc.id,
        monto,
        fecha_pago: cobroForm.fecha_pago,
        metodo_pago: cobroForm.metodo_pago,
        numero_comprobante: cobroForm.numero_comprobante?.trim() || null,
        url_comprobante: cobroForm.url_comprobante?.trim() || null,
        id_cuenta_bancaria: cobroForm.id_cuenta_bancaria ? Number(cobroForm.id_cuenta_bancaria) : null,
        observaciones: obsConUrl
      })
      if (!r.success) {
        alert('Error registrando cobro: ' + (r.error || 'desconocido'))
        return
      }

      const usuarioRaw = localStorage.getItem('usuario')
      const usuario = usuarioRaw ? JSON.parse(usuarioRaw) : null
      const ventaOrigen = factura.id_venta ? (await apiService.getVenta(factura.id_venta)).data : undefined
      // Lo del local de Equipamiento va a su propia caja: lo anota la base.
      if (!ventaOrigen || !esVentaLocal(ventaOrigen)) void syncVentaPlotLabACaja({
        tipo: 'cobro',
        cobroId: r.data?.id,
        numeroComprobante: cobroForm.numero_comprobante?.trim() || factura.numero_factura || null,
        clienteNombre: factura.cliente_nombre || 'Cliente',
        monto,
        metodoPago: cobroForm.metodo_pago,
        estadoPago: 'Pagado',
        fecha: cobroForm.fecha_pago,
        usuarioId: usuario?.id,
        usuarioNombre: usuario?.nombre || usuario?.usuario || 'Tesorería'
      }).catch((err) => console.warn('Sync cobro → caja:', err))

      let avisoCheque = ''
      if (chequeACartera) {
        const ch = await crearCheque({
          tipo: 'Tercero',
          es_echeq: cobroForm.cheque_echeq,
          numero: cobroForm.numero_comprobante.trim(),
          banco: cobroForm.cheque_banco.trim() || null,
          sucursal: null,
          librador_nombre: factura.cliente_nombre || null,
          librador_cuit: factura.cliente_dni_cuit || null,
          importe: monto,
          fecha_emision: cobroForm.fecha_pago,
          fecha_pago: cobroForm.cheque_fecha_pago || cobroForm.fecha_pago,
          id_cliente: factura.id_cliente ?? null,
          id_proveedor: null,
          tercero_nombre: null,
          id_cuenta_bancaria: null,
          observaciones: `Cobro de la factura ${factura.numero_factura}`
        })
        avisoCheque = ch.success
          ? `\nEl cheque quedó en la cartera con fecha de pago ${cobroForm.cheque_fecha_pago.split('-').reverse().join('/')} (aparece en Compromisos y Flujo de caja).`
          : `\nOJO: el cobro se registró pero el cheque no se pudo cargar a la cartera: ${ch.error}`
      }

      alert('Cobro registrado.' + avisoCheque)
      await loadCxc(factura.id)
      setShowCobro(false)
      setComprobanteNombre('')
      setCobroForm((p) => ({
        ...p,
        monto: '',
        numero_comprobante: '',
        url_comprobante: '',
        observaciones: ''
      }))
    } catch (e) {
      alert('Error registrando cobro.')
      console.error(e)
    } finally {
      setLoadingCobro(false)
    }
  }

  if (loading) {
    return (
      <div className="factura-detalle-page">
        <div className="loading">Cargando factura...</div>
      </div>
    )
  }

  if (!factura) {
    return (
      <div className="factura-detalle-page">
        <div className="error">Factura no encontrada</div>
      </div>
    )
  }

  const tipo = String(factura.tipo_comprobante || '')
  const esNotaCredito = tipo.startsWith('Nota de Crédito')
  const autorizada = factura.estado_afip === 'Autorizada'
  const puedeCrearNotas = factura.estado === 'Emitida' && autorizada && tipo.startsWith('Factura')
  const esCobrable = factura.estado === 'Emitida' && !esNotaCredito && Number(factura.total || 0) > 0
  const envioEnCurso =
    factura.estado_afip === 'Enviando' &&
    Date.now() - new Date(factura.updated_at || 0).getTime() < ENVIO_AFIP_VENCIDO_MS
  // Borrador o comprobante viejo emitido sin CAE
  const puedeEmitirAfip = (factura.estado === 'Borrador' || factura.estado === 'Emitida') && !autorizada && !envioEnCurso
  const efectosPendientes = factura.estado === 'Emitida' && autorizada && !factura.efectos_aplicados_at
  // Las notas se informan con el receptor de la factura original (lo pone el servidor al emitir)
  const puedeEditarReceptor =
    !String(factura.tipo_comprobante || '').startsWith('Nota de') &&
    !autorizada &&
    !String(factura.cae || '').trim() &&
    (factura.estado === 'Borrador' || factura.estado === 'Emitida') &&
    !envioEnCurso

  return (
    <div className="factura-detalle-page">
      <div className="factura-header">
        <div>
          <h1>{factura.tipo_comprobante} {factura.numero_factura}</h1>
          <div className="factura-meta">
            <span className={`estado-badge estado-${factura.estado.toLowerCase()}`}>
              {factura.estado}
            </span>
            {factura.estado_afip && (
              <>
                <span className="separator">•</span>
                <span className={`afip-badge afip-${factura.estado_afip.toLowerCase()}`}>
                  AFIP: {factura.estado_afip}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="header-actions">
          <div className="header-actions__row header-actions__row--nav">
            <button type="button" className="fd-btn fd-btn--ghost" onClick={() => navigate('/erp/facturas')}>
              ← Volver
            </button>
          </div>

          <div className="header-actions__row header-actions__row--main">
            {factura.estado_afip === 'Autorizada' && (
              <div
                className="factura-diseno-pdf"
                role="group"
                aria-label="Diseño del PDF"
                title={DISENOS_PDF_FACTURA.find((d) => d.id === disenoPdf)?.hint}
              >
                {DISENOS_PDF_FACTURA.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`factura-diseno-pdf__opt${disenoPdf === d.id ? ' is-on' : ''}`}
                    aria-pressed={disenoPdf === d.id}
                    onClick={() => elegirDisenoPdf(d.id)}
                  >
                    {d.id === 'oficial' ? 'Oficial' : 'Rubia Motors'}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              className="fd-btn fd-btn--primary"
              onClick={() => void handleDescargarPdf()}
              disabled={descargandoPdf}
            >
              {descargandoPdf ? 'Generando…' : 'Descargar PDF'}
            </button>
            {factura.estado_afip === 'Autorizada' && (
              <button
                type="button"
                className={`fd-btn fd-btn--soft${showEnviar ? ' is-active' : ''}`}
                onClick={() => setShowEnviar((v) => !v)}
              >
                {showEnviar ? 'Cerrar envío' : 'Enviar'}
              </button>
            )}
            {puedeEmitirAfip && (
              <button type="button" className="fd-btn fd-btn--primary" onClick={handleEmitirAfip} disabled={loadingAfip}>
                {loadingAfip
                  ? 'Autorizando…'
                  : factura.estado === 'Borrador'
                    ? factura.estado_afip === 'Error' || factura.estado_afip === 'Enviando'
                      ? 'Reintentar AFIP'
                      : 'Emitir AFIP'
                    : 'Autorizar AFIP'}
              </button>
            )}
            {envioEnCurso && (
              <button type="button" className="fd-btn fd-btn--primary" disabled>
                Enviando AFIP…
              </button>
            )}
            {efectosPendientes && (
              <button type="button" className="fd-btn fd-btn--primary" onClick={handleEmitirAfip} disabled={loadingAfip}>
                {loadingAfip ? 'Generando…' : 'Generar CxC / asiento'}
              </button>
            )}
          </div>

          {(puedeCrearNotas ||
            String(factura.tipo_comprobante).startsWith('Factura') ||
            (factura.estado === 'Borrador' &&
              factura.estado_afip !== 'Autorizada' &&
              factura.estado_afip !== 'Enviando')) && (
            <div className="header-actions__row header-actions__row--more">
              {puedeCrearNotas && (
                <>
                  <button type="button" className="fd-btn fd-btn--danger-ghost" onClick={handleAnular} disabled={anulando}>
                    {anulando ? 'Anulando…' : 'Anular'}
                  </button>
                  <button
                    type="button"
                    className="fd-btn fd-btn--ghost"
                    onClick={() => navigate(`/erp/facturas/${factura.id}/nota?tipo=credito`)}
                  >
                    NC parcial
                  </button>
                  <button
                    type="button"
                    className="fd-btn fd-btn--ghost"
                    onClick={() => navigate(`/erp/facturas/${factura.id}/nota?tipo=debito`)}
                  >
                    Nota débito
                  </button>
                </>
              )}
              {String(factura.tipo_comprobante).startsWith('Factura') && (
                <button
                  type="button"
                  className="fd-btn fd-btn--ghost"
                  title="Factura nueva con el mismo cliente y las mismas líneas (sin número, CAE ni fechas)"
                  onClick={() => navigate(`/erp/facturas/nueva?copiar=${factura.id}`)}
                >
                  Copiar
                </button>
              )}
              {factura.estado === 'Borrador' &&
                factura.estado_afip !== 'Autorizada' &&
                factura.estado_afip !== 'Enviando' && (
                  <button type="button" className="fd-btn fd-btn--danger-ghost" onClick={handleAnular} disabled={anulando}>
                    {anulando ? 'Descartando…' : 'Descartar'}
                  </button>
                )}
            </div>
          )}
        </div>
      </div>

      <AvisoCertificadoAfip />

      {showEnviar && factura.estado_afip === 'Autorizada' && (
        <section className="factura-section factura-envio">
          <h2>Enviar al cliente</h2>
          <div className="cobranza-grid">
            <div className="cobranza-field">
              <label>WhatsApp / teléfono</label>
              <input
                type="tel"
                inputMode="tel"
                placeholder="0264 4123456"
                value={contacto.telefono}
                onChange={(e) => setContacto((p) => ({ ...p, telefono: e.target.value }))}
              />
              <span className="cobranza-field-hint">Se descarga el PDF y se abre la conversación con el mensaje listo.</span>
            </div>
            <div className="cobranza-field">
              <label>Correo</label>
              <input
                type="email"
                inputMode="email"
                placeholder="cliente@ejemplo.com"
                value={contacto.email}
                onChange={(e) => setContacto((p) => ({ ...p, email: e.target.value }))}
              />
              <span className="cobranza-field-hint">Se descarga el PDF y se abre tu correo con el mensaje listo.</span>
            </div>
          </div>
          <div className="cobranza-actions">
            <button className="btn-primary" onClick={() => void handleEnviar('whatsapp')} disabled={enviando !== null}>
              {enviando === 'whatsapp' ? 'Preparando…' : 'Enviar por WhatsApp'}
            </button>
            <button className="btn-secondary" onClick={() => void handleEnviar('correo')} disabled={enviando !== null}>
              {enviando === 'correo' ? 'Preparando…' : 'Enviar por correo'}
            </button>
            {puedeCompartirArchivos() && (
              <button className="btn-secondary" onClick={() => void handleEnviar('compartir')} disabled={enviando !== null}>
                {enviando === 'compartir' ? 'Preparando…' : 'Compartir…'}
              </button>
            )}
          </div>
          {resultadoEnvio && (
            <p className={`factura-envio-resultado ${resultadoEnvio.ok ? 'is-ok' : 'is-error'}`} role="status">
              {resultadoEnvio.texto}
            </p>
          )}
        </section>
      )}

      <div className="factura-content">
        <div className="factura-section">
          <h2>Datos del Comprobante</h2>
          <div className="info-grid">
            <div className="info-item">
              <label>Tipo de Comprobante</label>
              <div>{factura.tipo_comprobante}</div>
            </div>
            <div className="info-item">
              <label>Concepto</label>
              <div>{conceptoLabel(factura.concepto)}</div>
            </div>
            {factura.fecha_servicio_desde && (
              <div className="info-item">
                <label>Período del servicio</label>
                <div>
                  {formatFechaAr(factura.fecha_servicio_desde)} al{' '}
                  {formatFechaAr(factura.fecha_servicio_hasta || factura.fecha_servicio_desde)}
                </div>
              </div>
            )}
            {(factura as any).id_factura_referencia && (
              <div className="info-item">
                <label>Referencia</label>
                <div>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => navigate(`/erp/facturas/${(factura as any).id_factura_referencia}`)}
                  >
                    Ver comprobante origen
                  </button>
                </div>
              </div>
            )}
            <div className="info-item">
              <label>Punto de Venta</label>
              <div>{factura.punto_venta}</div>
            </div>
            <div className="info-item">
              <label>Número de Comprobante</label>
              <div>{factura.numero_comprobante}</div>
            </div>
            <div className="info-item">
              <label>Fecha de Emisión</label>
              <div>{formatFechaAr(factura.fecha_emision)}</div>
            </div>
            {factura.fecha_vencimiento && (
              <div className="info-item">
                <label>Fecha de Vencimiento</label>
                <div>{formatFechaAr(factura.fecha_vencimiento)}</div>
              </div>
            )}
            {factura.cae && (
              <div className="info-item">
                <label>CAE</label>
                <div>{factura.cae}</div>
              </div>
            )}
            {factura.resultado_afip && (
              <div className="info-item" style={{ gridColumn: '1 / -1' }}>
                <label>{factura.estado_afip === 'Error' ? 'Error AFIP' : 'Observaciones AFIP'}</label>
                <div>{factura.resultado_afip}</div>
              </div>
            )}
            {factura.numero_cae && (
              <div className="info-item">
                <label>Número CAE</label>
                <div>{factura.numero_cae}</div>
              </div>
            )}
            {factura.fecha_vencimiento_cae && (
              <div className="info-item">
                <label>Vencimiento CAE</label>
                <div>{formatFechaAr(factura.fecha_vencimiento_cae)}</div>
              </div>
            )}
          </div>
        </div>

        {esNotaCredito && factura.estado_afip === 'Autorizada' && <SaldoFavorNotaPanel idNotaCredito={factura.id} />}

        {esCobrable && (
          <div className="factura-section">
            <h2>Cobranza</h2>
            {!cxc ? (
              <p className="erp-muted">No hay cuenta por cobrar asociada (o no se pudo cargar).</p>
            ) : (
              <>
                <div className="info-grid">
                  <div className="info-item">
                    <label>Estado CxC</label>
                    <div>{cxc.estado}</div>
                  </div>
                  <div className="info-item">
                    <label>Monto total</label>
                    <div>${Number(cxc.monto_total || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</div>
                  </div>
                  <div className="info-item">
                    <label>Pagado</label>
                    <div>${Number(cxc.monto_pagado || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</div>
                  </div>
                  <div className="info-item">
                    <label>Pendiente</label>
                    <div>${Number(cxc.monto_pendiente || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</div>
                  </div>
                  {cxc.fecha_vencimiento && (
                    <div className="info-item">
                      <label>Vencimiento</label>
                      <div>{formatFechaAr(cxc.fecha_vencimiento)}</div>
                    </div>
                  )}
                </div>

                {cxc.monto_pendiente > 0 && (factura.id_cliente || cxc.id_cliente) && (
                  <UsarSaldoFavorPanel
                    idCliente={Number(factura.id_cliente || cxc.id_cliente)}
                    idCuentaPorCobrar={cxc.id}
                    pendiente={Number(cxc.monto_pendiente || 0)}
                    onAplicado={() => loadCxc(factura.id)}
                  />
                )}

                {cxc.monto_pendiente > 0 ? (
                  <div className="cobranza-actions">
                    <button
                      className="btn-primary"
                      onClick={() => {
                        if (showCobro) setShowCobro(false)
                        else abrirFormCobro()
                      }}
                      disabled={loadingCobro}
                    >
                      {showCobro ? 'Cancelar' : 'Registrar cobro'}
                    </button>
                  </div>
                ) : (
                  <p className="erp-muted" style={{ marginTop: 12 }}>
                    Esta factura está totalmente cobrada.
                  </p>
                )}

                {showCobro && (
                  <div className="cobranza-form">
                    <div className="cobranza-grid">
                      <div className="cobranza-field">
                        <label>Monto *</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={cobroForm.monto}
                          onChange={(e) => setCobroForm((p) => ({ ...p, monto: e.target.value }))}
                        />
                        <span className="cobranza-field-hint">
                          Se completa con el pendiente ($
                          {Number(cxc.monto_pendiente || 0).toLocaleString('es-AR', {
                            minimumFractionDigits: 2
                          })}
                          ). Podés editarlo si es un cobro parcial.
                        </span>
                      </div>
                      <div className="cobranza-field">
                        <label>Fecha *</label>
                        <input
                          type="date"
                          value={cobroForm.fecha_pago}
                          onChange={(e) => setCobroForm((p) => ({ ...p, fecha_pago: e.target.value }))}
                        />
                      </div>
                      <div className="cobranza-field">
                        <label>Método *</label>
                        <select
                          value={cobroForm.metodo_pago}
                          onChange={(e) =>
                            setCobroForm((p) => ({ ...p, metodo_pago: e.target.value as MetodoPago }))
                          }
                        >
                          <option value="Transferencia">Transferencia</option>
                          <option value="Efectivo">Efectivo</option>
                          <option value="Tarjeta">Tarjeta</option>
                          <option value="Cheque">Cheque</option>
                          <option value="Depósito">Depósito</option>
                          <option value="Otro">Otro</option>
                        </select>
                      </div>
                      <div className="cobranza-field">
                        <label>N° / referencia</label>
                        <input
                          type="text"
                          value={cobroForm.numero_comprobante}
                          onChange={(e) => setCobroForm((p) => ({ ...p, numero_comprobante: e.target.value }))}
                          placeholder="N° de operación / referencia"
                        />
                      </div>
                      <div className="cobranza-field">
                        <label>Cuenta bancaria</label>
                        <select
                          value={cobroForm.id_cuenta_bancaria}
                          onChange={(e) => setCobroForm((p) => ({ ...p, id_cuenta_bancaria: e.target.value }))}
                        >
                          <option value="">(sin asignar)</option>
                          {cuentas.map((c: any) => (
                            <option key={c.id} value={String(c.id)}>
                              {c.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                      {cobroForm.metodo_pago === 'Cheque' && (
                        <>
                          <div className="cobranza-field cobranza-field--full">
                            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <input
                                type="checkbox"
                                checked={cobroForm.cheque_a_cartera}
                                onChange={(e) => setCobroForm((p) => ({ ...p, cheque_a_cartera: e.target.checked }))}
                                style={{ width: 'auto' }}
                              />
                              Ingresar el cheque a la cartera (con aviso de vencimiento)
                            </label>
                          </div>
                          {cobroForm.cheque_a_cartera && (
                            <>
                              <div className="cobranza-field">
                                <label>Banco del cheque</label>
                                <input
                                  type="text"
                                  value={cobroForm.cheque_banco}
                                  onChange={(e) => setCobroForm((p) => ({ ...p, cheque_banco: e.target.value }))}
                                  placeholder="Galicia, Nación…"
                                />
                              </div>
                              <div className="cobranza-field">
                                <label>Fecha de pago del cheque</label>
                                <input
                                  type="date"
                                  value={cobroForm.cheque_fecha_pago}
                                  onChange={(e) => setCobroForm((p) => ({ ...p, cheque_fecha_pago: e.target.value }))}
                                />
                              </div>
                              <div className="cobranza-field">
                                <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                  <input
                                    type="checkbox"
                                    checked={cobroForm.cheque_echeq}
                                    onChange={(e) => setCobroForm((p) => ({ ...p, cheque_echeq: e.target.checked }))}
                                    style={{ width: 'auto' }}
                                  />
                                  Es e-cheq
                                </label>
                              </div>
                            </>
                          )}
                        </>
                      )}
                      {metodoAceptaComprobante(cobroForm.metodo_pago) && (
                        <div className="cobranza-field cobranza-field--full">
                          <label>Adjuntar comprobante (PDF o imagen)</label>
                          <div className="cobranza-comprobante">
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                              disabled={subiendoComprobante || loadingCobro}
                              onChange={(e) => {
                                const f = e.target.files?.[0]
                                void handleAdjuntarComprobante(f)
                                e.target.value = ''
                              }}
                            />
                            {subiendoComprobante && <span className="cobranza-field-hint">Subiendo…</span>}
                            {cobroForm.url_comprobante && (
                              <div className="cobranza-comprobante__ok">
                                <span>✓ {comprobanteNombre || 'Comprobante cargado'}</span>
                                <a href={cobroForm.url_comprobante} target="_blank" rel="noopener noreferrer">
                                  Ver
                                </a>
                                <button
                                  type="button"
                                  className="cobranza-comprobante__clear"
                                  onClick={() => {
                                    setCobroForm((p) => ({ ...p, url_comprobante: '' }))
                                    setComprobanteNombre('')
                                  }}
                                  disabled={loadingCobro}
                                >
                                  Quitar
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      <div className="cobranza-field cobranza-field--full">
                        <label>Observaciones</label>
                        <textarea
                          rows={3}
                          value={cobroForm.observaciones}
                          onChange={(e) => setCobroForm((p) => ({ ...p, observaciones: e.target.value }))}
                          placeholder="Detalle del cobro…"
                        />
                      </div>
                    </div>

                    <div className="cobranza-actions">
                      <button className="btn-secondary" onClick={() => setShowCobro(false)} disabled={loadingCobro}>
                        Cancelar
                      </button>
                      <button
                        className="btn-primary"
                        onClick={handleRegistrarCobro}
                        disabled={loadingCobro || subiendoComprobante}
                      >
                        {loadingCobro ? 'Registrando…' : 'Confirmar cobro'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div className="factura-section">
          <h2>Datos del Cliente</h2>
          <div className="info-grid">
            <div className="info-item">
              <label>Cliente</label>
              <div>{factura.cliente_nombre}</div>
            </div>
            {puedeEditarReceptor ? (
              <>
                <div className="info-item">
                  <label>DNI/CUIT</label>
                  <input
                    className="erp-input"
                    value={editDocumento}
                    onChange={(e) => setEditDocumento(e.target.value)}
                    placeholder="CUIT / DNI"
                  />
                </div>
                <div className="info-item">
                  <label>Condición IVA</label>
                  <select
                    className="erp-input"
                    value={editCondicionIva}
                    onChange={(e) => setEditCondicionIva(e.target.value as CondicionIvaCliente | '')}
                  >
                    <option value="">Elegir…</option>
                    {CONDICIONES_IVA_CLIENTE.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="info-item full-width">
                  <button
                    type="button"
                    className="fd-btn fd-btn--soft"
                    onClick={() => void handleGuardarReceptor()}
                    disabled={guardandoReceptor}
                  >
                    {guardandoReceptor ? 'Guardando…' : 'Guardar condición IVA / CUIT'}
                  </button>
                  <p className="erp-muted" style={{ marginTop: 8 }}>
                    Si ARCA rechazó por letra A/B, corregí acá antes de reintentar.
                  </p>
                </div>
              </>
            ) : (
              <>
                {factura.cliente_dni_cuit && (
                  <div className="info-item">
                    <label>DNI/CUIT</label>
                    <div>{factura.cliente_dni_cuit}</div>
                  </div>
                )}
                {factura.cliente_condicion_iva && (
                  <div className="info-item">
                    <label>Condición IVA</label>
                    <div>{factura.cliente_condicion_iva}</div>
                  </div>
                )}
              </>
            )}
            {factura.cliente_direccion && (
              <div className="info-item full-width">
                <label>Dirección</label>
                <div>{factura.cliente_direccion}</div>
              </div>
            )}
          </div>
        </div>

        {factura.numero_op && (
          <div className="factura-section">
            <h2>Orden de Trabajo Asociada</h2>
            <div className="info-grid">
              <div className="info-item">
                <label>Número OP</label>
                <div>
                  <button
                    className="link-button"
                    onClick={() => navigate(`/op/${factura.id_op}`)}
                  >
                    {factura.numero_op}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="factura-section">
          <h2>Items de la Factura</h2>
          <div className="items-table-container">
            <table className="items-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Descripción</th>
                  <th className="text-right">Cantidad</th>
                  <th className="text-right">P. Unitario</th>
                  <th className="text-right">Descuento</th>
                  <th className="text-right">IVA %</th>
                  <th className="text-right">IVA Monto</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {factura.items && factura.items.length > 0 ? (
                  factura.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.item_numero}</td>
                      <td>{item.descripcion}</td>
                      <td className="text-right">{item.cantidad}</td>
                      <td className="text-right">${item.precio_unitario.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
                      <td className="text-right">
                        {item.descuento > 0 ? `$${item.descuento.toLocaleString('es-AR', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                      <td className="text-right">{item.iva_porcentaje}%</td>
                      <td className="text-right">${item.iva_monto.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
                      <td className="text-right">${item.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="empty-state">No hay items</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="factura-section">
          <h2>Totales</h2>
          <div className="totales-container">
            <div className="total-row">
              <span className="total-label">Subtotal:</span>
              <span className="total-value">${factura.subtotal.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
            {factura.descuento > 0 && (
              <div className="total-row">
                <span className="total-label">Descuento:</span>
                <span className="total-value">-${factura.descuento.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            <div className="total-row">
              <span className="total-label">IVA:</span>
              <span className="total-value">${factura.iva.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="total-row total-final">
              <span className="total-label">Total:</span>
              <span className="total-value">${factura.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>

        {factura.observaciones && (
          <div className="factura-section">
            <h2>Observaciones</h2>
            <div className="observaciones">{factura.observaciones}</div>
          </div>
        )}
      </div>
    </div>
  )
}

