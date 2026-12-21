import { useMemo, useState } from 'react'
import {
  calcular, circular, MARCAS, mejorPorPlazo, modelosDe, pctPatentamiento, PERFILES, TIPOS,
  type Entrada, type Marca, type Opcion, type TipoFinanciacion
} from '../financiacion'
import { formatoMonto, hoy } from '../logica'
import { Numero, Opciones, Pagina, Vacio } from '../ui'

const MODELO_INICIAL: Record<Marca, string> = { vw: 'Tera Comfort 170 TSI AT', rn: 'Kardian', fd: 'Ranger XLS / XLT / Limited' }
const INICIAL: Entrada = { tipo: '0km', marca: 'vw', modelo: MODELO_INICIAL.vw, precio: 0, anioUsado: null, perfil: 'doc', patentamiento: null, gastosCredito: null, monto: null }

const pct = (n: number) => `${n.toLocaleString('es-AR')}%`
const fecha = (iso: string) => iso.split('-').reverse().join('/')
const esAporte = (o: Opcion) => o.campania.financiera !== 'vwfs'

export default function FinanciacionPage() {
  const [e, setE] = useState<Entrada>(INICIAL)
  const [elegida, setElegida] = useState<string | null>(null)
  const [todas, setTodas] = useState(false)
  const poner = (x: Partial<Entrada>) => setE((a) => ({ ...a, ...x }))

  const r = useMemo(() => calcular(e), [e])
  const marcaCircular: Marca = e.tipo === '0km' ? e.marca : 'vw'
  const circ = circular(marcaCircular, hoy())
  const mejores = useMemo(() => mejorPorPlazo(r.opciones), [r.opciones])
  const visibles = todas ? r.opciones : mejores
  const sel = r.opciones.find((o) => o.clave === elegida) ?? null
  const cuotaMasBaja = mejores.length ? mejores.reduce((a, b) => (b.cuota < a.cuota ? b : a)) : null
  const usaPerfil = e.tipo === 'usado' || (e.tipo === '0km' && e.marca === 'vw')
  const tope = Math.floor(r.maximoFinanciable / 100_000) * 100_000

  return (
    <Pagina titulo="Calculadora de financiación">
      {(circ.vencida || circ.todaviaNo) && (
        <p className="rm-fin-vencida" role="alert">
          <b>Tasas vencidas.</b> {circ.circular} valió {circ.hasta ? `del ${fecha(circ.desde)} al ${fecha(circ.hasta)}` : `desde el ${fecha(circ.desde)}`}.
          Los valores sirven de referencia: antes de pasarle un número al cliente, confirmá con la circular vigente.
        </p>
      )}
      <div className="rm-fin">
        <section className="rm-fin-panel" aria-label="Datos de la operación">
          <div className="rm-fin-tipos" role="group" aria-label="Qué se financia">
            {TIPOS.map((t) => (
              <button key={t.id} type="button" className="rm-btn" aria-pressed={e.tipo === t.id} onClick={() => { poner({ tipo: t.id as TipoFinanciacion, monto: null }); setElegida(null) }}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="rm-campos">
            {e.tipo === '0km' && (
              <>
                <Opciones label="Marca" valor={e.marca} opciones={MARCAS} onCambio={(m) => { poner({ marca: m, modelo: MODELO_INICIAL[m], monto: null }); setElegida(null) }} />
                <label className="rm-campo">
                  <span>Modelo</span>
                  <select value={e.modelo} onChange={(ev) => { poner({ modelo: ev.target.value, monto: null }); setElegida(null) }}>
                    {modelosDe(e.marca).map((g) => (
                      <optgroup key={g.grupo} label={g.grupo}>
                        {g.modelos.map((m) => <option key={m.nombre} value={m.nombre}>{m.nombre}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </>
            )}
            {e.tipo === 'usado' && <Numero label="Año del usado" valor={e.anioUsado} sinMiles onCambio={(v) => poner({ anioUsado: v, monto: null })} />}
            <Numero label="Precio del vehículo ($)" valor={e.precio || null} onCambio={(v) => poner({ precio: v ?? 0, monto: null })} ayuda="Sin precio se ven las cuotas, pero no el anticipo." />
            {usaPerfil && <Opciones label="Perfil del cliente" valor={e.perfil} opciones={PERFILES} onCambio={(p) => poner({ perfil: p, monto: null })} />}
            <Numero
              label="Patentamiento ($)"
              valor={e.patentamiento ?? (e.precio ? r.patentamiento : null)}
              onCambio={(v) => poner({ patentamiento: v })}
              ayuda={e.patentamiento == null && e.precio ? `Calculado: ${pct(pctPatentamiento(e.precio))} del valor.` : undefined}
            />
            <Numero label="Gastos de crédito ($)" valor={e.gastosCredito} onCambio={(v) => poner({ gastosCredito: v })} ayuda="Vacío: $ 500.000 de gestión más 3% de prenda." />
          </div>

          {r.maximoFinanciable > 0 && (
            <div className="rm-fin-monto">
              <label htmlFor="fin-monto">
                <span>Monto a financiar</span>
                <strong>{formatoMonto(r.monto)}</strong>
              </label>
              <input id="fin-monto" type="range" min={0} max={tope} step={100_000} value={Math.min(r.monto, tope)} onChange={(ev) => poner({ monto: Number(ev.target.value) })} />
              <div className="rm-fin-escala">
                <span>$ 0</span>
                <button type="button" className="rm-btn rm-btn--chico" onClick={() => poner({ monto: r.maximoFinanciable })}>Máximo: {formatoMonto(r.maximoFinanciable)}</button>
              </div>
              {r.politica && <small>{r.politica}</small>}
            </div>
          )}
          <p className="rm-fin-nota">
            {circ.financiera} · {circ.circular}. Las cuotas incluyen capital, intereses e IVA sobre intereses; no incluyen el seguro del vehículo. Sujeto a aprobación crediticia.
          </p>
        </section>

        <section className="rm-fin-planes" aria-label="Planes">
          {r.aviso ? <Vacio>{r.aviso}</Vacio> : (
            <>
              <header>
                <h2>{mejores.length} {mejores.length === 1 ? 'plazo' : 'plazos'} para {formatoMonto(r.monto)}</h2>
                {r.opciones.length > mejores.length && (
                  <button type="button" className="rm-btn rm-btn--chico" onClick={() => setTodas(!todas)}>
                    {todas ? 'Solo la mejor de cada plazo' : `Ver las ${r.opciones.length} opciones`}
                  </button>
                )}
              </header>
              <div className="rm-fin-lista">
                {visibles.map((o) => (
                  <button key={o.clave} type="button" className="rm-fin-plan" aria-pressed={o.clave === elegida} onClick={() => setElegida(o.clave === elegida ? null : o.clave)}>
                    <span className="rm-fin-plazo"><b>{o.plan.plazo}</b> cuotas</span>
                    <span className="rm-fin-info">
                      <strong>{o.campania.nombre}</strong>
                      <small>
                        TNA {pct(o.plan.tna)}{o.campania.uva ? ' + UVA' : ''} · {o.plan.quebranto ? `${esAporte(o) ? 'aporte' : 'quebranto'} ${pct(o.plan.quebranto)}` : esAporte(o) ? 'sin aporte' : 'sin quebranto'}
                        {o.anticipo != null && ` · anticipo ${formatoMonto(Math.round(o.anticipo))}`}
                      </small>
                      <span className="rm-fin-marcas">
                        {o.plan.tna === 0 && <i className="rm-chip rm-chip--disponible">Tasa 0%</i>}
                        {o === cuotaMasBaja && <i className="rm-chip rm-chip--nueva">Cuota más baja</i>}
                      </span>
                    </span>
                    <span className="rm-fin-cuota">
                      {formatoMonto(Math.round(o.cuota))}
                      <small>por mes{Math.abs(o.primeraCuota - o.cuota) > 1 ? ` · 1ª ${formatoMonto(Math.round(o.primeraCuota))}` : ''}</small>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {sel && (
            <div className="rm-fin-detalle">
              <h3>{sel.campania.nombre} · {sel.plan.plazo} cuotas</h3>
              <dl className="rm-datos">
                <dt>Vehículo</dt><dd>{e.tipo === '0km' ? e.modelo : e.tipo === 'usado' ? `Usado ${e.anioUsado ?? ''}` : 'Leasing'}</dd>
                {e.precio > 0 && <><dt>Precio</dt><dd>{formatoMonto(e.precio)}</dd></>}
                <dt>A financiar</dt><dd>{formatoMonto(r.monto)}</dd>
                <dt>TNA</dt><dd>{pct(sel.plan.tna)}{sel.campania.uva ? ' + UVA' : ''}</dd>
                <dt>Cuota estimada</dt><dd>{formatoMonto(Math.round(sel.cuota))} por mes</dd>
                <dt>{esAporte(sel) ? 'Aporte del concesionario' : 'Quebranto'}</dt>
                <dd>{sel.plan.quebranto ? `${pct(sel.plan.quebranto)} + IVA: −${formatoMonto(Math.round(sel.quebrantoMonto))}` : 'No tiene'}</dd>
                <dt>En mano para el vehículo</dt><dd>{formatoMonto(Math.round(sel.enMano))}</dd>
                <dt>Patentamiento</dt><dd>{formatoMonto(r.patentamiento)}</dd>
                {e.gastosCredito == null ? (
                  <>
                    <dt>Gestión del crédito</dt><dd>{formatoMonto(500_000)}</dd>
                    <dt>Prenda (3% del total financiado)</dt><dd>{formatoMonto(Math.round(sel.prenda))}</dd>
                  </>
                ) : <><dt>Gastos de crédito</dt><dd>{formatoMonto(sel.gastosCredito)}</dd></>}
                {sel.campania.leasing && e.precio > 0 && (
                  <>
                    <dt>Comisión 4%</dt><dd>{formatoMonto(Math.round(e.precio * 0.04))}</dd>
                    <dt>Valor residual 5%</dt><dd>{formatoMonto(Math.round(e.precio * 0.05))}</dd>
                  </>
                )}
                {sel.anticipo != null && <><dt className="rm-total">Anticipo total</dt><dd className="rm-total">{formatoMonto(Math.round(sel.anticipo))}</dd></>}
              </dl>
              {sel.plan.nota && <p className="rm-fin-nota">{sel.plan.nota}</p>}
              <p className="rm-fin-nota">Aplica a: {sel.campania.aplicaA}</p>
            </div>
          )}

          {!r.aviso && r.fueraDeTope.length > 0 && (
            <details className="rm-fin-fuera">
              <summary>{r.fueraDeTope.length} planes no llegan a ese monto</summary>
              <ul>
                {r.fueraDeTope.map((o) => (
                  <li key={o.clave}>
                    <button type="button" className="rm-btn rm-btn--chico" onClick={() => { poner({ monto: Math.floor(o.tope) }); setElegida(o.clave) }}>
                      {o.plan.plazo} cuotas · TNA {pct(o.plan.tna)} · {o.campania.nombre}: hasta {formatoMonto(Math.floor(o.tope))}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
    </Pagina>
  )
}
