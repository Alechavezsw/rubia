import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { aPublico, esVisibleEnWeb, nombreVehiculo, nuevoId, resolverPaso, siguienteNumero, vehiculoVacio } from './logica'
import { AREA_INICIAL, type AreaId } from './areas'
import { prepararGuardado, puedeBorrar, puedeLeer, puedeVerCostos, puedeVerOrden, sinCostos } from './permisos'
import { aPublicoOrden, nuevoCodigo, ordenVacia, pasarOrden, responderPresupuesto, siguienteNumeroOrden } from './taller'
import type {
  Coleccion, Colecciones, Consulta, EntregaPublica, EstadoOperacion, EstadoOrden, Operacion, OrdenPublica, OrdenTaller, Tasacion, Vehiculo,
  VehiculoPublico
} from './tipos'

/**
 * Datos de la concesionaria. Con Supabase configurado pasan por /api/concesionaria;
 * sin él funciona en modo demostración: el catálogo real de la web y todo lo demás en este navegador.
 */
export const MODO_DEMO = !import.meta.env.VITE_SUPABASE_URL

const FOTOS_WEB_ANTERIOR = 'https://gestion.rubiamotors.com/images/'
export const EVENTO = 'rubia-datos'
const CLAVE = (col: Coleccion) => `rubia:demo:${col}`

// ---------- Demostración ----------
async function catalogoInicial(): Promise<Vehiculo[]> {
  const { default: filas } = await import('./datos/catalogoRubia.json')
  const base = Date.now()
  return filas.map((f, i) => {
    const catalogo = f.tipoReg === 'catalogo'
    return {
      ...vehiculoVacio(),
      id: `${f.tipoReg}-${f.id}`,
      condicion: f.condicion as Vehiculo['condicion'],
      origen: catalogo ? 'catalogo' : (f.origen as Vehiculo['origen']),
      estado: 'disponible',
      publicado: true,
      destacado: i < 8 && f.fotos.length > 0,
      marca: f.marca,
      modelo: f.modelo,
      dominio: f.dominio,
      tipo: f.tipo,
      anio: f.anio,
      km: f.km,
      moneda: f.moneda as Vehiculo['moneda'],
      precio: f.precio,
      fotos: f.fotos.map((x) => FOTOS_WEB_ANTERIOR + x),
      fecha_ingreso: null,
      creado_en: new Date(base - i * 60_000).toISOString(),
      version: 1
    }
  })
}

async function leerDemo<C extends Coleccion>(col: C): Promise<Colecciones[C][]> {
  const guardado = localStorage.getItem(CLAVE(col))
  if (guardado) {
    const filas = JSON.parse(guardado)
    // Órdenes guardadas antes de que existieran las áreas.
    return col === 'ordenes' ? filas.map((o: OrdenTaller) => ({ ...o, area: o.area ?? AREA_INICIAL })) : filas
  }
  if (col !== 'vehiculos') return []
  const inicial = await catalogoInicial()
  escribirDemo('vehiculos', inicial)
  return inicial as Colecciones[C][]
}

function escribirDemo<C extends Coleccion>(col: C, filas: Colecciones[C][]) {
  try {
    localStorage.setItem(CLAVE(col), JSON.stringify(filas))
  } catch {
    throw new Error('El navegador no tiene más lugar para la demostración. Con la base conectada este límite no existe.')
  }
}

/** Alta interna, sin reglas de rol: la usan los formularios públicos y los pasos de una operación. */
async function agregarDemo<C extends Coleccion>(col: C, fila: Colecciones[C]) {
  escribirDemo(col, [fila, ...(await leerDemo(col))])
}

export function borrarDemo() {
  // También lo del local de Equipamiento, que usa el mismo prefijo.
  for (const k of Object.keys(localStorage)) if (k.startsWith('rubia:demo:')) localStorage.removeItem(k)
  avisar()
}

// ---------- Servidor ----------
export async function pedir<T>(url: string, cuerpo?: unknown): Promise<T> {
  const token = localStorage.getItem('auth_token')
  const r = await fetch(url, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  })
  const datos = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(datos.error || `No se pudo completar (${r.status}).`)
  return datos as T
}
const API = '/api/concesionaria'

export const avisar = () => window.dispatchEvent(new Event(EVENTO))

