import { useCallback, useEffect, useRef, useState } from 'react'
import apiService from '../../services/api'
import { nombreVisibleDesdeRecord } from '../../utils/usuarioDisplayName'
import { isOperarioExternoRol } from '../work-pool/workPoolOperarioExterno'
import { ID_CLIENTES, SesionVencida, leerSemana, marcarCafe, type CeldaCafe } from './cafesClient'

export type Empleado = { id: number; nombre: string }
type Celdas = Record<string, CeldaCafe>

const REFRESCO_MS = 20_000
const clave = (id: number, fecha: string) => `${id}|${fecha}`
const ordenar = (lista: Empleado[]) => [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

/**
 * Cafés de una semana, compartidos: lo que marca otra persona aparece solo a los pocos segundos.
 * Cada toque se ve al instante y se confirma contra el servidor, de a uno y en orden.
 */
export function useCafes(lunes: string) {
  const [empleados, setEmpleados] = useState<Empleado[] | null>(null)
  const [datos, setDatos] = useState<{ lunes: string; celdas: Celdas } | null>(null)
  const [precio, setPrecio] = useState(8000)
  const [precioClientes, setPrecioClientes] = useState(2000)
  const [error, setError] = useState<string | null>(null)
  const [errorEmpleados, setErrorEmpleados] = useState<string | null>(null)
  const [sesionVencida, setSesionVencida] = useState(false)

  const cola = useRef<Promise<void>>(Promise.resolve())
  const pendientes = useRef(0)
  /** Cambia con cada toque: una lectura que arrancó antes ya no sirve. */
  const toques = useRef(0)
  const lunesActual = useRef(lunes)
  lunesActual.current = lunes
  const conocidos = useRef(new Set<number>([ID_CLIENTES]))

  const fallo = useCallback((e: unknown) => {
    if (e instanceof SesionVencida) setSesionVencida(true)
    else setError(e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.')
  }, [])

  const cargarEmpleados = useCallback(async () => {
    const resp = await apiService.getUsuariosRrhhOperarios()
    if (!resp.success || !resp.data) return setErrorEmpleados('No se pudo cargar la lista de empleados.')
    setErrorEmpleados(null)
    const lista = resp.data
      .filter((u) => !isOperarioExternoRol(u.rol))
      .map((u) => ({ id: u.id, nombre: nombreVisibleDesdeRecord(u) }))
    lista.forEach((e) => conocidos.current.add(e.id))
    setEmpleados((previos) => ordenar([...lista, ...(previos ?? []).filter((p) => !lista.some((e) => e.id === p.id))]))
  }, [])

  const cargarSemana = useCallback(async () => {
    const pedido = lunes
    const toquesAlPedir = toques.current
    try {
      const semana = await leerSemana(pedido)
      if (pedido !== lunesActual.current || pendientes.current > 0 || toquesAlPedir !== toques.current) return
      setPrecio(semana.precio)
      setPrecioClientes(semana.precioClientes)
      setDatos({ lunes: pedido, celdas: Object.fromEntries(semana.celdas.map((c) => [clave(c.id_usuario, c.fecha), c])) })
      setError(null)
    } catch (e) {
      if (pedido === lunesActual.current) fallo(e)
    }
  }, [lunes, fallo])

  useEffect(() => {
    void cargarEmpleados()
  }, [cargarEmpleados])

  useEffect(() => {
    void cargarSemana()
    const refrescar = () => {
      if (document.visibilityState === 'visible') void cargarSemana()
    }
    const timer = window.setInterval(refrescar, REFRESCO_MS)
    document.addEventListener('visibilitychange', refrescar)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refrescar)
    }
  }, [cargarSemana])

  // Quien ya no trabaja acá pero tomó café esa semana sigue en la lista: si no, los totales no cierran.
  const cargada = datos?.lunes === lunes
  useEffect(() => {
    if (!cargada || !empleados || !datos) return
    const faltan = [...new Set(Object.values(datos.celdas).map((c) => c.id_usuario))].filter((id) => !conocidos.current.has(id))
    if (!faltan.length) return
    faltan.forEach((id) => conocidos.current.add(id))
    void apiService.getUsuariosPorIds(faltan).then((resp) => {
      const nombres = new Map((resp.data ?? []).map((u) => [u.id, nombreVisibleDesdeRecord(u)]))
      setEmpleados((previos) => ordenar([...(previos ?? []), ...faltan.map((id) => ({ id, nombre: nombres.get(id) ?? `Empleado ${id}` }))]))
    })
  }, [cargada, datos, empleados])

  const celda = useCallback(
    (id: number, fecha: string): { cantidad: number; monto: number } =>
      (cargada && datos?.celdas[clave(id, fecha)]) || { cantidad: 0, monto: 0 },
    [cargada, datos]
  )

  const marcar = useCallback(
    (accion: 'sumar' | 'deshacer', idUsuario: number, fecha: string) => {
      const signo = accion === 'sumar' ? 1 : -1
      const k = clave(idUsuario, fecha)
      const valor = idUsuario === ID_CLIENTES ? precioClientes : precio
      const cambiar = (fn: (c: CeldaCafe) => CeldaCafe) =>
        setDatos((d) =>
          d && d.lunes === lunes
            ? { ...d, celdas: { ...d.celdas, [k]: fn(d.celdas[k] ?? { id_usuario: idUsuario, fecha, cantidad: 0, monto: 0 }) } }
            : d
        )
      const mover = (s: number) =>
        cambiar((c) => ({ ...c, cantidad: Math.max(0, c.cantidad + s), monto: Math.max(0, c.monto + s * valor) }))

      setError(null)
      toques.current += 1
      pendientes.current += 1
      mover(signo)
      cola.current = cola.current.then(async () => {
        let confirmada: CeldaCafe | null = null
        try {
          confirmada = await marcarCafe(accion, idUsuario, fecha)
        } catch (e) {
          mover(-signo)
          fallo(e)
        }
        pendientes.current -= 1
        // Con más toques en cola, la última respuesta es la que vale.
        const final = confirmada
        if (final && pendientes.current === 0) cambiar(() => final)
      })
    },
    [lunes, precio, precioClientes, fallo]
  )

  const reintentar = () => {
    setError(null)
    if (!empleados) void cargarEmpleados()
    void cargarSemana()
  }

  return {
    empleados,
    precio,
    precioClientes,
    celda,
    marcar,
    cargando: !cargada || !empleados,
    error: errorEmpleados ?? error,
    sesionVencida,
    reintentar
  }
}
