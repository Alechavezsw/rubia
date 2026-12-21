// Pasa los datos extraídos del sistema anterior (datos-locales/sistema-actual) a la base de Rubia.
// Uso: node scripts/importar-sistema-anterior.mjs            → prueba: muestra qué cargaría, no escribe
//      node scripts/importar-sistema-anterior.mjs --aplicar  → carga en una sola transacción
// Carga vehículos, catálogo 0 km, clientes, proveedores, ventas y permutas (como operaciones) y
// presupuestos (como consultas). Cada tabla se carga solo si está vacía.
import fs from 'node:fs'
import path from 'node:path'
import pg from 'pg'

const raiz = path.resolve(import.meta.dirname, '..')
const APLICAR = process.argv.includes('--aplicar')
const PROYECTOS_PROHIBIDOS = ['bwdtrzcdzbzrtykjzber']
const WEB_ANTERIOR = 'https://gestion.rubiamotors.com/'

const leer = (rel) => JSON.parse(fs.readFileSync(path.join(raiz, 'datos-locales', rel), 'utf8'))
const listados = leer('sistema-actual/rubia-sistema-actual.json')
const vehiculosCrudos = leer('sistema-actual/rubia-vehiculos-todos.json')
// Relevamiento previo de la web: trae año, km y todas las fotos de lo publicado.
const web = new Map(leer('catalogoRubia-con-patentes.json').map((f) => [`${f.tipoReg}-${f.id}`, f]))

const vacio = (s) => (s && s !== '-' ? s : null)
const ahora = new Date().toISOString()

/** «$ 52.000.000,00» o «USD 34.500,00» → { moneda, monto }. */
function importe(texto) {
  const m = /^(\$|USD)\s*([\d.]+),(\d{2})$/.exec((texto || '').trim())
  if (!m) return null
  return { moneda: m[1] === 'USD' ? 'USD' : 'ARS', monto: Number(m[2].replace(/\./g, '') + '.' + m[3]) }
}
/** «14-12-2026» → «2026-12-14». */
const fecha = (t) => {
  const m = /^(\d{2})-(\d{2})-(\d{4})/.exec(t || '')
  // El sistema anterior guarda 1969 cuando no hay fecha.
  return m && m[3] >= '2000' ? `${m[3]}-${m[2]}-${m[1]}` : null
}
const foto = (src) => (/default/.test(src) ? null : WEB_ANTERIOR + src)

// ---------- Operaciones: solo para saber qué entró, qué salió y cuándo ----------
const TIPOS_INGRESO = ['compra', 'consignacion', 'consignacion_externa', 'permuta']
const ingresos = new Map()
const salidas = new Map()
for (const op of listados.l_operacion.filas) {
  if (!/Confirmada/.test(op.celdas[5])) continue
  const tipo = op.attrs['data-tipo']
  const [antes, despues = ''] = op.celdas[3].split('Vehiculo saliente:')
  const partes = (t) => t.replace('Vehiculo entrante:', '').split('|').map((x) => x.trim()).filter(Boolean)
  const dato = { tipo, fecha: fecha(op.celdas[1]), contraparte: vacio(op.celdas[4]) }
  if (TIPOS_INGRESO.includes(tipo)) for (const p of partes(antes)) if (!ingresos.has(p)) ingresos.set(p, dato)
  if (tipo === 'venta' || tipo === 'permuta') for (const p of partes(despues)) if (!salidas.has(p)) salidas.set(p, dato)
}

// ---------- Vehículos ----------
const marcas = listados.l_marca.filas.map((f) => f.attrs['data-nombre']).sort((a, b) => b.length - a.length)
const EN_INGRESO = ['PROXIMO INGRESO', 'EN PREPARACION', 'INGRESO DE OKM', 'TALLER DE TERCEROS']

