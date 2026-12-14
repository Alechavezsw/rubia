import { getAgentSupabase } from './supabase'
import type { AgentTool } from './tools'

const pesos = (n: unknown) => `$ ${(Number(n) || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const num = (v: unknown): number | null => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 100) / 100)
const txt = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const FECHA = /^\d{4}-\d{2}-\d{2}$/

/**
 * Busca un gasto vigente con el mismo comprobante (CUIT + letra + PV + número)
 * o, si falta el número, mismo CUIT + letra + total. Igual criterio que la pantalla de Gastos.
 */
async function buscarDuplicado(input: Record<string, unknown>): Promise<{ id: number; proveedor: string | null; fecha_gasto: string } | null> {
  const cuit = String(input.proveedor_cuit || '').replace(/\D/g, '')
  const letra = txt(input.letra)?.toUpperCase().slice(0, 1) || null
  if (cuit.length < 8 || !letra) return null
  const sb = getAgentSupabase()
  let q = sb.from('erp_gastos').select('id,proveedor,fecha_gasto,total').eq('proveedor_cuit', cuit).eq('letra', letra).eq('anulado', false).limit(5)
  const nro = txt(input.numero_comprobante)
  if (nro) {
    q = q.eq('numero_comprobante', nro)
    if (num(input.punto_venta) != null) q = q.eq('punto_venta', num(input.punto_venta))
  } else {
    const total = num(input.total)
    if (total == null) return null
    q = q.gte('total', total - 0.02).lte('total', total + 0.02)
  }
  const { data, error } = await q
  if (error) {
    // Sin la columna anulado (patch viejo) se busca igual sin ese filtro.
    if (/anulado/.test(error.message)) return null
    throw new Error(`Supabase: ${error.message}`)
  }
  return (data?.[0] as { id: number; proveedor: string | null; fecha_gasto: string }) || null
}

export const registrarGasto: AgentTool = {
  confirm: true,
  def: {
    name: 'registrar_gasto',
    description:
      'Propone cargar un gasto en el ERP (tabla erp_gastos), por ejemplo a partir de la foto o PDF de un ticket o factura de compra que adjuntó el usuario. Leé con cuidado fecha, proveedor, CUIT, tipo y letra del comprobante, punto de venta, número, neto, IVA y total. Antes de proponer, consultá erp_gastos_categorias para usar una categoría existente. Queda pendiente hasta que el usuario lo confirme en pantalla. No lo envía al libro IVA: eso se hace desde la pantalla de Gastos.',
    input_schema: {
      type: 'object',
      properties: {
        fecha_gasto: { type: 'string', description: 'YYYY-MM-DD (fecha del comprobante)' },
        proveedor: { type: 'string' },
        proveedor_cuit: { type: 'string', description: 'Solo dígitos' },
        categoria: { type: 'string' },
        descripcion: { type: 'string', description: 'Qué se compró, breve' },
        total: { type: 'number', exclusiveMinimum: 0 },
        neto: { type: 'number' },
        iva: { type: 'number' },
        iva_porcentaje: { type: 'number', description: '21, 10.5, 27 o 0' },
        percepcion_iva: { type: 'number' },
        percepcion_iibb: { type: 'number' },
        impuestos_internos: { type: 'number' },
        otros_tributos: { type: 'number' },
        moneda: { type: 'string', description: 'ARS por defecto' },
        metodo_pago: { type: 'string', description: 'Efectivo, Transferencia, Tarjeta, Cuenta corriente, etc.' },
        tipo_comprobante: { type: 'string', description: 'Factura, Ticket, Nota de crédito, Recibo…' },
        letra: { type: 'string', description: 'A, B, C, M o X' },
        punto_venta: { type: 'integer' },
        numero_comprobante: { type: 'string' },
        cae: { type: 'string' },
        observaciones: { type: 'string' },
        guardar_aunque_duplicado: { type: 'boolean', description: 'Solo si el usuario confirmó que no es un duplicado' }
      },
      required: ['fecha_gasto', 'total']
    }
  },
  describe(input) {
    const comp = [txt(input.tipo_comprobante), txt(input.letra)?.toUpperCase(), input.punto_venta != null && txt(input.numero_comprobante) ? `${String(input.punto_venta).padStart(4, '0')}-${input.numero_comprobante}` : txt(input.numero_comprobante)]
      .filter(Boolean)
      .join(' ')
    const partes = [
      `Registrar gasto ${pesos(input.total)}`,
      txt(input.proveedor) || 'sin proveedor',
      String(input.fecha_gasto || '').split('-').reverse().join('/'),
      comp,
      txt(input.categoria) ? `cat. ${input.categoria}` : '',
      num(input.iva) != null ? `IVA ${pesos(input.iva)}` : ''
    ]
    return partes.filter(Boolean).join(' · ')
  },
  async run(input) {
    const total = num(input.total)
    if (total == null || total <= 0) throw new Error('El total debe ser mayor a 0.')
    const fecha = String(input.fecha_gasto || '')
    if (!FECHA.test(fecha)) throw new Error(`Fecha inválida: ${fecha}`)

    if (!input.guardar_aunque_duplicado) {
      const dup = await buscarDuplicado(input)
      if (dup) {
        throw new Error(
          `Parece duplicado del gasto #${dup.id} (${dup.proveedor || 'proveedor'}, ${dup.fecha_gasto}). No se guardó. Si no es duplicado, pedile al agente que lo proponga de nuevo indicando que se guarde igual.`
        )
      }
    }

    const sb = getAgentSupabase()
    const categoria = txt(input.categoria)
    if (categoria) await sb.from('erp_gastos_categorias').upsert({ nombre: categoria }, { onConflict: 'nombre', ignoreDuplicates: true })

    const payload = {
      fecha_gasto: fecha,
      proveedor: txt(input.proveedor),
      proveedor_cuit: String(input.proveedor_cuit || '').replace(/\D/g, '') || null,
      categoria,
      descripcion: txt(input.descripcion),
      total,
      neto: num(input.neto),
      iva: num(input.iva),
      iva_porcentaje: num(input.iva_porcentaje),
      percepcion_iva: num(input.percepcion_iva),
      percepcion_iibb: num(input.percepcion_iibb),
      impuestos_internos: num(input.impuestos_internos),
      otros_tributos: num(input.otros_tributos),
      moneda: txt(input.moneda) || 'ARS',
      metodo_pago: txt(input.metodo_pago),
      tipo_comprobante: txt(input.tipo_comprobante),
      letra: txt(input.letra)?.toUpperCase().slice(0, 1) || null,
      punto_venta: num(input.punto_venta),
      numero_comprobante: txt(input.numero_comprobante),
      cae: txt(input.cae),
      observaciones: txt(input.observaciones),
      ticket_raw: { fuente: 'agente_erp', datos: input },
      origen: 'agente_ia'
    }
    const { data, error } = await sb.from('erp_gastos').insert(payload).select('id').single()
    if (error) throw new Error(`Supabase: ${error.message}`)
    const id = Number(data.id)
    return {
      ok: true,
      id,
      resumen: `Gasto #${id} guardado`,
      libro_iva: num(input.iva) ? 'Pendiente: enviarlo al libro IVA desde Gastos.' : undefined
    }
  }
}

