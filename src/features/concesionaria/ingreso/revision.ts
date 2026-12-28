import { ETIQUETA_AREA, type AreaOrden } from '../areas'
import { formatoFecha, hoy, nuevoId } from '../logica'
import { ordenVacia } from '../taller'
import type { OrdenTaller, Vehiculo } from '../tipos'

/** Revisión de ingreso: las partes que se tocan en el auto 3D, qué se les puede marcar y qué órdenes salen de ahí. */

export type Capa = 'fuera' | 'dentro' | 'mecanica' | 'motor' | 'electricidad'
export type Marca = { estado: 'revisar' | 'reparar'; fallas: string[] }
export type Marcas = Partial<Record<ParteId, Marca>>
export type Silueta = 'auto' | 'suv' | 'pickup'

const CHAPA = ['Rayón', 'Abolladura', 'Pintura', 'Óxido', 'Cambiar']
const VIDRIO = ['Rajado', 'Picadura', 'Burlete', 'Cambiar']
const LUZ = ['No enciende', 'Opaco', 'Rajado', 'Cambiar']
const RUEDA = ['Cubierta gastada', 'Pinchada', 'Llanta golpeada', 'Alinear']
const TELA = ['Manchado', 'Roto', 'Olor', 'Mecanismo']

const def = <T extends string>(id: T, nombre: string, capa: Capa, grupo: string, area: AreaOrden, fallas: string[]) => ({ id, nombre, capa, grupo, area, fallas })