function unidad(fila, disponible) {
  const id = `vehiculo-${fila.attrs['data-vehiculo']}`
  const c = fila.celdas
  const dominio = vacio(c[2])
  let nombre = fila.attrs['data-nombre'].trim()
  if (dominio && nombre.endsWith(dominio)) nombre = nombre.slice(0, -dominio.length).trim()
  const marca = marcas.find((m) => nombre.toUpperCase().startsWith(m + ' ')) || nombre.split(' ')[0]
  const datos = /Motor:\s*(.*?)\s*Chasis:\s*(.*?)\s*(?:Mandato:\s*(.*))?$/.exec(c[7]) || []
  const precio = importe(c[6])
  const ingreso = dominio ? ingresos.get(dominio) : null
  const salida = dominio ? salidas.get(dominio) : null
  const enWeb = web.get(id)
  const consignado = ingreso?.tipo.startsWith('consignacion') || c[10] === 'EN CONSIGNACION'
  const estado = disponible ? 'disponible' : salida ? 'vendido' : EN_INGRESO.includes(c[10]) ? 'preparacion' : 'baja'
  const notas = [
    vacio(c[3]) && c[3] !== '0KM' ? `Estado: ${c[3]}` : null,
    vacio(c[8]) ? `Titular: ${c[8]}` : null,
    vacio(c[9]) ? `Cliente / inversor: ${c[9]}` : null,
    vacio(c[10]) ? `Ubicación: ${c[10]}` : null,
    datos[3] ? `Mandato: ${datos[3]}` : null,
    estado === 'baja' ? 'Figuraba como no disponible en el sistema anterior, sin venta registrada.' : null
  ].filter(Boolean)
  const fotos = enWeb?.fotos?.length ? enWeb.fotos.map((x) => WEB_ANTERIOR + 'images/' + x) : (fila.imgs || []).map(foto).filter(Boolean)
  return {
    id,
    condicion: c[3] === '0KM' ? '0km' : 'usado',
    origen: consignado ? 'consignacion' : 'propio',
    estado,
    publicado: disponible && !!enWeb,
    destacado: false,
    marca,
    modelo: nombre.slice(marca.length).trim() || nombre,
    anio: enWeb?.anio ?? null,
    dominio,
    km: enWeb?.km ?? null,
    tipo: vacio(c[4]),
    color: vacio(c[5]),
    combustible: null, transmision: null,
    motor_nro: vacio(datos[1]),
    chasis_nro: vacio(datos[2]),
    moneda: precio?.moneda ?? 'ARS',
    precio: precio?.monto ?? null,
    costo_compra: null,
    gastos: [],
    consignante_nombre: consignado && ingreso?.tipo.startsWith('consignacion') ? ingreso.contraparte : null,
    consignante_telefono: null, comision_pct: null,
    fotos,
    descripcion: null,
    notas: notas.join(' · ') || null,
    fecha_ingreso: ingreso?.fecha ?? null,
    fecha_venta: estado === 'vendido' ? salida.fecha : null,
    creado_en: ahora,
    version: 1
  }
}

function deCatalogo(fila) {
  const id = `catalogo-${fila.attrs['data-catalogo']}`
  const [marca, modelo, version] = fila.attrs['data-nombre'].split('|').map((x) => x.trim())
  const c = fila.celdas
  const costo = importe(c[6])
  const venta = importe(c[7])
  const enWeb = web.get(id)
  const mismaMoneda = costo && venta && costo.moneda === venta.moneda
  const fotos = enWeb?.fotos?.length ? enWeb.fotos.map((x) => WEB_ANTERIOR + 'images/' + x) : (fila.imgs || []).map(foto).filter(Boolean)
  return {
    id, condicion: '0km', origen: 'catalogo', estado: 'disponible', publicado: !!enWeb, destacado: false,
    marca, modelo: [modelo, version].filter(Boolean).join(' '),
    anio: enWeb?.anio ?? null, dominio: null, km: 0,
    tipo: vacio(c[4]), color: null, combustible: null, transmision: null, motor_nro: null, chasis_nro: null,
    moneda: venta?.moneda ?? 'ARS', precio: venta?.monto ?? null,
    costo_compra: mismaMoneda ? costo.monto : null,
    gastos: [], consignante_nombre: null, consignante_telefono: null, comision_pct: null,
    fotos, descripcion: null,
    notas: [vacio(c[9]) ? `Proveedor: ${c[9]}` : null, costo && !mismaMoneda ? `Costo: ${c[6]}` : null].filter(Boolean).join(' · ') || null,
    fecha_ingreso: null, fecha_venta: null, creado_en: ahora, version: 1
  }
}

