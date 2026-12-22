/**
 * Qué pantallas heredadas están fuera de servicio y cuáles piden ingreso.
 * La única parte pública es /web. Para reactivar una pantalla: sacarla de APAGADAS, quitar sus
 * endpoints de .vercelignore y darle acceso en la base (supabase/PLAN_PERMISOS.md).
 */
const APAGADAS = [
  '/totem', '/brief', '/presupuesto', '/operario-externo', '/operario-bolsa', '/postulacion-operarios',
  '/embed', '/cliente', '/alta-cliente', '/enviar-archivos', '/reclamos', '/satisfaccion-cliente',
  '/trabaja-con-nosotros', '/convocatoria', '/phi', '/tablet-firma', '/tablet-reloj',
  '/menu-diario', '/rrhh/menu-diario', '/generador-codigo-barras-afip', '/mostrador/archivos-qr'
]

/** Se abrían sin ingresar, pero las usa el equipo. */
const SOLO_EQUIPO = [
  '/asesor', '/disenador', '/consulta-cliente', '/dashboard-pantallas', '/op-public', '/escanear-op',
  '/firma-cliente', '/encuesta-clima'
]

export type AccesoPantalla = 'apagada' | 'equipo' | 'normal'

/** Mismo criterio que el router: sin distinguir mayúsculas y con la dirección decodificada. */
function normalizar(pathname: string): string {
  let ruta = pathname
  try {
    ruta = decodeURIComponent(pathname)
  } catch {
    /* dirección mal formada: se compara tal cual */
  }
  return ruta.toLowerCase().replace(/\/{2,}/g, '/')
}

export function accesoPantalla(pathname: string): AccesoPantalla {
  const ruta = normalizar(pathname)
  const esta = (lista: string[]) => lista.some((p) => ruta === p || ruta.startsWith(`${p}/`))
  if (esta(APAGADAS)) return 'apagada'
  return esta(SOLO_EQUIPO) ? 'equipo' : 'normal'
}