export type Sesion = { rol: string; quien: string; areas?: AreaId[] }

// ---------- Operaciones sobre los datos ----------
export async function leer<C extends Coleccion>(col: C, s: Sesion): Promise<Colecciones[C][]> {
  if (!MODO_DEMO) return (await pedir<{ filas: Colecciones[C][] }>(`${API}?col=${col}`)).filas
  if (!puedeLeer(col, s)) throw new Error('Tu usuario no puede ver esto.')
  const filas = await leerDemo(col)
  if (col === 'ordenes') return (filas as OrdenTaller[]).filter((o) => puedeVerOrden(o, s)) as Colecciones[C][]
  return col === 'vehiculos' && !puedeVerCostos(s.rol) ? ((filas as Vehiculo[]).map(sinCostos) as Colecciones[C][]) : filas
}

export async function guardar<C extends Coleccion>(
  col: C,
  fila: Partial<Colecciones[C]> & { id?: string; version?: number },
  s: Sesion
): Promise<Colecciones[C]> {
  let out: Colecciones[C]
  if (!MODO_DEMO) out = (await pedir<{ fila: Colecciones[C] }>(API, { accion: 'guardar', col, fila })).fila
  else {
    const filas = await leerDemo(col)
    const i = fila.id ? filas.findIndex((x) => x.id === fila.id) : -1
    if (fila.id && i < 0) throw new Error('Ese registro ya no existe.')
    const anterior = i < 0 ? null : filas[i]
    if (anterior && fila.version !== anterior.version) throw new Error('Otra persona lo cambió recién. Volvé a abrirlo.')
    const datos = prepararGuardado(col, anterior, fila, s)
    if (anterior) out = { ...anterior, ...datos, version: anterior.version + 1 }
    else {
      const extra =
        col === 'operaciones' ? { estado: 'presupuesto', numero: siguienteNumero(filas as Operacion[]), historial: [], permuta_vehiculo_id: null, tramite_id: null, fecha_entrega: null }
        : col === 'ordenes' ? { numero: siguienteNumeroOrden(filas as OrdenTaller[]), codigo: nuevoCodigo(), fecha_entrega: null }
        : {}
      out = { ...datos, ...extra, id: nuevoId(), creado_en: new Date().toISOString(), version: 1 } as unknown as Colecciones[C]
    }
    escribirDemo(col, i < 0 ? [out, ...filas] : filas.map((x, j) => (j === i ? out : x)))
  }
  avisar()
  return out
}

export async function borrar(col: Coleccion, id: string, s: Sesion): Promise<void> {
  if (!MODO_DEMO) await pedir(API, { accion: 'borrar', col, id })
  else {
    if (!puedeBorrar(s.rol)) throw new Error('Solo administración o gerencia pueden borrar.')
    const filas = await leerDemo(col)
    if (col === 'operaciones' && (filas as Operacion[]).some((o) => o.id === id && o.estado !== 'presupuesto'))
      throw new Error('Una operación con movimientos no se borra: marcala como caída.')
    if (col === 'vehiculos' && (await leerDemo('operaciones')).some((o) => o.vehiculo_id === id))
      throw new Error('Tiene operaciones cargadas: dalo de baja en lugar de borrarlo.')
    escribirDemo(col, filas.filter((x) => x.id !== id) as never)
  }
  avisar()
}

export async function avanzar(id: string, destino: EstadoOperacion, s: Sesion): Promise<Operacion> {
  let out: Operacion
  if (!MODO_DEMO) out = (await pedir<{ fila: Operacion }>(API, { accion: 'avanzar', id, destino })).fila
  else {
    const ops = await leerDemo('operaciones')
    const o = ops.find((x) => x.id === id)
    if (!o) throw new Error('Esa operación ya no existe.')
    const vehiculos = await leerDemo('vehiculos')
    const paso = resolverPaso(o, vehiculos.find((v) => v.id === o.vehiculo_id), destino, s.quien)
    out = { ...paso.operacion, version: o.version + 1 }
    const cambiados = vehiculos.map((v) => (v.id === o.vehiculo_id && paso.vehiculo ? { ...v, ...paso.vehiculo, version: v.version + 1 } : v))
    escribirDemo('vehiculos', paso.ingreso ? [paso.ingreso, ...cambiados] : cambiados)
    if (paso.tramite) await agregarDemo('tramites', paso.tramite)
    escribirDemo('operaciones', ops.map((x) => (x.id === id ? out : x)))
  }
  avisar()
  return out
}