/** Izquierda y derecha son las de quien maneja. */
export const PARTES = [
  def('paragolpes-del', 'Paragolpes delantero', 'fuera', 'Frente', 'chapa-pintura', CHAPA),
  def('capot', 'Capot', 'fuera', 'Frente', 'chapa-pintura', CHAPA),
  def('parabrisas', 'Parabrisas', 'fuera', 'Frente', 'chapa-pintura', VIDRIO),
  def('faro-i', 'Faro izquierdo', 'fuera', 'Frente', 'mecanica', LUZ),
  def('faro-d', 'Faro derecho', 'fuera', 'Frente', 'mecanica', LUZ),
  def('guardabarros-i', 'Guardabarros izquierdo', 'fuera', 'Lado izquierdo', 'chapa-pintura', CHAPA),
  def('puerta-di', 'Puerta delantera izquierda', 'fuera', 'Lado izquierdo', 'chapa-pintura', CHAPA),
  def('puerta-ti', 'Puerta trasera izquierda', 'fuera', 'Lado izquierdo', 'chapa-pintura', CHAPA),
  def('lateral-i', 'Lateral trasero izquierdo', 'fuera', 'Lado izquierdo', 'chapa-pintura', CHAPA),
  def('vidrios-i', 'Vidrios izquierdos', 'fuera', 'Lado izquierdo', 'chapa-pintura', VIDRIO),
  def('espejo-i', 'Espejo izquierdo', 'fuera', 'Lado izquierdo', 'chapa-pintura', ['Rajado', 'Suelto', 'Pintura', 'Cambiar']),
  def('rueda-di', 'Rueda delantera izquierda', 'fuera', 'Lado izquierdo', 'mecanica', RUEDA),
  def('rueda-ti', 'Rueda trasera izquierda', 'fuera', 'Lado izquierdo', 'mecanica', RUEDA),
  def('guardabarros-d', 'Guardabarros derecho', 'fuera', 'Lado derecho', 'chapa-pintura', CHAPA),
  def('puerta-dd', 'Puerta delantera derecha', 'fuera', 'Lado derecho', 'chapa-pintura', CHAPA),
  def('puerta-td', 'Puerta trasera derecha', 'fuera', 'Lado derecho', 'chapa-pintura', CHAPA),
  def('lateral-d', 'Lateral trasero derecho', 'fuera', 'Lado derecho', 'chapa-pintura', CHAPA),
  def('vidrios-d', 'Vidrios derechos', 'fuera', 'Lado derecho', 'chapa-pintura', VIDRIO),
  def('espejo-d', 'Espejo derecho', 'fuera', 'Lado derecho', 'chapa-pintura', ['Rajado', 'Suelto', 'Pintura', 'Cambiar']),
  def('rueda-dd', 'Rueda delantera derecha', 'fuera', 'Lado derecho', 'mecanica', RUEDA),
  def('rueda-td', 'Rueda trasera derecha', 'fuera', 'Lado derecho', 'mecanica', RUEDA),
  def('techo', 'Techo', 'fuera', 'Atrás y arriba', 'chapa-pintura', CHAPA),
  def('luneta', 'Luneta', 'fuera', 'Atrás y arriba', 'chapa-pintura', VIDRIO),
  def('baul', 'Baúl o portón', 'fuera', 'Atrás y arriba', 'chapa-pintura', [...CHAPA, 'Cerradura']),
  def('piloto-i', 'Luz trasera izquierda', 'fuera', 'Atrás y arriba', 'mecanica', LUZ),
  def('piloto-d', 'Luz trasera derecha', 'fuera', 'Atrás y arriba', 'mecanica', LUZ),
  def('paragolpes-tras', 'Paragolpes trasero', 'fuera', 'Atrás y arriba', 'chapa-pintura', CHAPA),

  def('motor', 'Motor en general', 'mecanica', 'Motor y transmisión', 'mecanica', ['Service', 'Pérdida', 'Ruido', 'No arranca', 'Testigo']),
  def('bateria', 'Batería', 'electricidad', 'Carga y arranque', 'mecanica', ['Descargada', 'Bornes', 'Cambiar']),
  def('radiador', 'Radiador y aire', 'mecanica', 'Motor y transmisión', 'mecanica', ['Pérdida', 'Levanta temperatura', 'Aire no enfría']),
  def('caja', 'Caja y embrague', 'mecanica', 'Motor y transmisión', 'mecanica', ['Embrague', 'Cambios duros', 'Ruido', 'Pérdida']),
  def('escape', 'Escape', 'mecanica', 'Escape y combustible', 'mecanica', ['Ruido', 'Pinchado', 'Humo', 'Suelto']),
  def('frenos-del', 'Frenos delanteros', 'mecanica', 'Frenos, suspensión y dirección', 'mecanica', ['Pastillas', 'Discos', 'Ruido', 'Líquido']),
  def('frenos-tras', 'Frenos traseros', 'mecanica', 'Frenos, suspensión y dirección', 'mecanica', ['Pastillas', 'Discos', 'Freno de mano', 'Ruido']),
  def('susp-del', 'Suspensión delantera', 'mecanica', 'Frenos, suspensión y dirección', 'mecanica', ['Amortiguadores', 'Bujes', 'Ruido', 'Tren delantero']),
  def('susp-tras', 'Suspensión trasera', 'mecanica', 'Frenos, suspensión y dirección', 'mecanica', ['Amortiguadores', 'Bujes', 'Ruido']),
  def('direccion', 'Dirección', 'mecanica', 'Frenos, suspensión y dirección', 'mecanica', ['Juego', 'Dura', 'Ruido', 'Pérdida']),
  def('tanque', 'Tanque de combustible', 'mecanica', 'Escape y combustible', 'mecanica', ['Pérdida', 'Bomba', 'Olor']),
  def('pedales', 'Pedales', 'dentro', 'Interior', 'mecanica', ['Duro', 'Flojo', 'Gomas gastadas']),
  def('tablero', 'Tablero', 'dentro', 'Interior', 'mecanica', ['Testigo encendido', 'No funciona', 'Rajado', 'Airbag']),
  def('volante', 'Volante', 'dentro', 'Interior', 'detailing', ['Gastado', 'Bocina', 'Mandos', 'Forrar']),
  def('consola', 'Consola y palanca', 'dentro', 'Interior', 'detailing', ['Rota', 'Manchada', 'Freno de mano', 'Pomo gastado']),
  def('cinturones', 'Cinturones', 'dentro', 'Interior', 'mecanica', ['Trabado', 'No engancha', 'Cortado']),
  def('paneles', 'Paneles de puerta', 'dentro', 'Interior', 'detailing', ['Manchado', 'Roto', 'Levantavidrios', 'Manija']),
  def('auxilio', 'Rueda de auxilio y crique', 'dentro', 'Interior', 'mecanica', ['Falta', 'Pinchada', 'Falta crique']),
  def('audio', 'Audio y pantalla', 'dentro', 'Interior', 'equipamiento', ['No enciende', 'Parlantes', 'Cámara', 'Instalar']),
  def('asientos-del', 'Asientos delanteros', 'dentro', 'Interior', 'detailing', TELA),
  def('asientos-tras', 'Asientos traseros', 'dentro', 'Interior', 'detailing', TELA),
  def('piso', 'Piso y alfombras', 'dentro', 'Interior', 'lavadero', ['Lavar', 'Manchado', 'Humedad', 'Faltan alfombras']),

  def('m-tapa', 'Tapa de válvulas', 'motor', 'Tapa de cilindros', 'mecanica', ['Pérdida de aceite', 'Junta', 'Rajada']),
  def('m-bujias', 'Bujías y bobinas', 'motor', 'Tapa de cilindros', 'mecanica', ['Cambiar', 'Falla un cilindro', 'Bobina']),
  def('m-levas', 'Árbol de levas', 'motor', 'Tapa de cilindros', 'mecanica', ['Ruido', 'Desgaste', 'Retén']),
  def('m-valvulas', 'Válvulas', 'motor', 'Tapa de cilindros', 'mecanica', ['Regular', 'Quemada', 'Ruido']),
  def('m-culata', 'Tapa de cilindros', 'motor', 'Tapa de cilindros', 'mecanica', ['Rajada', 'Rectificar', 'Pérdida']),
  def('m-junta', 'Junta de tapa', 'motor', 'Tapa de cilindros', 'mecanica', ['Quemada', 'Mezcla agua y aceite', 'Cambiar']),
  def('m-block', 'Block', 'motor', 'Block', 'mecanica', ['Pérdida', 'Rajado', 'Baja compresión']),
  def('m-pistones', 'Pistones y bielas', 'motor', 'Block', 'mecanica', ['Aros', 'Quema aceite', 'Golpeteo']),
  def('m-ciguenal', 'Cigüeñal', 'motor', 'Block', 'mecanica', ['Ruido', 'Retén', 'Rectificar']),
  def('m-carter', 'Cárter y aceite', 'motor', 'Block', 'mecanica', ['Cambiar aceite', 'Pérdida', 'Golpeado']),
  def('m-filtro-aceite', 'Filtro de aceite', 'motor', 'Block', 'mecanica', ['Cambiar', 'Pérdida']),
  def('m-distribucion', 'Correa de distribución', 'motor', 'Correas y accesorios', 'mecanica', ['Cambiar kit', 'Ruido', 'Tensor']),
  def('m-correa', 'Correa de accesorios', 'motor', 'Correas y accesorios', 'mecanica', ['Cambiar', 'Chilla', 'Tensor']),
  def('m-agua', 'Bomba de agua', 'motor', 'Correas y accesorios', 'mecanica', ['Pérdida', 'Ruido', 'Cambiar']),
  def('m-termostato', 'Termostato y mangueras', 'motor', 'Correas y accesorios', 'mecanica', ['Pérdida', 'Levanta temperatura', 'Cambiar']),
  def('m-alternador', 'Alternador', 'motor', 'Correas y accesorios', 'mecanica', ['No carga', 'Ruido', 'Cambiar']),
  def('m-compresor', 'Compresor de aire', 'motor', 'Correas y accesorios', 'mecanica', ['No enfría', 'Ruido', 'Pérdida']),
  def('m-arranque', 'Burro de arranque', 'motor', 'Correas y accesorios', 'mecanica', ['No gira', 'Ruido', 'Cambiar']),
  def('m-admision', 'Múltiple de admisión', 'motor', 'Admisión y escape', 'mecanica', ['Limpiar', 'Entrada de aire', 'Mariposa']),
  def('m-inyectores', 'Inyectores', 'motor', 'Admisión y escape', 'mecanica', ['Limpiar', 'Pérdida', 'Cambiar']),
  def('m-filtro-aire', 'Filtro de aire', 'motor', 'Admisión y escape', 'mecanica', ['Cambiar', 'Sucio', 'Caja rota']),
  def('m-escape', 'Múltiple de escape', 'motor', 'Admisión y escape', 'mecanica', ['Pérdida', 'Rajado', 'Junta']),
  def('m-turbo', 'Turbo', 'motor', 'Admisión y escape', 'mecanica', ['Silba', 'Humo', 'Pérdida de aceite', 'No carga presión']),
  def('m-volante', 'Volante y embrague', 'motor', 'Transmisión y apoyos', 'mecanica', ['Embrague patina', 'Vibra', 'Cambiar kit']),
  def('m-soportes', 'Patas de motor', 'motor', 'Transmisión y apoyos', 'mecanica', ['Vibra', 'Rota', 'Cambiar']),

  def('transmision', 'Semiejes y transmisión', 'mecanica', 'Motor y transmisión', 'mecanica', ['Ruido al doblar', 'Fuelle roto', 'Vibra', 'Pérdida']),
  def('depositos', 'Depósitos de agua', 'mecanica', 'Motor y transmisión', 'mecanica', ['Falta líquido', 'Pérdida', 'Tapa']),
  def('catalizador', 'Catalizador', 'mecanica', 'Escape y combustible', 'mecanica', ['Tapado', 'Ruido', 'Falta', 'Testigo']),
  def('servofreno', 'Bomba y cañerías de freno', 'mecanica', 'Frenos, suspensión y dirección', 'mecanica', ['Pedal duro', 'Pérdida', 'Cambiar líquido', 'ABS']),
  def('mazas', 'Mazas y rodamientos', 'mecanica', 'Frenos, suspensión y dirección', 'mecanica', ['Zumbido', 'Juego', 'Cambiar']),
  def('chasis', 'Chasis y puentes', 'mecanica', 'Frenos, suspensión y dirección', 'chapa-pintura', ['Golpeado', 'Óxido', 'Torcido', 'Soldar']),
  def('arranque-carga', 'Circuito de carga y arranque', 'electricidad', 'Carga y arranque', 'mecanica', ['No carga', 'No da arranque', 'Consumo en reposo', 'Masa floja']),
  def('fusibles', 'Fusibles y relés', 'electricidad', 'Carga y arranque', 'mecanica', ['Fusible quemado', 'Relé', 'Falso contacto']),
  def('ramal', 'Instalación eléctrica', 'electricidad', 'Carga y arranque', 'mecanica', ['Corto', 'Cable cortado', 'Ficha sulfatada', 'Empalme mal hecho']),
  def('computadora', 'Computadora del motor', 'electricidad', 'Electrónica', 'mecanica', ['Escanear', 'Testigo', 'No comunica', 'Reprogramar']),
  def('sensores', 'Sensores de rueda y ABS', 'electricidad', 'Electrónica', 'mecanica', ['Testigo ABS', 'Cable cortado', 'Cambiar']),
  def('airbag', 'Airbags', 'electricidad', 'Electrónica', 'mecanica', ['Testigo', 'Faltante', 'Activado']),
  def('escaner', 'Conector de escáner', 'electricidad', 'Electrónica', 'mecanica', ['Escanear', 'No comunica', 'Roto']),
  def('instrumental', 'Instrumental', 'electricidad', 'Electrónica', 'mecanica', ['Testigo encendido', 'Aguja trabada', 'Sin luz', 'Kilometraje']),
  def('luces-del', 'Lámparas delanteras', 'electricidad', 'Luces', 'mecanica', ['Bajas', 'Altas', 'Giro', 'Regular altura']),
  def('luces-tras', 'Lámparas traseras', 'electricidad', 'Luces', 'mecanica', ['Posición', 'Freno', 'Giro', 'Marcha atrás']),
  def('luces-int', 'Luces interiores', 'electricidad', 'Luces', 'mecanica', ['No enciende', 'Queda prendida', 'Cambiar']),
  def('levantavidrios', 'Levantavidrios', 'electricidad', 'Confort', 'mecanica', ['No sube', 'Lento', 'Botonera', 'Ruido']),
  def('cierre', 'Cierre y alarma', 'electricidad', 'Confort', 'equipamiento', ['No cierra', 'Control remoto', 'Alarma', 'Instalar']),
  def('limpia', 'Limpiaparabrisas', 'electricidad', 'Confort', 'mecanica', ['Escobillas', 'No anda', 'Sin agua']),
  def('clima-elec', 'Forzador del clima', 'electricidad', 'Confort', 'mecanica', ['No sopla', 'Una sola velocidad', 'Ruido']),
  def('bocina', 'Bocina', 'electricidad', 'Confort', 'mecanica', ['No suena', 'Suena sola', 'Débil']),
  def('camara', 'Cámara y sensores de estacionar', 'electricidad', 'Confort', 'equipamiento', ['No enciende', 'Sensor roto', 'Instalar'])
] as const
export type ParteId = (typeof PARTES)[number]['id']
export type Parte = { id: ParteId; nombre: string; capa: Capa; grupo: string; area: AreaOrden; fallas: readonly string[] }