const vehiculos = [
  ...vehiculosCrudos.disponibles.map((f) => unidad(f, true)),
  ...vehiculosCrudos.no_disponibles.map((f) => unidad(f, false)),
  ...listados.l_catalogo.filas.map(deCatalogo)
]

// ---------- Clientes y proveedores ----------
// La tabla clientes exige usuario y clave: se cargan sin acceso al portal («!» no coincide con ninguna clave).
const clientes = listados.l_cliente.filas.map((f) => {
  const [, direccion, telefono, dni, cuit] = f.celdas
  return {
    id: Number(f.attrs['data-cliente']),
    usuario: `anterior-${f.attrs['data-cliente']}`,
    password_hash: '!',
    nombre: f.attrs['data-nombre'].trim(),
    apellido: null, empresa: null,
    telefono: vacio(telefono), email: null,
    dni_cuit: vacio(cuit) || vacio(dni),
    direccion: vacio(direccion),
    activo: true, created_at: ahora, updated_at: ahora, es_cliente_web: false,
    // El listado no trae el régimen: sin CUIT se asume consumidor final; con CUIT queda para completar.
    condicion_iva: vacio(cuit) ? null : 'Consumidor Final',
    ubicacion_link: null, drive_link: null
  }
})

const proveedores = listados.l_proveedor.filas
  .filter((f) => f.attrs['data-proveedor'])
  .map((f) => ({
    id: Number(f.attrs['data-proveedor']),
    nombre: (vacio(f.celdas[0]) || f.attrs['data-nombre']).trim().slice(0, 255),
    razon_social: vacio(f.celdas[1]),
    cuit: vacio(f.celdas[3]),
    condicion_iva: vacio(f.celdas[2]),
    activo: true, created_at: ahora, updated_at: ahora
  }))

// ---------- Detalle de operaciones y presupuestos ----------
const detalles = leer('sistema-actual/rubia-detalles.json')
const HOY = new Date()
const porDominio = new Map(vehiculos.filter((v) => v.dominio).map((v) => [v.dominio.toUpperCase(), v]))
const porChasis = new Map(vehiculos.filter((v) => v.chasis_nro).map((v) => [v.chasis_nro.toUpperCase(), v]))
const telefonoPorDni = new Map(listados.l_cliente.filas.flatMap((f) => [f.celdas[3], f.celdas[4]].map((doc) => [(doc || '').replace(/\D/g, ''), vacio(f.celdas[2])])).filter(([doc]) => doc))

/** Importes sueltos: «$ 1.234,56», «USD 900,00» o «$ 12.000.000». */
const montos = (t) => [...(t || '').matchAll(/(\$|USD)\s*([\d.]+)(?:,(\d{2}))?/g)].map((m) => ({ moneda: m[1] === 'USD' ? 'USD' : 'ARS', monto: Number(m[2].replace(/\./g, '') + '.' + (m[3] || '00')) }))
const enMoneda = (t, moneda) => montos(t).find((x) => x.moneda === moneda)?.monto ?? null
const entero = (t) => {
  const n = Number((t || '').replace(/\D/g, ''))
  return t && /\d/.test(t) && Number.isFinite(n) ? n : null
}
const anioValido = (t) => {
  const n = entero(t)
  return n && n >= 1950 && n <= 2100 ? n : null
}
const MEDIOS = { Efectivo: 'efectivo', Transferencia: 'transferencia', Tarjeta: 'tarjeta', 'Mercado Pago': 'mercadopago' }

// Año, km y costo de compra que el listado no traía: salen del detalle.
const extra = new Map()
const anotar = (v, dato) => v && extra.set(v.id, { ...dato, ...Object.fromEntries(Object.entries(extra.get(v.id) || {}).filter(([, x]) => x != null)) })