/** Cambio de estado de una orden de taller. */
export async function pasar(id: string, destino: EstadoOrden, s: Sesion): Promise<OrdenTaller> {
  let out: OrdenTaller
  if (!MODO_DEMO) out = (await pedir<{ fila: OrdenTaller }>(API, { accion: 'pasar', id, destino })).fila
  else {
    const filas = await leerDemo('ordenes')
    const o = filas.find((x) => x.id === id)
    if (!o) throw new Error('Esa orden ya no existe.')
    if (!puedeVerOrden(o, s)) throw new Error('Esa orden es de otra área.')
    out = { ...pasarOrden(o, destino, s.quien), version: o.version + 1 }
    escribirDemo('ordenes', filas.map((x) => (x.id === id ? out : x)))
  }
  avisar()
  return out
}

/** Achica la foto en el navegador y la sube. Devuelve la URL para guardar. */
export async function subirFoto(archivo: File): Promise<string> {
  const bmp = await createImageBitmap(archivo).catch(() => {
    throw new Error(`«${archivo.name}» no es una imagen que el navegador pueda abrir.`)
  })
  const escala = Math.min(1, (MODO_DEMO ? 900 : 1600) / Math.max(bmp.width, bmp.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(bmp.width * escala)
  lienzo.height = Math.round(bmp.height * escala)
  lienzo.getContext('2d')!.drawImage(bmp, 0, 0, lienzo.width, lienzo.height)
  const dato = lienzo.toDataURL('image/jpeg', MODO_DEMO ? 0.7 : 0.82)
  return MODO_DEMO ? dato : (await pedir<{ url: string }>(API, { accion: 'foto', dato })).url
}

// ---------- Hooks ----------
export function useSesion(): Sesion {
  const { usuario, nombreVisible } = useAuth()
  return { rol: usuario?.rol ?? '', quien: nombreVisible || usuario?.nombre || 'Equipo', areas: usuario?.areas }
}

export function useColeccion<C extends Coleccion>(col: C, activo = true) {
  const { rol, quien, areas } = useSesion()
  const claveAreas = areas?.join() ?? ''
  const [estado, setEstado] = useState<{ filas: Colecciones[C][]; cargando: boolean; error: string }>({ filas: [], cargando: true, error: '' })
  const recargar = useCallback(async () => {
    if (!activo) return
    try {
      const filas = await leer(col, { rol, quien, areas: claveAreas ? (claveAreas.split(',') as AreaId[]) : undefined })
      setEstado({ filas, cargando: false, error: '' })
    } catch (e) {
      setEstado((x) => ({ ...x, cargando: false, error: (e as Error).message }))
    }
  }, [col, rol, quien, claveAreas, activo])
  useEffect(() => {
    void recargar()
    const otraPestania = (e: StorageEvent) => e.key === CLAVE(col) && void recargar()
    const alVolver = () => document.visibilityState === 'visible' && void recargar()
    window.addEventListener(EVENTO, recargar)
    window.addEventListener('storage', otraPestania)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener(EVENTO, recargar)
      window.removeEventListener('storage', otraPestania)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [col, recargar])
  return { ...estado, recargar }
}

// ---------- Web pública ----------
const API_PUBLICA = '/api/concesionaria-publico'

export async function leerWeb(): Promise<{ vehiculos: VehiculoPublico[]; entregas: EntregaPublica[] }> {
  if (!MODO_DEMO) return pedir(API_PUBLICA)
  const [vehiculos, operaciones] = await Promise.all([leerDemo('vehiculos'), leerDemo('operaciones')])
  return {
    vehiculos: vehiculos.filter(esVisibleEnWeb).map(aPublico),
    entregas: operaciones
      .filter((o) => o.estado === 'entregada' && o.publicar_entrega && o.foto_entrega)
      .map((o) => ({ id: o.id, vehiculo: o.vehiculo_desc, foto: o.foto_entrega!, fecha: o.fecha_entrega }))
  }
}

export type ConsultaWeb = { nombre: string; telefono: string; email: string; mensaje: string; sitio: string; vehiculo?: VehiculoPublico }
export async function enviarConsulta(c: ConsultaWeb): Promise<void> {
  if (!MODO_DEMO) return pedir(API_PUBLICA, { tipo: 'consulta', ...c, vehiculo: undefined, vehiculo_id: c.vehiculo?.id })
  const fila: Consulta = {
    id: nuevoId(), estado: 'nueva', canal: 'web', nombre: c.nombre, telefono: c.telefono, email: c.email || null, mensaje: c.mensaje || null,
    vehiculo_id: c.vehiculo?.id ?? null, vehiculo_desc: c.vehiculo ? nombreVehiculo(c.vehiculo) : null, vendedor: null,
    proximo_contacto: null, notas: null, creado_en: new Date().toISOString(), version: 1
  }
  await agregarDemo('consultas', fila)
}

export type TasacionWeb = Pick<Tasacion, 'nombre' | 'telefono' | 'email' | 'direccion' | 'marca' | 'modelo' | 'anio' | 'km' | 'moneda' | 'precio_pretendido' | 'notas'>
export async function enviarTasacion(t: TasacionWeb, sitio: string): Promise<void> {
  if (!MODO_DEMO) return pedir(API_PUBLICA, { tipo: 'tasacion', ...t, sitio })
  await agregarDemo('tasaciones', {
    ...t, id: nuevoId(), estado: 'nueva', origen: 'web', dominio: null, valor_toma: null, inspeccion: [], vehiculo_id: null,
    creado_en: new Date().toISOString(), version: 1
  })
}

// ---------- Taller: página pública ----------
export async function leerSeguimiento(codigo: string): Promise<OrdenPublica> {
  if (!MODO_DEMO) return (await pedir<{ orden: OrdenPublica }>(`${API_PUBLICA}?taller=${encodeURIComponent(codigo)}`)).orden
  const o = (await leerDemo('ordenes')).find((x) => x.codigo === codigo.toLowerCase())
  if (!o) throw new Error('No encontramos ese código.')
  return aPublicoOrden(o)
}

export async function aprobarPresupuesto(codigo: string, aprobados: string[]): Promise<OrdenPublica> {
  if (!MODO_DEMO) return (await pedir<{ orden: OrdenPublica }>(API_PUBLICA, { tipo: 'aprobar', codigo, aprobados })).orden
  const filas = await leerDemo('ordenes')
  const o = filas.find((x) => x.codigo === codigo.toLowerCase())
  if (!o) throw new Error('No encontramos ese código.')
  const nueva = { ...responderPresupuesto(o, aprobados), version: o.version + 1 }
  escribirDemo('ordenes', filas.map((x) => (x.id === o.id ? nueva : x)))
  avisar()
  return aPublicoOrden(nueva)
}

export type TurnoWeb = Pick<OrdenTaller, 'marca' | 'modelo' | 'anio' | 'km' | 'dominio' | 'motivo'> & {
  nombre: string; telefono: string; email: string | null; fecha: string | null
}
/** Pide turno de taller. Devuelve el código de seguimiento. */
export async function pedirTurnoTaller(t: TurnoWeb, sitio: string): Promise<string> {
  if (!MODO_DEMO) return (await pedir<{ codigo: string }>(API_PUBLICA, { tipo: 'turno_taller', ...t, sitio })).codigo
  const filas = await leerDemo('ordenes')
  const fila: OrdenTaller = {
    ...ordenVacia(), id: nuevoId(), numero: siguienteNumeroOrden(filas), codigo: nuevoCodigo(), estado: 'turno',
    marca: t.marca, modelo: t.modelo, anio: t.anio, km: t.km, dominio: t.dominio, motivo: t.motivo, cliente_nombre: t.nombre,
    cliente_telefono: t.telefono, cliente_email: t.email, fecha_turno: t.fecha, creado_en: new Date().toISOString(), version: 1,
    historial: [{ fecha: new Date().toISOString(), quien: 'Cliente (web)', texto: 'Pediste turno desde la web. Te confirmamos el día por WhatsApp.', publico: true }]
  }
  await agregarDemo('ordenes', fila)
  return fila.codigo
}