export const PARTE = Object.fromEntries(PARTES.map((p) => [p.id, p])) as unknown as Record<ParteId, Parte>
export const marcadas = (m: Marcas): Parte[] => (PARTES as readonly Parte[]).filter((p) => m[p.id])

/** Marcar una falla sobre una parte sana la pasa a reparar: tocar una sola vez alcanza. */
export function alternarFalla(m: Marcas, id: ParteId, falla: string): Marcas {
  const previa = m[id]
  const fallas = previa?.fallas.includes(falla) ? previa.fallas.filter((f) => f !== falla) : [...(previa?.fallas ?? []), falla]
  return { ...m, [id]: { estado: previa?.estado ?? 'reparar', fallas } }
}
export function marcar(m: Marcas, id: ParteId, estado: Marca['estado'] | null): Marcas {
  const { [id]: previa, ...resto } = m
  return estado ? { ...m, [id]: { estado, fallas: previa?.fallas ?? [] } } : (resto as Marcas)
}

export const textoMarca = (p: Parte, m: Marca): string =>
  `${m.estado === 'reparar' ? 'Reparar' : 'Revisar'}: ${p.nombre.toLowerCase()}${m.fallas.length ? ` (${m.fallas.join(', ').toLowerCase()})` : ''}`

/** Lo marcado, junto por el área del taller que lo resuelve. */
export function porArea(m: Marcas): Array<{ area: AreaOrden; partes: Parte[] }> {
  const grupos = new Map<AreaOrden, Parte[]>()
  for (const p of marcadas(m)) grupos.set(p.area, [...(grupos.get(p.area) ?? []), p])
  return [...grupos].map(([area, partes]) => ({ area, partes }))
}

