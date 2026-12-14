import type { BetaToolUnion } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { advertenciasCliente, advertenciasLineas, advertenciasOp } from './advertencias'
import { getAgentSupabase } from './supabase'
import type { AgentTool, TableCatalog } from './tools'

/**
 * Herramientas del agente Ventas: buscar clientes y artículos, y preparar OP o ventas.
 * Preparar no guarda nada: abre el formulario real del tablero prellenado y el usuario guarda ahí.
 */

export const TABLAS_COMERCIAL: TableCatalog = {
  clientes: 'Clientes (nombre, apellido, empresa, CUIT/DNI, teléfono, email, dirección, condición IVA).',
  ordenes_trabajo: 'Órdenes de trabajo / OP (cliente, descripción, estado, sectores, etiquetas, fecha de entrega, cobro). Estado «Claude» = venta del asistente externo sin empezar.',
  ventas: 'Ventas registradas (cliente, total, estado de pago, OP asociada, vendedor).',
  ventas_items: 'Líneas de cada venta (artículo, cantidad, precio).',
  presupuestos_ventas_items: 'Líneas de cada presupuesto de venta (descripción, cantidad, precio unitario, descuento).',
  presupuestos_ventas: 'Presupuestos de venta (cliente, estado, total, vencimiento).',
  oportunidades_venta: 'Oportunidades comerciales del CRM (etapa, valor estimado, probabilidad, vendedor).',
  articulos_empresa: 'Productos y servicios que vende la empresa, con precios de lista.',
  pedidos_clientes: 'Pedidos web de clientes.',
  sectores: 'Sectores de producción (nombre) a los que puede ir una OP.'
}

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const FECHA = /^\d{4}-\d{2}-\d{2}$/

