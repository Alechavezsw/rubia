import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { avanzar, borrar, guardar, useColeccion, useSesion } from '../almacen'
import {
  cuenta, cuotaFrancesa, diasEntre, ETIQUETA_OPERACION, ETIQUETA_VEHICULO, formatoFecha, formatoMonto, hoy, impedimento, linkWhatsApp,
  nombreVehiculo, nuevoId, ocupaVehiculo, proximosEstados, sumarDias
} from '../logica'
import { puedeBorrar, puedeEscribir } from '../permisos'
import SelectorFotos from '../SelectorFotos'
import type { EstadoOperacion, MedioPago, Moneda, Operacion, Pago, Vehiculo } from '../tipos'
import { aOpciones, Chip, Dialogo, Formulario, Kpis, Numero, Opciones, Pagina, Paginador, Porcentaje, Texto, useAccion, usePaginas, Vacio, WhatsApp } from '../ui'

const COLUMNAS: EstadoOperacion[] = ['presupuesto', 'reservada', 'documentacion', 'facturada']
const PASOS: EstadoOperacion[] = [...COLUMNAS, 'entregada']
const MEDIOS: Record<MedioPago, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta', cheque: 'Cheque', mercadopago: 'Mercado Pago' }

type Borrador = Omit<Operacion, 'id' | 'numero' | 'creado_en' | 'version' | 'estado'> & Partial<Pick<Operacion, 'id' | 'version' | 'estado' | 'numero'>>

const nueva = (v: Vehiculo | undefined, vendedor: string): Borrador => ({
  vehiculo_id: v?.id ?? '', vehiculo_desc: v ? nombreVehiculo(v) : '', cliente_nombre: '', cliente_dni: null, cliente_telefono: null,
  cliente_email: null, vendedor, moneda: v?.moneda ?? 'ARS', precio: v?.precio ?? 0, descuento: 0, gastos_transferencia: 0, permuta: null,
  permuta_vehiculo_id: null, financiado: 0, cuotas: null, tna: null, entidad: null, pagos: [], reserva_vence: null, fecha_entrega: null,
  foto_entrega: null, publicar_entrega: false, tramite_id: null, notas: null, historial: []
})

const vencida = (o: Operacion) => o.estado === 'reservada' && !!o.reserva_vence && o.reserva_vence < hoy()