const operaciones = []
const opsSinVehiculo = []
const compradores = new Map()
for (const d of detalles.filter((x) => x.k === 'op')) {
  const lineas = d.txt.split('\n')
  const campo = (k) => lineas.find((l) => l.startsWith(k + ':'))?.slice(k.length + 1).trim() ?? null
  const tipo = (campo('Tipo de Operación') || '').toLowerCase()
  const [dominio = '', chasis = ''] = (campo('Dominio / Chasis') || '').split('/').map((x) => x.trim().toUpperCase())
  const vehiculo = porDominio.get(dominio) || porChasis.get(chasis) || null
  const total = montos(campo('Total de la operación'))[0] || null
  const fila = listados.l_operacion.filas.find((f) => f.attrs['data-operacion'] === d.id)
  const dia = fecha(fila?.celdas[1]) || fecha(campo('Fecha'))
  anotar(vehiculo, {
    anio: anioValido(campo('Año')),
    km: entero(campo('Kilometraje')),
    costo_compra: tipo === 'compra' && total && vehiculo && total.moneda === vehiculo.moneda ? total.monto : null
  })
  if (tipo !== 'venta' && tipo !== 'permuta') continue
  const confirmada = /Confirmada/.test(fila?.celdas[5] || '')
  const dni = (campo('ID Cliente') || '').replace(/\D/g, '')
  if (confirmada && dni && dia) compradores.set(dni, [...(compradores.get(dni) || []), dia])
  if (!vehiculo) {
    opsSinVehiculo.push(d.id)
    continue
  }
  const venta = montos(campo('Precio de venta'))[0] || total
  const moneda = venta?.moneda ?? 'ARS'

  // Formas de pago: una línea con el nombre y debajo el importe o las cuotas.
  const dolar = montos(campo('Valor dólar de la operación'))[0]?.monto || null
  const pagos = []
  const otros = []
  let cuotas = 0
  let credito = 0
  const desde = lineas.indexOf('Importe |')
  let forma = null
  for (let i = desde + 1; desde >= 0 && i < lineas.length && lineas[i].endsWith('|'); i++) {
    const l = lineas[i].slice(0, -1).trim()
    if (l === 'Marca') break
    if (/^Cuota \d+/.test(l)) cuotas++
    if (/^(\$|USD|Cuota )/.test(l)) {
      const m = montos(l)[0]
      const medio = MEDIOS[forma] || (/^Cheque/.test(forma || '') ? 'cheque' : null)
      // Un pago en la otra moneda se pasa con el dólar que el sistema anterior guardó para esa operación.
      const convertido = m && m.moneda !== moneda && dolar ? Math.round((moneda === 'ARS' ? m.monto * dolar : m.monto / dolar) * 100) / 100 : null
      if (medio && m && m.moneda === moneda) pagos.push({ id: `${d.id}-${pagos.length + 1}`, fecha: dia, medio, monto: m.monto, nota: '' })
      else if (medio && convertido != null) pagos.push({ id: `${d.id}-${pagos.length + 1}`, fecha: dia, medio, monto: convertido, nota: `${l} al dólar de la operación` })
      else {
        // Créditos y cuotas no son cobros: cuentan como financiado.
        if (/^Crédito/.test(forma || '') && m && m.moneda === moneda) credito += m.monto
        otros.push(`${forma || 'Pago'}: ${l}`)
      }
    } else forma = l
  }

  // Permuta: tabla de 7 columnas al final del resumen.
  const p = lineas.indexOf('Valor permuta |')
  const celdasPermuta = p >= 0 ? lineas.slice(p + 1).filter((l) => l.endsWith('|')).map((l) => l.slice(0, -1).trim()) : []
  const tomados = []
  for (let i = 0; i + 6 < celdasPermuta.length; i += 7) tomados.push(celdasPermuta.slice(i, i + 7))
  const primero = tomados[0]
  const permuta = primero
    ? { marca: primero[0], modelo: `${primero[1]} ${primero[2]}`.trim(), anio: anioValido(primero[4]), dominio: primero[5], km: entero(primero[3]), valor: enMoneda(campo('Monto Permuta'), moneda) ?? 0 }
    : null
  for (const t of tomados) anotar(porDominio.get(t[5].toUpperCase()), { anio: anioValido(t[4]), km: entero(t[3]), costo_compra: null })

  // El total del sistema anterior ya incluye el patentamiento: el precio es lo que queda.
  const gastos = enMoneda(campo('Total de patentamiento'), moneda) ?? 0
  const totalEnMoneda = enMoneda(campo('Total de la operación'), moneda)
  const precio = totalEnMoneda != null && totalEnMoneda >= gastos ? totalEnMoneda - gastos : (venta?.monto ?? 0)

  const notas = [
    `Importada del sistema anterior (operación Nº ${campo('Operación Nº')}, ${tipo}).`,
    campo('Total de la operación') ? `Total: ${campo('Total de la operación')}` : null,
    campo('Valor dólar de la operación') ? `Dólar de la operación: ${campo('Valor dólar de la operación')}` : null,
    ...otros,
    ...tomados.slice(1).map((t) => `Otra permuta: ${t.join(' ')}`)
  ].filter(Boolean)

  operaciones.push({
    id: `operacion-${d.id}`,
    numero: `ANT-${campo('Operación Nº')}`,
    estado: confirmada ? 'entregada' : 'presupuesto',
    vehiculo_id: vehiculo.id,
    vehiculo_desc: `${campo('Marca') || ''} ${campo('Modelo') || ''}`.trim(),
    cliente_nombre: campo('Nombre') || 'Sin nombre',
    cliente_dni: dni || null,
    cliente_telefono: telefonoPorDni.get(dni) ?? null,
    cliente_email: null,
    vendedor: campo('Vendedor'),
    moneda,
    precio,
    descuento: 0,
    gastos_transferencia: gastos,
    permuta,
    permuta_vehiculo_id: permuta ? (porDominio.get(permuta.dominio.toUpperCase())?.id ?? null) : null,
    financiado: enMoneda(campo('Monto financiado'), moneda) || credito,
    cuotas: cuotas || null,
    tna: null, entidad: null,
    pagos,
    reserva_vence: null,
    fecha_entrega: confirmada ? dia : null,
    foto_entrega: null, publicar_entrega: false, tramite_id: null,
    notas: notas.join('\n'),
    historial: [{ fecha: ahora, quien: 'Importación', texto: 'Operación traída del sistema anterior.' }],
    creado_en: dia ? `${dia}T12:00:00.000Z` : ahora,
    version: 1
  })
}