export function notaRevision(m: Marcas, hoyISO = hoy()): string {
  const lineas = marcadas(m).map((p) => `- ${textoMarca(p, m[p.id]!)}`)
  return lineas.length ? `Revisión de ingreso ${formatoFecha(hoyISO)}:\n${lineas.join('\n')}` : ''
}

/** Una orden de reacondicionamiento por área: cada una ve solo su trabajo y puede avanzar en paralelo. */
export function ordenDeRevision(
  v: Pick<Vehiculo, 'id' | 'marca' | 'modelo' | 'anio' | 'dominio' | 'km' | 'moneda'>,
  { area, partes }: { area: AreaOrden; partes: Parte[] },
  m: Marcas
): Partial<OrdenTaller> {
  const textos = partes.map((p) => textoMarca(p, m[p.id]!))
  return {
    ...ordenVacia(), area, tipo: 'stock', vehiculo_id: v.id, marca: v.marca, modelo: v.modelo, anio: v.anio, dominio: v.dominio, km: v.km,
    moneda: v.moneda, cliente_nombre: 'Rubia Motors (stock)', motivo: `Revisión de ingreso, ${ETIQUETA_AREA[area]}: ${textos.join('; ')}.`,
    items: textos.map((descripcion) => ({ id: nuevoId(), tipo: 'mano_obra' as const, descripcion, cantidad: 1, precio: 0, aprobado: null }))
  }
}