export default function OperacionesPage() {
  const { filas, cargando, error } = useColeccion('operaciones')
  const { filas: vehiculos } = useColeccion('vehiculos')
  const sesion = useSesion()
  const [params, setParams] = useSearchParams()
  const [texto, setTexto] = useState('')
  const [cerradas, setCerradas] = useState(false)
  const [editando, setEditando] = useState<Borrador | null>(null)

  // Llegar desde la ficha de un vehículo, una consulta o una tasación con los datos puestos.
  useEffect(() => {
    const id = params.get('vehiculo')
    const cliente = params.get('cliente')
    if ((!id && !cliente) || (id && !vehiculos.length)) return
    setEditando({ ...nueva(vehiculos.find((v) => v.id === id), sesion.quien), cliente_nombre: cliente ?? '', cliente_telefono: params.get('telefono') })
    setParams({}, { replace: true })
  }, [params, vehiculos, setParams, sesion.quien])

  const lista = useMemo(() => {
    const t = texto.trim().toLowerCase()
    return t ? filas.filter((o) => `${o.numero} ${o.cliente_nombre} ${o.cliente_dni ?? ''} ${o.vehiculo_desc} ${o.vendedor ?? ''}`.toLowerCase().includes(t)) : filas
  }, [filas, texto])
  const abierta = filas.find((o) => o.id === params.get('id'))
  const cerradasLista = lista.filter((o) => o.estado === 'entregada' || o.estado === 'caida')
  const paginas = usePaginas(cerradasLista, undefined, texto)
  const enCurso = filas.filter((o) => ocupaVehiculo(o.estado))
  const porCobrar = (m: Moneda) => enCurso.filter((o) => o.moneda === m).reduce((s, o) => s + Math.max(0, cuenta(o).saldo), 0)
  const mes = hoy().slice(0, 7)

  return (
    <Pagina
      titulo="Operaciones"
      error={error}
      acciones={
        <>
          <button type="button" className="rm-btn" aria-pressed={cerradas} onClick={() => setCerradas(!cerradas)}>{cerradas ? 'Ver en curso' : 'Ver cerradas'}</button>
          {puedeEscribir('operaciones', sesion) && <button type="button" className="rm-btn rm-btn--pri" onClick={() => setEditando(nueva(undefined, sesion.quien))}>Nueva operación</button>}
        </>
      }
    >
      <Kpis
        datos={[
          { label: 'En curso', valor: enCurso.length },
          { label: 'Reservas vencidas', valor: filas.filter(vencida).length },
          { label: 'Por cobrar', valor: formatoMonto(porCobrar('ARS')), nota: porCobrar('USD') ? `más ${formatoMonto(porCobrar('USD'), 'USD')}` : undefined },
          { label: 'Entregadas este mes', valor: filas.filter((o) => o.estado === 'entregada' && o.fecha_entrega?.startsWith(mes)).length }
        ]}
      />
      <div className="rm-filtros"><input type="search" aria-label="Buscar operación" placeholder="Buscar cliente, vehículo, número o vendedor" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>

      {cargando ? <Vacio>Cargando operaciones…</Vacio> : cerradas ? (
        <div className="rm-lista">
          {paginas.visibles.map((o) => (
            <button key={o.id} type="button" className="rm-fila" onClick={() => setParams({ id: o.id })}>
              <span><b>{o.cliente_nombre}</b><small>{o.numero}</small></span><span>{o.vehiculo_desc}</span>
              <span className="rm-num">{formatoMonto(cuenta(o).total, o.moneda)}</span><Chip tono={o.estado}>{ETIQUETA_OPERACION[o.estado]}</Chip>
            </button>
          ))}
          {!cerradasLista.length && <Vacio>Todavía no hay operaciones cerradas.</Vacio>}
          <Paginador paginas={paginas} nombre={['operación cerrada', 'operaciones cerradas']} />
        </div>
      ) : (
        <div className="rm-tablero">
          {COLUMNAS.map((e) => {
            const col = lista.filter((o) => o.estado === e)
            return (
              <section key={e} className="rm-columna" data-vacia={!col.length || undefined}>
                <h2>{ETIQUETA_OPERACION[e]} <span>{col.length}</span></h2>
                {col.map((o) => {
                  const c = cuenta(o)
                  return (
                    <button key={o.id} type="button" className="rm-tarjeta" onClick={() => setParams({ id: o.id })}>
                      <small>{o.numero}{o.vendedor && ` · ${o.vendedor}`}</small>
                      <b>{o.cliente_nombre}</b>
                      <span>{o.vehiculo_desc}</span>
                      <strong>{formatoMonto(c.total, o.moneda)}</strong>
                      {e !== 'presupuesto' && <small>{c.saldo > 0 ? `Saldo ${formatoMonto(c.saldo, o.moneda)}` : 'Cobrado completo'}</small>}
                      {vencida(o) && <Chip tono="vencido">Reserva vencida</Chip>}
                    </button>
                  )
                })}
              </section>
            )
          })}
        </div>
      )}
      {abierta && !editando && <Detalle o={abierta} v={vehiculos.find((x) => x.id === abierta.vehiculo_id)} onCerrar={() => setParams({})} onEditar={() => setEditando(abierta)} />}
      {editando && <Edicion inicial={editando} vehiculos={vehiculos} onCerrar={() => setEditando(null)} onCreada={(id) => setParams({ id })} />}
    </Pagina>
  )
}

