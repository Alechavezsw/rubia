import { ETIQUETA_AREA, type AreaOrden } from '../areas'
import { hoy, nombreVehiculo, sumarDias } from '../logica'
import { ETIQUETA_COMBUSTIBLE } from '../taller'
import type { Vehiculo } from '../tipos'
import { Opciones, Texto } from '../ui'
import type { Recibido } from './revision'

/** De quién es el vehículo que entra al taller. «nuevo» lo suma al stock, igual que Agregar auto. */
export type Dueno = 'cliente' | 'stock' | 'nuevo'

export function DuenoVehiculo({ valor, conNuevo, onCambio }: { valor: Dueno; conNuevo: boolean; onCambio: (d: Dueno) => void }) {
  const opciones: Array<[Dueno, string]> = [['cliente', 'De un cliente'], ['stock', 'Del stock'], ...(conNuevo ? [['nuevo', 'Nuevo en el stock'] as [Dueno, string]] : [])]
  return (
    <div className="ing-dueno rm-ancho" role="group" aria-label="De quién es el vehículo">
      {opciones.map(([id, label]) => <button key={id} type="button" aria-pressed={valor === id} onClick={() => onCambio(id)}>{label}</button>)}
    </div>
  )
}

export function UnidadStock({ vehiculos, valor, onCambio }: { vehiculos: Vehiculo[]; valor: string | null; onCambio: (v: Vehiculo) => void }) {
  return (
    <label className="rm-campo rm-campo--ancho">
      <span>Unidad del stock *</span>
      <select required value={valor ?? ''} onChange={(e) => { const v = vehiculos.find((x) => x.id === e.target.value); if (v) onCambio(v) }}>
        <option value="">Elegí la unidad</option>
        {vehiculos.map((v) => <option key={v.id} value={v.id}>{nombreVehiculo(v)}{v.dominio ? ` · ${v.dominio}` : ''}</option>)}
      </select>
    </label>
  )
}

/** Quién lo trae, qué hay que hacerle y cómo llegó. */
export function DatosTrabajo({ r, cliente, areas, responsables, onCambio }: {
  r: Recibido; cliente: boolean; /** Vacío si las áreas ya salen de lo marcado. */ areas: AreaOrden[]; responsables: string[]; onCambio: (x: Partial<Recibido>) => void
}) {
  const turno = r.estado === 'turno'
  return (
    <>
      {cliente && (
        <>
          <Texto label="Nombre y apellido" requerido ancho valor={r.cliente_nombre} onCambio={(cliente_nombre) => onCambio({ cliente_nombre })} />
          <Texto label="Teléfono (WhatsApp)" tipo="tel" valor={r.cliente_telefono} onCambio={(x) => onCambio({ cliente_telefono: x || null })} />
          <Texto label="Email" tipo="email" valor={r.cliente_email} onCambio={(x) => onCambio({ cliente_email: x || null })} />
        </>
      )}
      <Texto label={cliente ? 'Qué pide el cliente' : 'Qué hay que hacerle'} requerido={areas.length > 0} filas={2} valor={r.motivo} onCambio={(motivo) => onCambio({ motivo })} />
      {areas.length > 1 && <Opciones<AreaOrden> label="Área" valor={r.area} onCambio={(area) => onCambio({ area })} opciones={areas.map((id) => ({ id, label: ETIQUETA_AREA[id] }))} />}
      <Texto label="Responsable" valor={r.mecanico} lista={responsables} onCambio={(x) => onCambio({ mecanico: x || null })} />
      <Texto label="Prometido para" tipo="date" valor={r.fecha_prometida} ayuda={cliente ? 'El cliente ve esta fecha' : undefined} onCambio={(x) => onCambio({ fecha_prometida: x || null })} />
      {!r.fecha_prometida && (
        <div className="rm-checks rm-ancho">
          {[1, 2, 3, 5].map((d) => <button key={d} type="button" className="rm-btn rm-btn--chico" onClick={() => onCambio({ fecha_prometida: sumarDias(hoy(), d) })}>En {d} {d === 1 ? 'día' : 'días'}</button>)}
        </div>
      )}
      {cliente && <label className="rm-check rm-ancho"><input type="checkbox" checked={turno} onChange={(e) => onCambio({ estado: e.target.checked ? 'turno' : 'recibido' })} /> Es un turno: el vehículo todavía no llegó</label>}
      {turno ? <Texto label="Día del turno" tipo="date" valor={r.fecha_turno} onCambio={(x) => onCambio({ fecha_turno: x || null })} /> : (
        <>
          <Opciones<string>
            label="Combustible" valor={r.recepcion.combustible == null ? '' : String(r.recepcion.combustible)} vacio="Sin anotar"
            opciones={ETIQUETA_COMBUSTIBLE.map((l, i) => ({ id: String(i), label: l }))}
            onCambio={(x) => onCambio({ recepcion: { ...r.recepcion, combustible: x === '' ? null : Number(x) } })}
          />
          <Texto label="Objetos que quedan adentro" valor={r.recepcion.objetos} onCambio={(objetos) => onCambio({ recepcion: { ...r.recepcion, objetos } })} />
          <Texto label="Daños previos (rayones, golpes)" filas={2} valor={r.recepcion.danios} onCambio={(danios) => onCambio({ recepcion: { ...r.recepcion, danios } })} />
        </>
      )}
    </>
  )
}