/** Lo que se carga al recibir un vehículo en el taller. */
export type Recibido = ReturnType<typeof ordenVacia>

/**
 * Órdenes de un vehículo recibido: una por área con lo marcado. En `r.area` se abre también si no se marcó nada, o si es Equipamiento,
 * que no sale de la revisión. Lo marcado en áreas que el usuario no maneja queda en las notas.
 */
export function ordenesDeRecepcion(r: Recibido, grupos: ReturnType<typeof porArea>, m: Marcas, puede: (a: AreaOrden) => boolean): Recibido[] {
  const propios = grupos.filter((g) => puede(g.area))
  const ajenas = grupos.filter((g) => !puede(g.area)).flatMap((g) => g.partes.map((p) => `- ${ETIQUETA_AREA[g.area]}: ${textoMarca(p, m[p.id]!)}`))
  const base = {
    ...r, motivo: r.motivo.trim() || 'Revisión de lo marcado al recibirlo',
    notas: [r.notas, ajenas.length && `Para otras áreas:\n${ajenas.join('\n')}`].filter(Boolean).join('\n\n') || null
  }
  const ordenes = propios.map(({ area, partes }) => ({
    ...base, area,
    items: partes.map((p) => ({ id: nuevoId(), tipo: 'mano_obra' as const, descripcion: textoMarca(p, m[p.id]!), cantidad: 1, precio: 0, aprobado: null }))
  }))
  const falta = !ordenes.length || (r.area === 'equipamiento' && !ordenes.some((o) => o.area === r.area))
  return falta ? [{ ...base, items: [] }, ...ordenes] : ordenes
}

export const siluetaDeTipo = (tipo: string | null): Silueta => (/pick/i.test(tipo ?? '') ? 'pickup' : /suv|terreno|utilitario/i.test(tipo ?? '') ? 'suv' : 'auto')