function Detalle({ o, v, onCerrar, onEditar }: { o: Operacion; v: Vehiculo | undefined; onCerrar: () => void; onEditar: () => void }) {
  const sesion = useSesion()
  const navigate = useNavigate()
  const { correr, ocupado, error } = useAccion()
  const c = cuenta(o)
  const edita = puedeEscribir('operaciones', sesion)
  const siguiente = proximosEstados(o.estado).find((e) => e !== 'caida')
  const traba = siguiente && impedimento(o, siguiente, v)
  const cuota = o.tna != null && o.cuotas ? cuotaFrancesa(o.financiado, o.tna, o.cuotas) : 0
  const paso = PASOS.indexOf(o.estado)
  const mensaje = `Hola ${o.cliente_nombre.split(' ')[0]}, te escribimos de Rubia Motors por tu ${o.vehiculo_desc}.`
  const CONFIRMAR: Partial<Record<EstadoOperacion, string>> = {
    facturada: '¿La factura ya está emitida? Este paso solo la marca como facturada.',
    entregada: `¿Entregaste la unidad? Queda vendida${o.permuta ? ' y la permuta entra al stock en preparación' : ''}.`
  }
  return (
    <Dialogo ancho titulo={`${o.numero} · ${o.cliente_nombre}`} onCerrar={onCerrar}>
      <div className="rm-cuerpo">
        {o.estado === 'caida' ? <Chip tono="caida">Operación caída</Chip> : (
          <ol className="rm-pasos">
            {PASOS.map((e, i) => <li key={e} data-hecho={i <= paso} aria-current={i === paso ? 'step' : undefined}>{ETIQUETA_OPERACION[e]}</li>)}
          </ol>
        )}
        {error && <p className="rm-error" role="alert">{error}</p>}
        <div className="rm-detalle">
          <div>
            <div className="rm-galeria">{v?.fotos[0] && <img src={v.fotos[0]} alt={o.vehiculo_desc} />}</div>
            <div className="rm-bloque"><h3>{o.vehiculo_desc}</h3></div>
            <dl className="rm-datos">
              {v?.dominio && <><dt>Dominio</dt><dd>{v.dominio}</dd></>}
              <dt>DNI o CUIT</dt><dd>{o.cliente_dni || 'Falta cargar'}</dd>
              {o.cliente_telefono && <><dt>Teléfono</dt><dd>{o.cliente_telefono}</dd></>}
              {o.cliente_email && <><dt>Email</dt><dd>{o.cliente_email}</dd></>}
              {o.vendedor && <><dt>Vendedor</dt><dd>{o.vendedor}</dd></>}
              {o.reserva_vence && <><dt>Reserva hasta</dt><dd>{formatoFecha(o.reserva_vence)}{vencida(o) && ` (venció hace ${diasEntre(o.reserva_vence, hoy())} días)`}</dd></>}
              {o.fecha_entrega && <><dt>Entregada</dt><dd>{formatoFecha(o.fecha_entrega)}</dd></>}
            </dl>
            {o.notas && <div className="rm-bloque"><h3>Notas</h3><p>{o.notas}</p></div>}
          </div>
          <div>
            <dl className="rm-datos">
              <dt>Precio</dt><dd>{formatoMonto(o.precio, o.moneda)}</dd>
              {o.descuento > 0 && <><dt>Descuento</dt><dd>−{formatoMonto(o.descuento, o.moneda)}</dd></>}
              {o.gastos_transferencia > 0 && <><dt>Transferencia y gastos</dt><dd>{formatoMonto(o.gastos_transferencia, o.moneda)}</dd></>}
              <dt className="rm-total">Total</dt><dd className="rm-total">{formatoMonto(c.total, o.moneda)}</dd>
              {o.permuta && <><dt>Permuta: {o.permuta.marca} {o.permuta.modelo} {o.permuta.anio}</dt><dd>−{formatoMonto(c.permuta, o.moneda)}</dd></>}
              {c.financiado > 0 && <><dt>Financiado{o.entidad && ` por ${o.entidad}`}{o.cuotas ? `, ${o.cuotas} cuotas` : ''}</dt><dd>−{formatoMonto(c.financiado, o.moneda)}</dd></>}
              {cuota > 0 && <><dt>Cuota estimada</dt><dd>{formatoMonto(Math.round(cuota), o.moneda)}</dd></>}
              {o.pagos.map((p) => [<dt key={p.id}>{formatoFecha(p.fecha)} · {MEDIOS[p.medio]}{p.nota && ` · ${p.nota}`}</dt>, <dd key={`${p.id}v`}>−{formatoMonto(p.monto, o.moneda)}</dd>])}
              <dt className="rm-total">Saldo</dt><dd className="rm-total">{formatoMonto(c.saldo, o.moneda)}</dd>
            </dl>
            {edita && siguiente && traba && <p className="rm-aviso">Para pasar a {ETIQUETA_OPERACION[siguiente].toLowerCase()}: {traba}</p>}
            <div className="rm-botonera">
              {edita && siguiente && (
                <button type="button" className="rm-btn rm-btn--pri" disabled={ocupado || !!traba}
                  onClick={() => (!CONFIRMAR[siguiente] || window.confirm(CONFIRMAR[siguiente])) && correr(() => avanzar(o.id, siguiente, sesion))}>
                  Pasar a {ETIQUETA_OPERACION[siguiente].toLowerCase()}
                </button>
              )}
              {edita && <button type="button" className="rm-btn" onClick={onEditar}>{siguiente ? 'Editar y cobrar' : 'Foto y notas'}</button>}
              {o.estado === 'documentacion' && <button type="button" className="rm-btn" onClick={() => navigate('/erp/facturas/nueva')}>Emitir factura</button>}
              {o.tramite_id && <button type="button" className="rm-btn" onClick={() => navigate(`/gestoria?id=${encodeURIComponent(o.tramite_id!)}`)}>Ver trámite</button>}
              <button type="button" className="rm-btn" disabled={ocupado} onClick={() => correr(async () => (await import('../pdfOperacion')).descargarOperacion(o, v))}>Descargar PDF</button>
              <WhatsApp href={linkWhatsApp(o.cliente_telefono, mensaje)} />
            </div>
            {edita && (
              <div className="rm-botonera">
                {siguiente && (
                  <button type="button" className="rm-btn rm-btn--chico rm-btn--peligro" disabled={ocupado}
                    onClick={() => window.confirm(`¿Marcar ${o.numero} como caída?${ocupaVehiculo(o.estado) ? ' La unidad vuelve a quedar disponible.' : ''}${c.cobrado ? ` Hay ${formatoMonto(c.cobrado, o.moneda)} cobrados para resolver con el cliente.` : ''}`) && correr(() => avanzar(o.id, 'caida', sesion))}>
                    Se cayó
                  </button>
                )}
                {o.estado === 'presupuesto' && puedeBorrar(sesion.rol) && (
                  <button type="button" className="rm-btn rm-btn--chico rm-btn--peligro" disabled={ocupado}
                    onClick={() => window.confirm(`¿Borrar ${o.numero}? No se puede deshacer.`) && correr(async () => { await borrar('operaciones', o.id, sesion); onCerrar() })}>
                    Borrar presupuesto
                  </button>
                )}
              </div>
            )}
            {o.historial.length > 0 && (
              <div className="rm-bloque">
                <h3>Historial</h3>
                <ul className="rm-historial">
                  {[...o.historial].reverse().map((h, i) => <li key={i}>{new Date(h.fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })} · {h.quien}: {h.texto}</li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialogo>
  )
}

function Edicion({ inicial, vehiculos, onCerrar, onCreada }: { inicial: Borrador; vehiculos: Vehiculo[]; onCerrar: () => void; onCreada: (id: string) => void }) {
  const sesion = useSesion()
  const [o, setO] = useState(inicial)
  const [busca, setBusca] = useState('')
  const poner = (x: Partial<Borrador>) => setO((a) => ({ ...a, ...x }))
  const cerrada = inicial.estado === 'entregada' || inicial.estado === 'caida'
  const fijo = !!inicial.estado && inicial.estado !== 'presupuesto'
  const c = cuenta(o)
  const elegido = vehiculos.find((v) => v.id === o.vehiculo_id)
  const candidatos = useMemo(() => {
    const t = busca.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!t.length) return []
    return vehiculos.filter((v) => (v.origen === 'catalogo' || v.estado === 'disponible' || v.estado === 'reservado') && t.every((p) => `${nombreVehiculo(v)} ${v.dominio ?? ''}`.toLowerCase().includes(p))).slice(0, 8)
  }, [busca, vehiculos])
  const pago = (i: number, x: Partial<Pago>) => poner({ pagos: o.pagos.map((p, j) => (j === i ? { ...p, ...x } : p)) })
  const guardarTodo = async () => {
    if (!o.vehiculo_id) throw new Error('Elegí el vehículo.')
    if (o.pagos.some((p) => !p.monto)) throw new Error('Hay un pago sin monto.')
    if (o.permuta && (!o.permuta.marca || !o.permuta.modelo || !o.permuta.valor)) throw new Error('Completá marca, modelo y valor de la permuta.')
    const r = await guardar('operaciones', o, sesion)
    if (!inicial.id) onCreada(r.id)
  }

  return (
    <Dialogo ancho titulo={inicial.id ? `Editar ${inicial.numero}` : 'Nueva operación'} onCerrar={onCerrar}>
      <Formulario onCerrar={onCerrar} onGuardar={guardarTodo} extra={!cerrada && <strong className="rm-num" style={{ alignSelf: 'center' }}>Saldo: {formatoMonto(c.saldo, o.moneda)}</strong>}>
        {!cerrada && (
          <>
            <h3>Vehículo</h3>
            {elegido || o.vehiculo_desc ? (
              <p className="rm-ancho" style={{ margin: 0 }}>
                <b>{o.vehiculo_desc}</b>{elegido && elegido.origen !== 'catalogo' && ` · ${ETIQUETA_VEHICULO[elegido.estado]}`}{' '}
                {!fijo && <button type="button" className="rm-btn rm-btn--chico" onClick={() => poner({ vehiculo_id: '', vehiculo_desc: '' })}>Cambiar</button>}
              </p>
            ) : (
              <div className="rm-ancho">
                <Texto label="Buscar en el stock y el catálogo 0 km" ancho valor={busca} onCambio={setBusca} />
                <div className="rm-lista" style={{ marginTop: 8 }}>
                  {candidatos.map((v) => (
                    <button key={v.id} type="button" className="rm-fila" onClick={() => poner({ vehiculo_id: v.id, vehiculo_desc: nombreVehiculo(v), moneda: v.moneda, precio: v.precio ?? 0 })}>
                      <span><b>{nombreVehiculo(v)}</b><small>{v.dominio ?? (v.condicion === '0km' ? '0 km' : '')}</small></span>
                      <span>{v.origen === 'catalogo' ? 'Catálogo' : ETIQUETA_VEHICULO[v.estado]}</span><span className="rm-num">{formatoMonto(v.precio, v.moneda)}</span>
                    </button>
                  ))}
                  {busca.trim() && !candidatos.length && <small>Nada disponible con ese nombre.</small>}
                </div>
              </div>
            )}
            <h3>Cliente</h3>
            <Texto label="Nombre y apellido" requerido valor={o.cliente_nombre} onCambio={(cliente_nombre) => poner({ cliente_nombre })} />
            <Texto label="DNI o CUIT" valor={o.cliente_dni} onCambio={(x) => poner({ cliente_dni: x || null })} />
            <Texto label="Teléfono" tipo="tel" valor={o.cliente_telefono} onCambio={(x) => poner({ cliente_telefono: x || null })} />
            <Texto label="Email" tipo="email" valor={o.cliente_email} onCambio={(x) => poner({ cliente_email: x || null })} />
            <Texto label="Vendedor" valor={o.vendedor} onCambio={(x) => poner({ vendedor: x || null })} />
            <h3>Precio</h3>
            <Opciones<Moneda> label="Moneda" valor={o.moneda} onCambio={(moneda) => poner({ moneda })} opciones={[{ id: 'ARS', label: 'Pesos' }, { id: 'USD', label: 'Dólares' }]} />
            <Numero label="Precio" requerido valor={o.precio || null} onCambio={(x) => poner({ precio: x ?? 0 })} />
            <Numero label="Descuento" valor={o.descuento || null} onCambio={(x) => poner({ descuento: x ?? 0 })} />
            <Numero label="Transferencia y gastos" valor={o.gastos_transferencia || null} onCambio={(x) => poner({ gastos_transferencia: x ?? 0 })} />
            <div className="rm-checks">
              <label className="rm-check">
                <input type="checkbox" checked={!!o.permuta} onChange={(e) => poner({ permuta: e.target.checked ? { marca: '', modelo: '', anio: null, dominio: '', km: null, valor: 0 } : null })} /> Entrega un usado en parte de pago
              </label>
            </div>
            {o.permuta && (
              <div className="rm-campos">
                <Texto label="Marca del usado" valor={o.permuta.marca} onCambio={(x) => poner({ permuta: { ...o.permuta!, marca: x.toUpperCase() } })} />
                <Texto label="Modelo del usado" valor={o.permuta.modelo} onCambio={(x) => poner({ permuta: { ...o.permuta!, modelo: x.toUpperCase() } })} />
                <Numero label="Año del usado" sinMiles valor={o.permuta.anio} onCambio={(anio) => poner({ permuta: { ...o.permuta!, anio } })} />
                <Texto label="Dominio del usado" valor={o.permuta.dominio} onCambio={(x) => poner({ permuta: { ...o.permuta!, dominio: x.toUpperCase() } })} />
                <Numero label="Km del usado" valor={o.permuta.km} onCambio={(km) => poner({ permuta: { ...o.permuta!, km } })} />
                <Numero label="Valor de toma" valor={o.permuta.valor || null} onCambio={(x) => poner({ permuta: { ...o.permuta!, valor: x ?? 0 } })} />
              </div>
            )}
            <h3>Financiación</h3>
            <Numero label="Monto a financiar" valor={o.financiado || null} onCambio={(x) => poner({ financiado: x ?? 0 })} />
            {o.financiado > 0 && (
              <>
                <Texto label="Banco o financiera" valor={o.entidad} onCambio={(x) => poner({ entidad: x || null })} />
                <Numero label="Cuotas" valor={o.cuotas} onCambio={(cuotas) => poner({ cuotas })} />
                <Porcentaje label="TNA %" valor={o.tna} ayuda={o.tna != null && o.cuotas ? `Cuota estimada ${formatoMonto(Math.round(cuotaFrancesa(o.financiado, o.tna, o.cuotas)), o.moneda)}, sin gastos ni seguros` : 'La que informe la entidad'} onCambio={(tna) => poner({ tna })} />
              </>
            )}
            <h3>Seña y pagos</h3>
            <div className="rm-ancho">
              {o.pagos.map((p, i) => (
                <div key={p.id} className="rm-linea rm-linea--pago">
                  <input type="date" aria-label="Fecha del pago" value={p.fecha} onChange={(e) => pago(i, { fecha: e.target.value })} />
                  <select aria-label="Medio" value={p.medio} onChange={(e) => pago(i, { medio: e.target.value as MedioPago })}>{aOpciones(MEDIOS).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
                  <input inputMode="numeric" placeholder="Monto" aria-label="Monto del pago" value={p.monto ? p.monto.toLocaleString('es-AR') : ''} onChange={(e) => pago(i, { monto: Number(e.target.value.replace(/\D/g, '').slice(0, 13)) })} />
                  <input placeholder="Nota" aria-label="Nota del pago" value={p.nota} onChange={(e) => pago(i, { nota: e.target.value })} />
                  <button type="button" className="rm-btn rm-btn--chico" onClick={() => poner({ pagos: o.pagos.filter((_, j) => j !== i) })}>Quitar</button>
                </div>
              ))}
              <button type="button" className="rm-btn rm-btn--chico" style={{ marginTop: 8 }}
                onClick={() => poner({ pagos: [...o.pagos, { id: nuevoId(), fecha: hoy(), medio: 'efectivo', monto: 0, nota: o.pagos.length ? '' : 'Seña' }], reserva_vence: o.reserva_vence ?? sumarDias(hoy(), 7) })}>
                {o.pagos.length ? 'Agregar pago' : 'Cargar seña'}
              </button>
            </div>
            <Texto label="Reserva hasta" tipo="date" valor={o.reserva_vence} onCambio={(x) => poner({ reserva_vence: x || null })} />
          </>
        )}
        {inicial.estado === 'entregada' && (
          <>
            <h3>Foto de la entrega</h3>
            <SelectorFotos unica fotos={o.foto_entrega ? [o.foto_entrega] : []} onCambio={(f) => poner({ foto_entrega: f[0] ?? null })} />
            <div className="rm-checks"><label className="rm-check"><input type="checkbox" checked={o.publicar_entrega} onChange={(e) => poner({ publicar_entrega: e.target.checked })} /> Mostrar en «Entregas» de la web (con permiso del cliente)</label></div>
          </>
        )}
        <Texto label="Notas" filas={2} valor={o.notas} onCambio={(x) => poner({ notas: x || null })} />
        {!cerrada && <small className="rm-ancho">Los pagos se registran en la operación. No mueven la caja del ERP.</small>}
      </Formulario>
    </Dialogo>
  )
}