/** Quita lo que rompe la sintaxis de filtros de PostgREST (.or). */
function limpiarBusqueda(v: unknown): string {
  return txt(v).replace(/[,()*%\\:"']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}

const COLS_CLIENTE = 'id,nombre,apellido,empresa,dni_cuit,telefono,email,direccion,condicion_iva,activo,es_cliente_web,created_at'

export const buscarCliente: AgentTool = {
  def: {
    name: 'buscar_cliente',
    description:
      'Busca clientes por nombre, apellido, empresa, CUIT/DNI, teléfono o email (texto parcial). Devuelve hasta 10 coincidencias con sus últimas OP y ventas. Si no está en la tabla clientes, busca también en los nombres de cliente de las OP. Usala antes de preparar una OP o venta para usar los datos reales del cliente.',
    input_schema: {
      type: 'object',
      properties: {
        texto: { type: 'string', description: 'Nombre, empresa, CUIT, teléfono o email (completo o parcial).' },
        con_historial: { type: 'boolean', description: 'Traer últimas OP y ventas de cada cliente (por defecto sí).' }
      },
      required: ['texto']
    }
  },
  async run(input) {
    const texto = limpiarBusqueda(input.texto)
    if (texto.length < 2) throw new Error('Pasá al menos 2 caracteres para buscar.')
    const sb = getAgentSupabase()
    const digitos = texto.replace(/\D/g, '')
    const conds = [`nombre.ilike.%${texto}%`, `apellido.ilike.%${texto}%`, `empresa.ilike.%${texto}%`, `email.ilike.%${texto}%`]
    if (digitos.length >= 5) conds.push(`dni_cuit.ilike.%${digitos}%`, `telefono.ilike.%${digitos.slice(-8)}%`)
    // Nombre + apellido ("Juan Pérez"): también por la primera palabra en nombre y la última en apellido.
    const palabras = texto.split(' ').filter((p) => p.length > 1)
    let q = sb.from('clientes').select(COLS_CLIENTE).or(conds.join(',')).limit(10)
    if (palabras.length >= 2) {
      q = sb
        .from('clientes')
        .select(COLS_CLIENTE)
        .or([...conds, `and(nombre.ilike.%${palabras[0]}%,apellido.ilike.%${palabras[palabras.length - 1]}%)`].join(','))
        .limit(10)
    }
    const { data, error } = await q
    if (error) throw new Error(`Supabase: ${error.message}`)
    const clientes = (data || []) as unknown as Array<Record<string, unknown>>

    const conHistorial = input.con_historial !== false && clientes.length <= 5
    const resultado = await Promise.all(
      clientes.map(async (c) => {
        if (!conHistorial) return c
        const nombre = limpiarBusqueda([c.nombre, c.apellido].filter(Boolean).join(' ')) || limpiarBusqueda(c.empresa)
        const cuit = String(c.dni_cuit || '').replace(/\D/g, '')
        const opCond = [nombre ? `cliente.ilike.%${nombre}%` : '', cuit.length >= 7 ? `dni_cuit.ilike.%${cuit}%` : ''].filter(Boolean)
        const [ops, ventas] = await Promise.all([
          opCond.length
            ? sb
                .from('ordenes_trabajo')
                .select('id,numero_op,descripcion,estado,fecha_entrega,fecha_creacion,sectores,monto_saldo_pendiente')
                .or(opCond.join(','))
                .or('eliminada.is.null,eliminada.eq.false')
                .order('fecha_creacion', { ascending: false })
                .limit(3)
            : Promise.resolve({ data: [] }),
          sb
            .from('ventas')
            .select('id,numero_venta,fecha_venta,valor_total,estado_pago,numero_op')
            .eq('id_cliente', c.id as number)
            .order('fecha_venta', { ascending: false })
            .limit(3)
        ])
        // Con pocas coincidencias, avisos del cliente (deuda, OP atrasadas, presupuestos abiertos).
        const advertencias = clientes.length <= 3 ? await advertenciasCliente({ id_cliente: Number(c.id), nombre }).catch(() => []) : []
        return { ...c, ultimas_op: ops.data || [], ultimas_ventas: ventas.data || [], ...(advertencias.length ? { advertencias } : {}) }
      })
    )

    let en_op: unknown[] = []
    if (!clientes.length) {
      const { data: ops } = await sb
        .from('ordenes_trabajo')
        .select('numero_op,cliente,dni_cuit,telefono_cliente,email_cliente,direccion_cliente,fecha_creacion')
        .ilike('cliente', `%${texto}%`)
        .order('fecha_creacion', { ascending: false })
        .limit(10)
      en_op = ops || []
    }
    return {
      coincidencias: resultado.length,
      clientes: resultado,
      ...(clientes.length ? {} : { clientes_solo_en_op: en_op, nota: 'No está en la tabla clientes; estos datos salen de OP anteriores.' })
    }
  }
}

export const buscarArticulo: AgentTool = {
  def: {
    name: 'buscar_articulo',
    description:
      'Busca productos/servicios de la empresa (articulos_empresa) por nombre, código o categoría y devuelve sus precios de lista. Cada palabra del texto debe coincidir. Usala para cotizar o armar una venta.',
    input_schema: {
      type: 'object',
      properties: {
        texto: { type: 'string', description: 'Ej.: "vinilo esmerilado", "lona front", "tarjetas".' },
        incluir_inactivos: { type: 'boolean' }
      },
      required: ['texto']
    }
  },
  async run(input) {
    const palabras = limpiarBusqueda(input.texto).split(' ').filter((p) => p.length > 1).slice(0, 5)
    if (!palabras.length) throw new Error('Pasá una palabra para buscar.')
    let q = getAgentSupabase()
      .from('articulos_empresa')
      .select('id,codigo,nombre,categoria,subcategoria,unidad_medida,precio_base,precio_lista_1,precio_lista_2,modo_venta,id_articulo_stock,activo')
    for (const p of palabras) q = q.or(`nombre.ilike.%${p}%,codigo.ilike.%${p}%,categoria.ilike.%${p}%,subcategoria.ilike.%${p}%`)
    if (!input.incluir_inactivos) q = q.eq('activo', true)
    const { data, error } = await q.order('nombre').limit(25)
    if (error) throw new Error(`Supabase: ${error.message}`)
    return { coincidencias: data?.length || 0, articulos: data, nota: 'precio_lista_1 = lista general; precio_lista_2 = lista alternativa (mayorista/revendedor).' }
  }
}

// ---------------------------------------------------------------------------
// Preparar OP (abre el formulario "Nueva OP" del tablero prellenado)
// ---------------------------------------------------------------------------

const PRIORIDADES = ['Normal', 'Alta', 'Media', 'Baja']

/** Los sectores tienen que coincidir con los del tablero (se comparan sin mayúsculas). */
async function resolverSectores(raw: unknown): Promise<string[]> {
  const pedidos = Array.isArray(raw) ? raw.map(txt).filter(Boolean) : []
  if (!pedidos.length) return []
  const { data, error } = await getAgentSupabase().from('sectores').select('nombre').eq('activo', true)
  if (error) throw new Error(`Supabase: ${error.message}`)
  const reales = (data || []).map((s) => String((s as { nombre: string }).nombre))
  const sectores: string[] = []
  const faltan: string[] = []
  for (const p of pedidos) {
    const hit = reales.find((r) => r.toLowerCase() === p.toLowerCase())
    if (hit) sectores.push(hit)
    else faltan.push(p)
  }
  if (faltan.length) throw new Error(`Sectores inexistentes: ${faltan.join(', ')}. Válidos: ${reales.join(', ')}`)
  return [...new Set(sectores)]
}

export const prepararOp: AgentTool = {
  abre: 'op',
  def: {
    name: 'preparar_op',
    description:
      'Prepara una nueva orden de trabajo (OP) y le ofrece al usuario abrir el formulario "Nueva OP" del tablero con los datos cargados. No guarda nada: el número de OP, la fecha y el cobro los revisa y completa el usuario en el formulario. Antes buscá el cliente con buscar_cliente para usar sus datos reales, y consultá la tabla sectores si no sabés los nombres exactos.',
    input_schema: {
      type: 'object',
      properties: {
        cliente: { type: 'string', description: 'Nombre del cliente tal como va en la OP.' },
        dni_cuit: { type: 'string' },
        telefono: { type: 'string' },
        email: { type: 'string' },
        direccion: { type: 'string' },
        descripcion: { type: 'string', description: 'Qué hay que hacer: producto, medidas, cantidades, terminaciones, colocación.' },
        sectores: { type: 'array', items: { type: 'string' }, description: 'Nombres de sectores (tabla sectores). El primero es el inicial.' },
        fecha_entrega: { type: 'string', description: 'YYYY-MM-DD, si el usuario la dijo.' },
        prioridad: { type: 'string', enum: PRIORIDADES },
        metros_cuadrados: { type: 'number', exclusiveMinimum: 0 },
        materiales: {
          type: 'array',
          items: { type: 'object', properties: { nombre: { type: 'string' }, cantidad: { type: 'number' } }, required: ['nombre'] }
        },
        etiquetas: { type: 'array', items: { type: 'string' } }
      },
      required: ['cliente', 'descripcion']
    }
  },
  describe(input) {
    const sec = Array.isArray(input.sectores) && input.sectores.length ? ` · ${(input.sectores as string[]).join(', ')}` : ''
    return `Nueva OP para ${txt(input.cliente)}${sec}`
  },
  async run(input) {
    const cliente = txt(input.cliente)
    const descripcion = txt(input.descripcion)
    if (!cliente || !descripcion) throw new Error('Faltan cliente y descripción del trabajo.')
    const fecha = txt(input.fecha_entrega)
    if (fecha && !FECHA.test(fecha)) throw new Error(`Fecha inválida: ${fecha} (usá YYYY-MM-DD).`)

    const sectores = await resolverSectores(input.sectores)

    const advertencias = [
      ...(await advertenciasOp(fecha, sectores).catch(() => [])),
      ...(await advertenciasCliente({ nombre: cliente }).catch(() => []))
    ]
    const m2 = Number(input.metros_cuadrados)
    const prioridad = PRIORIDADES.includes(txt(input.prioridad)) ? txt(input.prioridad) : 'Normal'
    // Mismas claves que OpCreateDraftData (src/utils/opCreateDraft.ts).
    return {
      cliente,
      dniCuit: txt(input.dni_cuit),
      telefonoCliente: txt(input.telefono),
      emailCliente: txt(input.email),
      direccionCliente: txt(input.direccion),
      descripcion,
      selectedSectores: sectores,
      fechaEntrega: fecha,
      prioridad,
      metrosCuadrados: m2 > 0 ? String(Math.round(m2 * 100) / 100) : '',
      materials: Array.isArray(input.materiales)
        ? (input.materiales as Array<{ nombre?: unknown; cantidad?: unknown }>)
            .filter((m) => txt(m.nombre))
            .map((m) => ({ name: txt(m.nombre), quantity: Number(m.cantidad) > 0 ? Number(m.cantidad) : 1 }))
        : [],
      tags: Array.isArray(input.etiquetas) ? (input.etiquetas as unknown[]).map(txt).filter(Boolean).slice(0, 8) : [],
      advertencias
    }
  }
}

// ---------------------------------------------------------------------------
// Preparar venta (se registra desde la tarjeta del chat o se abre en "Venta rápida")
// ---------------------------------------------------------------------------

const UNIDADES = ['m2', 'm', 'u', 'hoja', 'kg']
const CONDICIONES_IVA = ['Consumidor Final', 'Responsable Inscripto', 'Monotributista', 'Exento', 'No Responsable']
const METODOS_COBRO = ['Efectivo', 'Transferencia', 'Tarjeta', 'Mercado Pago', 'Cuenta Corriente', 'Cheque', 'Otro']

type ItemIn = { unidad?: unknown; id_articulo?: unknown; descripcion?: unknown; cantidad?: unknown; precio_unitario?: unknown; descuento?: unknown; observaciones?: unknown }

export const prepararVenta: AgentTool = {
  abre: 'venta',
  def: {
    name: 'preparar_venta',
    description:
      'Arma una venta completa (cliente, líneas, cobro y, si es un trabajo de producción, su OP) y se la muestra al usuario en una tarjeta con el botón «Registrar venta»: al tocarlo se guarda todo junto, descuenta stock, entra en caja y crea la OP. Todavía no guarda nada. Para vender un presupuesto pasá desde_presupuesto: copia cliente y líneas, y al registrar lo marca como convertido. Buscá antes el cliente (buscar_cliente) y los artículos (buscar_articulo): pasá id_cliente e id_articulo cuando existan. Si no pasás precio_unitario, se usa el precio de la lista elegida. No factura nunca. Si hay que corregir algo, volvé a llamarla con todos los datos.',
    input_schema: {
      type: 'object',
      properties: {
        desde_presupuesto: { type: 'string', description: 'Número PRES-... que se vende. Sin items, copia todas sus líneas.' },
        id_cliente: { type: 'integer', description: 'id en la tabla clientes, si existe.' },
        cliente: {
          type: 'object',
          description: 'Datos del cliente si no tiene id (se da de alta al registrar) o consumidor final.',
          properties: {
            condicion_iva: { type: 'string', enum: CONDICIONES_IVA, description: 'Solo si el usuario la dijo. Con CUIT no la supongas.' },
            nombre: { type: 'string' },
            dni_cuit: { type: 'string' },
            telefono: { type: 'string' },
            email: { type: 'string' },
            empresa: { type: 'string' },
            direccion: { type: 'string' }
          }
        },
        lista: { type: 'string', enum: ['lista_1', 'lista_2'], description: 'Lista de precios (por defecto lista_1).' },
        items: {
          type: 'array',
          minItems: 1,
          maxItems: 40,
          items: {
            type: 'object',
            properties: {
              id_articulo: { type: 'integer', description: 'id de articulos_empresa.' },
              descripcion: { type: 'string' },
              unidad: { type: 'string', enum: UNIDADES, description: 'Solo si no pasás id_articulo.' },
              cantidad: { type: 'number', exclusiveMinimum: 0 },
              precio_unitario: { type: 'number', minimum: 0 },
              descuento: { type: 'number', minimum: 0, description: 'Descuento en pesos para la línea.' },
              observaciones: { type: 'string' }
            },
            required: ['cantidad']
          }
        },
        cobro: {
          type: 'object',
          description: 'Cómo paga, solo si el usuario lo dijo. Si no, omitilo: lo elige en la tarjeta.',
          properties: {
            metodo: { type: 'string', enum: METODOS_COBRO },
            monto: { type: 'number', exclusiveMinimum: 0, description: 'Seña o pago parcial en pesos. Omitir si paga todo.' },
            pendiente: { type: 'boolean', description: 'true si todavía no pagó nada.' }
          }
        },
        fecha_entrega: { type: 'string', description: 'YYYY-MM-DD prometida al cliente. Obligatoria si va con OP.' },
        op: {
          type: 'object',
          description: 'Solo si es un trabajo de producción: la OP que se crea junto con la venta.',
          properties: {
            sectores: { type: 'array', minItems: 1, items: { type: 'string' }, description: 'Nombres exactos (tabla sectores). El primero es el inicial.' },
            descripcion: { type: 'string', description: 'Qué hay que hacer: producto, medidas, cantidades, terminaciones.' },
            prioridad: { type: 'string', enum: PRIORIDADES },
            metros_cuadrados: { type: 'number', exclusiveMinimum: 0, description: 'Obligatorio con Estética y Lavado si las líneas no están en m².' }
          },
          required: ['sectores', 'descripcion']
        },
        observaciones: { type: 'string' }
      }
    }
  },
  describe(input) {
    const c = (input.cliente || {}) as Record<string, unknown>
    const n = Array.isArray(input.items) ? input.items.length : 0
    const base = txt(input.desde_presupuesto)
    const quien = txt(c.nombre) || (input.id_cliente ? `cliente #${String(input.id_cliente)}` : base ? '' : 'consumidor final')
    return ['Venta' + (quien ? ` para ${quien}` : ''), n ? `${n} línea${n === 1 ? '' : 's'}` : '', base ? `de ${base}` : '', input.op ? 'con OP' : '']
      .filter(Boolean)
      .join(' · ')
  },
  async run(input) {
    const numero = txt(input.desde_presupuesto)
    const { base, lineas: lineasBase } = numero ? await leerPresupuestoBase(numero) : { base: null, lineas: [] }
    if (base?.estado === 'convertido') throw new Error(`${numero} ya se convirtió en venta: no se vende dos veces.`)
    const lista = input.lista === 'lista_2' || (!input.lista && base?.tipo_lista_precio === 'lista_2') ? 'lista_2' : 'lista_1'
    const tieneItems = Array.isArray(input.items) && input.items.length > 0
    if (!tieneItems && !lineasBase.length) throw new Error('Pasá las líneas o el presupuesto que se vende (desde_presupuesto).')
    const lineas = tieneItems ? await resolverItems(input.items, lista) : lineasBase
    const hayCliente = input.id_cliente != null || txt(((input.cliente || {}) as Record<string, unknown>).nombre)
    const cliente = hayCliente || !base ? await resolverCliente(input) : clienteDePresupuesto(base)
    const total = totalDe(lineas)

    const fecha = txt(input.fecha_entrega)
    if (fecha && !FECHA.test(fecha)) throw new Error(`Fecha inválida: ${fecha} (usá YYYY-MM-DD).`)
    const c = (input.cobro || {}) as Record<string, unknown>
    const monto = Number(c.monto)
    const cobro = {
      metodo: METODOS_COBRO.includes(txt(c.metodo)) ? txt(c.metodo) : '',
      monto: monto > 0 && monto < total ? r2(monto) : null,
      pendiente: c.pendiente === true
    }
    const op = input.op ? await resolverOpDeVenta(input.op as Record<string, unknown>, fecha, lineas) : null
    const advertencias = [
      ...(op ? await advertenciasOp(fecha, op.sectores).catch(() => []) : []),
      ...(await juntarAdvertencias(lineas, lista, cliente))
    ]
    // Forma de PlantillaVenta (src/features/copiar/plantillasCopia.ts) + lo que usa src/features/agentes/operacion.ts.
    return {
      cliente,
      observaciones: txt(input.observaciones),
      items: lineas,
      lista,
      cobro,
      fecha_entrega: fecha,
      op,
      presupuesto: base ? { id: Number(base.id), numero } : null,
      total_estimado: total,
      advertencias
    }
  }
}

// ---------------------------------------------------------------------------
// Compartido por venta y presupuesto: líneas con precios y cliente
// ---------------------------------------------------------------------------

/** Sectores que piden foto del lugar (src/utils/sectoresFotosLugar.ts): esa OP se carga a mano. */
const SECTORES_CON_FOTO = ['Gestoría', 'Fotos y Publicación']

/** Mismas exigencias que la ficha que se crea desde Venta rápida. */
async function resolverOpDeVenta(raw: Record<string, unknown>, fecha: string, lineas: Linea[]) {
  const sectores = await resolverSectores(raw.sectores)
  const descripcion = txt(raw.descripcion)
  if (!sectores.length || !descripcion) throw new Error('La OP necesita sectores y descripción del trabajo.')
  if (!fecha) throw new Error('La OP necesita fecha_entrega: preguntale al usuario para cuándo la prometió.')
  const conFoto = sectores.filter((s) => SECTORES_CON_FOTO.includes(s))
  if (conFoto.length)
    throw new Error(`${conFoto.join(' y ')} pide una foto del lugar: prepará la venta sin op y avisale al usuario que cree la OP desde la venta, con la foto.`)
  const enM2 = r2(lineas.filter((l) => l.unidad_medida === 'm2' || /\(m[²2]\)\s*$/i.test(l.descripcion)).reduce((s, l) => s + l.cantidad, 0))
  const metros = Number(raw.metros_cuadrados) > 0 ? r2(Number(raw.metros_cuadrados)) : enM2
  if (sectores.includes('Estética y Lavado') && !(metros > 0)) throw new Error('Con Estética y Lavado hacen falta los metros_cuadrados.')
  return {
    sectores,
    descripcion,
    prioridad: PRIORIDADES.includes(txt(raw.prioridad)) ? txt(raw.prioridad) : 'Normal',
    metros_cuadrados: metros > 0 ? metros : null
  }
}

type Linea = {
  unidad_medida?: string
  id_articulo_stock?: number
  id_articulo_empresa?: number
  codigo_articulo?: string
  descripcion: string
  cantidad: number
  precio_unitario: number
  descuento: number
  observaciones?: string
}

const r2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100
const totalDe = (lineas: Linea[]) => r2(lineas.reduce((s, l) => s + l.cantidad * l.precio_unitario - l.descuento, 0))

/** Completa cada línea con el artículo (código, stock y precio de la lista si no viene precio). */
async function resolverItems(raw: unknown, listaRaw: unknown): Promise<Linea[]> {
  const items = (Array.isArray(raw) ? raw : []) as ItemIn[]
  if (!items.length) throw new Error('Hace falta al menos una línea.')
  const lista = listaRaw === 'lista_2' ? 'precio_lista_2' : 'precio_lista_1'
  const ids = [...new Set(items.map((i) => Number(i.id_articulo)).filter((n) => Number.isInteger(n) && n > 0))]
  const arts = new Map<number, Record<string, unknown>>()
  if (ids.length) {
    const { data, error } = await getAgentSupabase()
      .from('articulos_empresa')
      .select('id,codigo,nombre,unidad_medida,precio_base,precio_lista_1,precio_lista_2,id_articulo_stock')
      .in('id', ids)
    if (error) throw new Error(`Supabase: ${error.message}`)
    for (const a of data || []) arts.set(Number((a as { id: number }).id), a as Record<string, unknown>)
    const faltan = ids.filter((id) => !arts.has(id))
    if (faltan.length) throw new Error(`Artículos inexistentes: ${faltan.join(', ')}`)
  }
  return items.map((it, i) => {
    const a = arts.get(Number(it.id_articulo))
    const descripcion = txt(it.descripcion) || (a ? String(a.nombre) : '')
    if (!descripcion) throw new Error(`La línea ${i + 1} no tiene descripción ni artículo.`)
    const cantidad = Number(it.cantidad)
    if (!(cantidad > 0)) throw new Error(`Cantidad inválida en la línea ${i + 1}.`)
    const precio = it.precio_unitario != null && it.precio_unitario !== '' ? Number(it.precio_unitario) : Number(a?.[lista] ?? a?.precio_base ?? 0)
    const unidad = UNIDADES.includes(txt(it.unidad)) ? txt(it.unidad) : txt(a?.unidad_medida)
    return {
      ...(unidad ? { unidad_medida: unidad } : {}),
      ...(a?.id_articulo_stock ? { id_articulo_stock: Number(a.id_articulo_stock) } : {}),
      ...(a ? { id_articulo_empresa: Number(a.id) } : {}),
      ...(a?.codigo ? { codigo_articulo: String(a.codigo) } : {}),
      descripcion,
      cantidad,
      precio_unitario: r2(precio),
      descuento: Math.max(0, r2(Number(it.descuento) || 0)),
      ...(txt(it.observaciones) ? { observaciones: txt(it.observaciones) } : {})
    }
  })
}

/** Avisos de precios y del cliente para venta y presupuesto (si algo falla, sin avisos). */
async function juntarAdvertencias(lineas: Linea[], lista: string, cliente: ClienteForm): Promise<string[]> {
  const [l, c] = await Promise.all([
    advertenciasLineas(lineas, lista).catch(() => [] as string[]),
    advertenciasCliente({ id_cliente: cliente.id_cliente, nombre: cliente.nombre }).catch(() => [] as string[])
  ])
  return [...l, ...c]
}

type ClienteForm = { id_cliente: number | null; condicion_iva: string; nombre: string; dni_cuit: string; telefono: string; email: string; empresa: string; direccion: string }

/** Cliente por id (tabla clientes) o con los datos sueltos que pasó el modelo. */
async function resolverCliente(input: Record<string, unknown>): Promise<ClienteForm> {
  if (input.id_cliente != null) {
    const { data, error } = await getAgentSupabase()
      .from('clientes')
      .select('id,nombre,apellido,empresa,dni_cuit,telefono,email,direccion,condicion_iva')
      .eq('id', Number(input.id_cliente))
      .maybeSingle()
    if (error) throw new Error(`Supabase: ${error.message}`)
    if (!data) throw new Error(`No existe el cliente #${String(input.id_cliente)}.`)
    const d = data as Record<string, unknown>
    return {
      id_cliente: Number(d.id),
      condicion_iva: txt(d.condicion_iva),
      nombre: [d.nombre, d.apellido].map(txt).filter(Boolean).join(' '),
      dni_cuit: txt(d.dni_cuit),
      telefono: txt(d.telefono),
      email: txt(d.email),
      empresa: txt(d.empresa),
      direccion: txt(d.direccion)
    }
  }
  const c = (input.cliente || {}) as Record<string, unknown>
  return { id_cliente: null, condicion_iva: CONDICIONES_IVA.includes(txt(c.condicion_iva)) ? txt(c.condicion_iva) : '', nombre: txt(c.nombre), dni_cuit: txt(c.dni_cuit), telefono: txt(c.telefono), email: txt(c.email), empresa: txt(c.empresa), direccion: txt(c.direccion) }
}

function clienteDePresupuesto(p: Record<string, unknown>): ClienteForm {
  return {
    id_cliente: p.id_cliente != null ? Number(p.id_cliente) : null,
    condicion_iva: '',
    nombre: txt(p.cliente_nombre),
    dni_cuit: txt(p.cliente_dni_cuit),
    telefono: txt(p.cliente_telefono),
    email: txt(p.cliente_email),
    empresa: txt(p.cliente_empresa),
    direccion: txt(p.cliente_direccion)
  }
}

/** Cabecera y líneas de un presupuesto anterior, para copiarlo o venderlo. */
async function leerPresupuestoBase(numero: string): Promise<{ base: Record<string, unknown>; lineas: Linea[] }> {
  const sb = getAgentSupabase()
  const { data, error } = await sb
    .from('presupuestos_ventas')
    .select('id,estado,id_cliente,cliente_nombre,cliente_dni_cuit,cliente_telefono,cliente_email,cliente_empresa,cliente_direccion,tipo_lista_precio,formas_pago,observaciones_cliente')
    .eq('numero_presupuesto', numero)
    .maybeSingle()
  if (error) throw new Error(`Supabase: ${error.message}`)
  if (!data) throw new Error(`No existe el presupuesto ${numero}.`)
  const base = data as Record<string, unknown>
  const { data: its, error: e2 } = await sb
    .from('presupuestos_ventas_items')
    .select('id_articulo_stock,codigo_articulo,descripcion,cantidad,precio_unitario,descuento,observaciones')
    .eq('id_presupuesto', Number(base.id))
    .order('id')
  if (e2) throw new Error(`Supabase: ${e2.message}`)
  const lineas = (its || []).map((x) => {
    const i = x as Record<string, unknown>
    return {
      ...(i.id_articulo_stock ? { id_articulo_stock: Number(i.id_articulo_stock) } : {}),
      ...(txt(i.codigo_articulo) ? { codigo_articulo: txt(i.codigo_articulo) } : {}),
      descripcion: txt(i.descripcion),
      cantidad: Number(i.cantidad) || 1,
      precio_unitario: r2(Number(i.precio_unitario)),
      descuento: Math.max(0, r2(Number(i.descuento) || 0)),
      ...(txt(i.observaciones) ? { observaciones: txt(i.observaciones) } : {})
    }
  })
  return { base, lineas }
}

// ---------------------------------------------------------------------------
// Presupuestos: aprender de los anteriores y preparar uno nuevo
// ---------------------------------------------------------------------------

export const presupuestosParecidos: AgentTool = {
  def: {
    name: 'presupuestos_parecidos',
    description:
      'Busca en los presupuestos de venta ya hechos líneas parecidas a un trabajo (por palabras de la descripción) y/o los presupuestos de un cliente. Devuelve cada línea con cantidad, precio unitario, fecha, estado (convertido = se vendió) y número de presupuesto, más un resumen de precios por descripción. Usala para cotizar como se viene cotizando y para armar presupuestos nuevos a partir de los anteriores.',
    input_schema: {
      type: 'object',
      properties: {
        texto: { type: 'string', description: 'Palabras del trabajo, ej. "vinilo uv", "talonario", "ploteo vehicular".' },
        id_cliente: { type: 'integer' },
        cliente: { type: 'string', description: 'Nombre del cliente (texto parcial) si no tenés el id.' },
        solo_convertidos: { type: 'boolean', description: 'Solo presupuestos que se vendieron.' },
        limite: { type: 'integer', minimum: 1, maximum: 60 }
      }
    }
  },
  async run(input) {
    const sb = getAgentSupabase()
    const palabras = limpiarBusqueda(input.texto).split(' ').filter((p) => p.length > 2).slice(0, 5)
    const nombre = limpiarBusqueda(input.cliente)
    if (!palabras.length && input.id_cliente == null && !nombre) throw new Error('Pasá un texto del trabajo o un cliente.')
    const limite = Math.min(Math.max(Number(input.limite) || 30, 1), 60)

    // Primero los presupuestos candidatos (cliente / estado), después sus líneas.
    let pq = sb
      .from('presupuestos_ventas')
      .select('id,numero_presupuesto,fecha_creacion,estado,cliente_nombre,id_cliente,precio_total,tipo_lista_precio,nombre_vendedor')
      .order('fecha_creacion', { ascending: false })
      .limit(palabras.length ? 400 : limite)
    if (input.id_cliente != null) pq = pq.eq('id_cliente', Number(input.id_cliente))
    else if (nombre) pq = pq.ilike('cliente_nombre', `%${nombre}%`)
    if (input.solo_convertidos) pq = pq.eq('estado', 'convertido')
    else pq = pq.neq('estado', 'cancelado')
    const { data: pres, error } = await pq
    if (error) throw new Error(`Supabase: ${error.message}`)
    const porId = new Map((pres || []).map((p) => [Number((p as { id: number }).id), p as Record<string, unknown>]))
    if (!porId.size) return { coincidencias: 0, lineas: [], nota: 'No hay presupuestos con ese filtro.' }

    let iq = sb
      .from('presupuestos_ventas_items')
      .select('id_presupuesto,descripcion,codigo_articulo,id_articulo_stock,cantidad,precio_unitario,descuento,precio_total,observaciones')
      .in('id_presupuesto', [...porId.keys()].slice(0, 400))
    for (const p of palabras) iq = iq.ilike('descripcion', `%${p}%`)
    const { data: items, error: e2 } = await iq.limit(500)
    if (e2) throw new Error(`Supabase: ${e2.message}`)

    const lineas = (items || [])
      .map((it) => {
        const i = it as Record<string, unknown>
        const p = porId.get(Number(i.id_presupuesto))!
        return {
          numero_presupuesto: p.numero_presupuesto,
          fecha: String(p.fecha_creacion || '').slice(0, 10),
          estado: p.estado,
          cliente: p.cliente_nombre,
          lista: p.tipo_lista_precio,
          descripcion: i.descripcion,
          codigo_articulo: i.codigo_articulo,
          cantidad: Number(i.cantidad),
          precio_unitario: Number(i.precio_unitario),
          descuento: Number(i.descuento) || 0
        }
      })
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1))

    // Resumen por descripción: último precio y rango, para cotizar rápido.
    const resumen = new Map<string, { veces: number; vendidos: number; ultimo: number; ultima_fecha: string; min: number; max: number }>()
    for (const l of lineas) {
      const k = String(l.descripcion || '').trim().toUpperCase()
      const r = resumen.get(k)
      if (!r) resumen.set(k, { veces: 1, vendidos: l.estado === 'convertido' ? 1 : 0, ultimo: l.precio_unitario, ultima_fecha: l.fecha, min: l.precio_unitario, max: l.precio_unitario })
      else {
        r.veces += 1
        if (l.estado === 'convertido') r.vendidos += 1
        r.min = Math.min(r.min, l.precio_unitario)
        r.max = Math.max(r.max, l.precio_unitario)
      }
    }
    return {
      coincidencias: lineas.length,
      resumen_por_descripcion: [...resumen.entries()]
        .map(([descripcion, r]) => ({ descripcion, ...r }))
        .sort((a, b) => b.veces - a.veces)
        .slice(0, 15),
      lineas: lineas.slice(0, limite),
      ...(palabras.length ? {} : { presupuestos: [...porId.values()].slice(0, limite) })
    }
  }
}

export const prepararPresupuesto: AgentTool = {
  abre: 'presupuesto',
  def: {
    name: 'preparar_presupuesto',
    description:
      'Arma un presupuesto de venta y se lo muestra al usuario en una tarjeta con el botón «Guardar presupuesto»: al tocarlo queda guardado con su número y aparecen el PDF y el WhatsApp para mandarlo. Todavía no guarda ni envía nada. Para copiar uno anterior pasá desde_presupuesto (número PRES-...) y, si querés, otro cliente. Para cotizar como se viene haciendo, mirá antes presupuestos_parecidos y buscar_articulo. Los precios que pases se respetan tal cual.',
    input_schema: {
      type: 'object',
      properties: {
        desde_presupuesto: { type: 'string', description: 'Número de un presupuesto anterior para usar de base (líneas, lista, formas de pago).' },
        id_cliente: { type: 'integer' },
        cliente: {
          type: 'object',
          properties: {
            nombre: { type: 'string' },
            dni_cuit: { type: 'string' },
            telefono: { type: 'string' },
            email: { type: 'string' },
            empresa: { type: 'string' },
            direccion: { type: 'string' }
          }
        },
        lista: { type: 'string', enum: ['lista_1', 'lista_2'] },
        items: {
          type: 'array',
          maxItems: 40,
          description: 'Líneas. Si usás desde_presupuesto y no pasás items, se copian las del presupuesto base.',
          items: {
            type: 'object',
            properties: {
              id_articulo: { type: 'integer', description: 'id de articulos_empresa.' },
              descripcion: { type: 'string' },
              unidad: { type: 'string', enum: UNIDADES, description: 'Solo si no pasás id_articulo.' },
              cantidad: { type: 'number', exclusiveMinimum: 0 },
              precio_unitario: { type: 'number', minimum: 0 },
              descuento: { type: 'number', minimum: 0, description: 'En pesos para la línea.' },
              observaciones: { type: 'string' }
            },
            required: ['cantidad']
          }
        },
        validez_dias: { type: 'integer', minimum: 1, maximum: 180, description: 'Días de validez, si el usuario los dijo.' },
        sin_iva: { type: 'boolean', description: 'Precios sin IVA.' },
        formas_pago: { type: 'array', items: { type: 'string' }, description: 'Ej.: Efectivo, Transferencia, Cuenta Corriente.' },
        observaciones_cliente: { type: 'string', description: 'Texto que ve el cliente en el PDF.' },
        observaciones_internas: { type: 'string' }
      }
    }
  },
  describe(input) {
    const c = (input.cliente || {}) as Record<string, unknown>
    const quien = txt(c.nombre) || (input.id_cliente ? `cliente #${String(input.id_cliente)}` : '')
    const base = txt(input.desde_presupuesto) ? ` (basado en ${txt(input.desde_presupuesto)})` : ''
    return `Presupuesto${quien ? ` para ${quien}` : ''}${base}`
  },
  async run(input) {
    const numero = txt(input.desde_presupuesto)
    const { base, lineas: lineasBase } = numero ? await leerPresupuestoBase(numero) : { base: null, lineas: [] }

    const lista = input.lista === 'lista_2' || input.lista === 'lista_1' ? input.lista : base?.tipo_lista_precio === 'lista_2' ? 'lista_2' : 'lista_1'
    const tieneItems = Array.isArray(input.items) && input.items.length > 0
    if (!tieneItems && !lineasBase.length) throw new Error('Pasá las líneas o un presupuesto base (desde_presupuesto).')
    const lineas = tieneItems ? await resolverItems(input.items, lista) : lineasBase

    const hayCliente = input.id_cliente != null || txt(((input.cliente || {}) as Record<string, unknown>).nombre)
    const cliente: ClienteForm = hayCliente || !base ? await resolverCliente(input) : clienteDePresupuesto(base)

    const formas = Array.isArray(input.formas_pago)
      ? (input.formas_pago as unknown[]).map(txt).filter(Boolean)
      : Array.isArray(base?.formas_pago)
        ? (base!.formas_pago as unknown[]).map(txt).filter(Boolean)
        : []
    // Misma forma que PlantillaPresupuesto (src/features/copiar/plantillasCopia.ts) + total informativo.
    return {
      cliente,
      observaciones_cliente: txt(input.observaciones_cliente) || (base ? txt(base.observaciones_cliente) : ''),
      observaciones_internas: txt(input.observaciones_internas),
      sin_iva: input.sin_iva === true,
      tipo_lista: lista,
      formas_pago: formas,
      validez_dias: Number(input.validez_dias) > 0 ? Math.round(Number(input.validez_dias)) : null,
      items: lineas,
      total_estimado: totalDe(lineas),
      advertencias: await juntarAdvertencias(lineas, lista, cliente)
    }
  }
}

/** Búsqueda web para prospectar empresas (corre en Anthropic; se cobra aparte por búsqueda). */
export const BUSQUEDA_WEB: BetaToolUnion = {
  type: 'web_search_20260318',
  name: 'web_search',
  max_uses: 5,
  user_location: { type: 'approximate', country: 'AR', region: 'San Juan', city: 'San Juan', timezone: 'America/Argentina/San_Juan' }
}