// Presupuestos → consultas. El sistema anterior no dice cómo terminaron: se deduce.
const catalogoPorNombre = new Map(vehiculos.filter((v) => v.origen === 'catalogo').map((v) => [`${v.marca} ${v.modelo}`.toUpperCase(), v]))
const filaPresupuesto = new Map(listados.l_clientePotencial.tablas.flatMap((t) => t.filas.map((f) => [f.attrs['data-cliv'], f])))
const PRIORIDAD = ['Alta', 'Media', 'Baja']
const consultas = detalles.filter((x) => x.k === 'pot').map((d) => {
  const lineas = d.txt.split('\n')
  const enLinea = (k) => lineas.find((l) => l.startsWith(k + ':'))?.slice(k.length + 1).trim() || null
  const debajo = (k) => {
    const i = lineas.indexOf(k + ':')
    return i >= 0 ? lineas[i + 1] : null
  }
  const nombre = lineas[lineas.indexOf('Datos del Cliente') + 1] || 'Sin nombre'
  // La fecha del impreso es la del día en que se imprime: la real está en el listado.
  const fila = filaPresupuesto.get(d.id)
  const dia = fecha(fila?.celdas[2])
  const dni = (enLinea('DNI') || '').replace(/\D/g, '')
  const desc = [debajo('Marca'), debajo('Modelo'), debajo('Versión')].filter(Boolean).join(' ')
  const vehiculo = porDominio.get((debajo('Dominio') || '').toUpperCase()) || catalogoPorNombre.get(desc.toUpperCase()) || null
  if (vehiculo?.dominio) anotar(vehiculo, { anio: anioValido(debajo('Año')), km: entero(debajo('Kilómetros')), costo_compra: null })
  const compro = dia && (compradores.get(dni) || []).some((f) => f >= dia)
  const dias = dia ? (HOY - new Date(dia)) / 86400000 : Infinity
  const permuta = debajo('Vehículo/s de Permuta')
  return {
    id: `presupuesto-${d.id}`,
    estado: compro ? 'cerrada' : dias <= 60 ? 'contactada' : 'perdida',
    canal: 'salon',
    nombre,
    telefono: enLinea('Tel') || telefonoPorDni.get(dni) || '-',
    email: enLinea('Email'),
    mensaje: [
      `Presupuesto Nº ${enLinea('Número')} por ${desc}.`,
      `Precio: ${debajo('Precio de Venta') || '-'} · Gastos: ${debajo('Patentamiento / Gastos') || '-'} · Total: ${debajo('Total') || '-'}`,
      permuta && permuta !== 'Subtotal:' ? `Ofrece en permuta: ${permuta}` : null
    ].filter(Boolean).join('\n'),
    vehiculo_id: vehiculo?.id ?? null,
    vehiculo_desc: desc || null,
    vendedor: vacio(fila?.celdas[3]),
    proximo_contacto: null,
    notas: [`Prioridad: ${PRIORIDAD[d.pri] ?? '-'}`, dni ? `DNI: ${dni}` : null, debajo('Observaciones')].filter(Boolean).join(' · '),
    creado_en: dia ? `${dia}T12:00:00.000Z` : ahora,
    version: 1
  }
})

