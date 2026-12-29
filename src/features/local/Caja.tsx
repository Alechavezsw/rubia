import { useState } from 'react'
import { useColeccion, useSesion } from '../concesionaria/almacen'
import { formatoFecha, formatoMonto } from '../concesionaria/logica'
import { aOpciones, Dialogo, Formulario, Kpis, Numero, Opciones, Texto, useAccion, Vacio } from '../concesionaria/ui'
import { anotarCaja, borrarLocal, useLocal } from './datos'
import { diaArgentina, ETIQUETA_CAJA, MEDIOS, puedeBorrarLocal, resumenCaja, type MedioLocal, type TipoCaja } from './logica'
import { MarcoLocal } from './piezas'

export default function Caja() {
  const caja = useLocal('caja')
  const ventas = useLocal('ventas')
  const ordenes = useColeccion('ordenes')
  const sesion = useSesion()
  const { correr, ocupado, error } = useAccion()
  const [fecha, setFecha] = useState(diaArgentina())
  const [anotando, setAnotando] = useState<TipoCaja | null>(null)
  const r = resumenCaja(fecha, caja.filas, ventas.filas, ordenes.filas)
  const esHoy = fecha === diaArgentina()
  const jefe = puedeBorrarLocal(sesion)
  const partes = [caja, ventas, ordenes]
  const falla = partes.find((x) => x.error)?.error
  return (
    <MarcoLocal error={falla || error} acciones={!r.cierre && !falla && (
      <>
        {!r.apertura && <button type="button" className="rm-btn" onClick={() => setAnotando('apertura')}>Abrir caja</button>}
        <button type="button" className="rm-btn" onClick={() => setAnotando('gasto')}>Anotar movimiento</button>
        <button type="button" className="rm-btn rm-btn--pri" onClick={() => setAnotando('cierre')}>Cerrar caja</button>
      </>
    )}>
      <div className="rm-filtros"><input type="date" aria-label="Día" max={diaArgentina()} value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} /></div>
      {partes.some((x) => x.cargando) ? <Vacio>Cargando la caja…</Vacio> : (
        <>
          <Kpis datos={[
            { label: 'Efectivo en caja', valor: formatoMonto(r.medios.efectivo), nota: r.apertura ? `empezó con ${formatoMonto(r.apertura.monto)}` : 'sin apertura' },
            { label: 'Cobrado en el día', valor: formatoMonto(r.cobrado), nota: 'ventas y colocaciones' },
            ...aOpciones(MEDIOS).filter((m) => m.id !== 'efectivo' && r.medios[m.id]).map((m) => ({ label: m.label, valor: formatoMonto(r.medios[m.id]) }))
          ]} />
          {r.cierre && (
            <p className="rm-aviso">
              Caja cerrada por {r.cierre.quien} con {formatoMonto(r.cierre.monto)} contados. {r.diferencia ? `${r.diferencia > 0 ? 'Sobran' : 'Faltan'} ${formatoMonto(Math.abs(r.diferencia))}.` : 'Coincide.'}{' '}
              {jefe && <button type="button" className="rm-btn rm-btn--chico" disabled={ocupado} onClick={() => window.confirm('¿Reabrir la caja? Se borra este cierre.') && correr(() => borrarLocal('caja', r.cierre!.id, sesion))}>Reabrir</button>}
            </p>
          )}
          {!r.cierre && !esHoy && r.movimientos.length + r.cobros.length > 0 && <p className="rm-aviso">La caja del {formatoFecha(fecha)} quedó sin cerrar.</p>}
          <div className="lo-caja">
            <section>
              <h2>Cobros</h2>
              <ul className="lo-movs">{r.cobros.map((c) => <li key={c.id}><span>{c.texto}<small>{MEDIOS[c.medio]}</small></span><span>{formatoMonto(c.monto)}</span></li>)}</ul>
              {!r.cobros.length && <Vacio>No hay cobros de este día.</Vacio>}
            </section>
            <section>
              <h2>Movimientos</h2>
              <ul className="lo-movs">
                {r.movimientos.map((m) => (
                  <li key={m.id}>
                    <span>{m.concepto}<small>{ETIQUETA_CAJA[m.tipo]} · {MEDIOS[m.medio]} · {m.quien}</small></span>
                    <span>
                      {m.tipo === 'gasto' || m.tipo === 'retiro' ? '−' : ''}{formatoMonto(m.monto)}{' '}
                      {jefe && !r.cierre && <button type="button" className="rm-btn rm-btn--chico" aria-label={`Borrar ${m.concepto}`} disabled={ocupado} onClick={() => window.confirm(`¿Borrar «${m.concepto}»? No se puede deshacer.`) && correr(() => borrarLocal('caja', m.id, sesion))}>Borrar</button>}
                    </span>
                  </li>
                ))}
              </ul>
              {!r.movimientos.length && <Vacio>No hay movimientos de este día.</Vacio>}
            </section>
          </div>
        </>
      )}
      {anotando && <Movimiento inicial={anotando} fecha={fecha} esperado={r.medios.efectivo} onCerrar={() => setAnotando(null)} />}
    </MarcoLocal>
  )
}

function Movimiento({ inicial, fecha, esperado, onCerrar }: { inicial: TipoCaja; fecha: string; esperado: number; onCerrar: () => void }) {
  const sesion = useSesion()
  const [tipo, setTipo] = useState(inicial)
  const [medio, setMedio] = useState<MedioLocal>('efectivo')
  const [monto, setMonto] = useState<number | null>(null)
  const [concepto, setConcepto] = useState('')
  const fijo = inicial === 'apertura' || inicial === 'cierre'
  const dif = (monto ?? 0) - esperado
  return (
    <Dialogo titulo={inicial === 'apertura' ? 'Abrir caja' : inicial === 'cierre' ? `Cerrar caja del ${formatoFecha(fecha)}` : 'Anotar movimiento'} onCerrar={onCerrar}>
      <Formulario texto={inicial === 'cierre' ? 'Cerrar caja' : 'Guardar'} onCerrar={onCerrar} onGuardar={() => anotarCaja({ tipo, medio, monto: monto ?? undefined, concepto, fecha }, sesion)}>
        {!fijo && (
          <>
            <Opciones<TipoCaja> label="Tipo" valor={tipo} onCambio={setTipo} opciones={[{ id: 'gasto', label: 'Gasto' }, { id: 'retiro', label: 'Retiro' }, { id: 'ingreso', label: 'Ingreso' }]} />
            <Opciones<MedioLocal> label="Medio" valor={medio} onCambio={setMedio} opciones={aOpciones(MEDIOS)} />
          </>
        )}
        <Numero
          label={inicial === 'cierre' ? 'Efectivo contado' : inicial === 'apertura' ? 'Efectivo inicial' : 'Monto'} requerido valor={monto} onCambio={setMonto}
          ayuda={inicial === 'cierre' ? `Tendría que haber ${formatoMonto(esperado)}${monto == null || !dif ? '' : `: ${dif > 0 ? 'sobran' : 'faltan'} ${formatoMonto(Math.abs(dif))}`}` : undefined}
        />
        <Texto label="Detalle" requerido={!fijo} ancho valor={concepto} onCambio={setConcepto} />
      </Formulario>
    </Dialogo>
  )
}