export const marcarVencimientoCumplido: AgentTool = {
  confirm: true,
  def: {
    name: 'marcar_vencimiento_cumplido',
    description:
      'Propone marcar como Cumplido (cobrado o pagado) un vencimiento de erp_compromisos_vencimientos. Buscá antes el id del vencimiento con consultar_tabla. Queda pendiente hasta que el usuario lo confirme.',
    input_schema: {
      type: 'object',
      properties: {
        id_vencimiento: { type: 'integer' },
        fecha_cumplido: { type: 'string', description: 'YYYY-MM-DD; por defecto hoy' },
        detalle: { type: 'string', description: 'Texto para la tarjeta, ej. "Cheque 123 de Gráfica Sur, $ 50.000, vence 10/12"' }
      },
      required: ['id_vencimiento']
    }
  },
  describe(input) {
    return `Marcar cumplido el vencimiento #${input.id_vencimiento}${txt(input.detalle) ? `: ${input.detalle}` : ''}`
  },
  async run(input) {
    const id = Number(input.id_vencimiento)
    if (!Number.isInteger(id) || id <= 0) throw new Error('id_vencimiento inválido.')
    const fecha = txt(input.fecha_cumplido) || new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
    if (!FECHA.test(fecha)) throw new Error(`Fecha inválida: ${fecha}`)
    const sb = getAgentSupabase()
    // Solo pasa de Pendiente a Cumplido: no reabre anulados ni pisa cumplidos.
    const { data, error } = await sb
      .from('erp_compromisos_vencimientos')
      .update({ estado: 'Cumplido', fecha_cumplido: fecha })
      .eq('id', id)
      .eq('estado', 'Pendiente')
      .select('id,importe,fecha')
    if (error) throw new Error(`Supabase: ${error.message}`)
    if (!data?.length) throw new Error(`El vencimiento #${id} no existe o ya no está Pendiente.`)
    return { ok: true, id, resumen: `Vencimiento #${id} marcado cumplido (${pesos(data[0].importe)})` }
  }
}