// Los datos nuevos solo completan lo que el vehículo no tenía.
const completar = [...extra].map(([id, e]) => ({ id, anio: e.anio ?? null, km: e.km ?? null, costo_compra: e.costo_compra ?? null })).filter((e) => e.anio != null || e.km != null || e.costo_compra != null)

// ---------- Resumen ----------
const contar = (lista, clave) => lista.reduce((o, x) => ((o[x[clave]] = (o[x[clave]] || 0) + 1), o), {})
const repetidos = (lista) => lista.length - new Set(lista.map((x) => x.id)).size
console.log(`Vehículos: ${vehiculos.length}`)
console.log('  por origen:', contar(vehiculos, 'origen'))
console.log('  por estado:', contar(vehiculos, 'estado'))
console.log('  por moneda:', contar(vehiculos, 'moneda'))
console.log(`  publicados: ${vehiculos.filter((v) => v.publicado).length} · sin precio: ${vehiculos.filter((v) => v.precio == null).length} · sin año: ${vehiculos.filter((v) => v.anio == null).length} · sin fotos: ${vehiculos.filter((v) => !v.fotos.length).length}`)
console.log(`  con fecha de ingreso: ${vehiculos.filter((v) => v.fecha_ingreso).length} · con consignante: ${vehiculos.filter((v) => v.consignante_nombre).length}`)
console.log(`Clientes: ${clientes.length} · con CUIT: ${clientes.filter((c) => c.condicion_iva == null).length} · sin teléfono: ${clientes.filter((c) => !c.telefono).length}`)
console.log(`Proveedores: ${proveedores.length} · con CUIT: ${proveedores.filter((p) => p.cuit).length}`)
console.log(`Ids repetidos: vehículos ${repetidos(vehiculos)}, clientes ${repetidos(clientes)}, proveedores ${repetidos(proveedores)}`)
console.log(`Operaciones (ventas y permutas): ${operaciones.length} · sin vehículo encontrado: ${opsSinVehiculo.length}`)
console.log('  por estado:', contar(operaciones, 'estado'), 'por moneda:', contar(operaciones, 'moneda'))
console.log(`  con permuta: ${operaciones.filter((o) => o.permuta).length} · con pagos: ${operaciones.filter((o) => o.pagos.length).length} · precio en cero: ${operaciones.filter((o) => !o.precio).length} · sin teléfono: ${operaciones.filter((o) => !o.cliente_telefono).length}`)
console.log(`Consultas (presupuestos): ${consultas.length} · con vehículo: ${consultas.filter((c) => c.vehiculo_id).length}`)
console.log('  por estado:', contar(consultas, 'estado'))
console.log(`Vehículos a completar: ${completar.length} (año ${completar.filter((e) => e.anio != null).length}, km ${completar.filter((e) => e.km != null).length}, costo ${completar.filter((e) => e.costo_compra != null).length})`)
console.log(`Ids repetidos: operaciones ${repetidos(operaciones)}, consultas ${repetidos(consultas)}`)

const cierran = operaciones.filter((o) => { const pg = o.pagos.reduce((a, x) => a + x.monto, 0) + (o.permuta?.valor || 0) + o.financiado; return Math.abs(pg - o.precio - o.gastos_transferencia) <= 1 }).length
console.log(`  cuenta cerrada (pagos + permuta + financiado = total): ${cierran} de ${operaciones.length}`)

if (!APLICAR) {
  console.log('\nPrueba: no se escribió nada. Para cargar: node scripts/importar-sistema-anterior.mjs --aplicar')
  process.exit(0)
}

// ---------- Carga ----------
const env = fs.existsSync(path.join(raiz, '.env.local'))
  ? Object.fromEntries(
      fs.readFileSync(path.join(raiz, '.env.local'), 'utf8').split(/\r?\n/)
        .map((l) => /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(l)).filter(Boolean)
        .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')])
    )
  : {}
const url = process.env.SUPABASE_DB_URL || env.SUPABASE_DB_URL
if (!url) throw new Error('Falta SUPABASE_DB_URL en .env.local')
if (PROYECTOS_PROHIBIDOS.some((p) => url.includes(p))) throw new Error('Esa conexión es del sistema de origen: no se toca.')

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
const db = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } })
await db.connect()
try {
  await db.query('begin')
  const cuenta = async (tabla) => (await db.query(`select count(*)::int n from ${tabla}`)).rows[0].n
  const cargar = async (tabla, filas) => {
    if (await cuenta(tabla)) return console.log(`${tabla}: ya tiene datos, no se toca`)
    const lista = Object.keys(filas[0]).join(', ')
    await db.query(`insert into ${tabla} (${lista}) select ${lista} from jsonb_populate_recordset(null::${tabla}, $1::jsonb)`, [JSON.stringify(filas)])
    console.log(`${tabla}: ${filas.length} filas`)
  }
  await cargar('rm_vehiculos', vehiculos)
  await cargar('clientes', clientes)
  await cargar('proveedores', proveedores)
  // Los ids vienen del sistema anterior: el contador sigue desde el más alto.
  for (const t of ['clientes', 'proveedores']) await db.query(`select setval(pg_get_serial_sequence('public.${t}', 'id'), (select max(id) from public.${t}))`)
  await cargar('rm_operaciones', operaciones)
  await cargar('rm_consultas', consultas)
  const r = await db.query(
    `update rm_vehiculos v set anio = coalesce(v.anio, e.anio), km = coalesce(v.km, e.km), costo_compra = coalesce(v.costo_compra, e.costo_compra)
     from jsonb_to_recordset($1::jsonb) as e(id text, anio int, km int, costo_compra numeric)
     where v.id = e.id and (v.anio is null and e.anio is not null or v.km is null and e.km is not null or v.costo_compra is null and e.costo_compra is not null)`,
    [JSON.stringify(completar)]
  )
  console.log(`rm_vehiculos: ${r.rowCount} completados con año, km o costo`)
  await db.query('commit')
  console.log('Carga completa.')
} catch (e) {
  await db.query('rollback')
  console.error('No se cargó nada:', e.message)
  process.exitCode = 1
} finally {
  await db.end()
}
