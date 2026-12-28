import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { rutaPermitida } from '../../../utils/accesoAreas'
import { borrar, guardar, useColeccion, useSesion } from '../almacen'
import {
  alertasVehiculo, DIAS_STOCK_QUIETO, diasEnStock, diasEntre, ETIQUETA_ORIGEN, ETIQUETA_VEHICULO, filtrarVehiculos, formatoFecha,
  formatoMonto, hoy, margen, nivelStock, nombreVehiculo, nuevoId, TIPOS_VEHICULO, totalGastos, vehiculoVacio, type FiltroVehiculos
} from '../logica'
import { puedeBorrar, puedeEscribir, puedeVerCostos } from '../permisos'
import BotonAgregarAuto from '../ingreso/BotonAgregarAuto'
import SelectorFotos from '../SelectorFotos'
import type { Condicion, EstadoVehiculo, Moneda, Origen, Vehiculo } from '../tipos'
import { aOpciones, Chip, Dialogo, Formulario, Kpis, Numero, Opciones, Pagina, Paginador, Porcentaje, Texto, useAccion, usePaginas, Vacio } from '../ui'

const POR_PAGINA = 48
type Borrador = Omit<Vehiculo, 'id' | 'creado_en' | 'version'> & { id?: string; version?: number }

export default function VehiculosPage() {
  const { filas, cargando, error } = useColeccion('vehiculos')
  const sesion = useSesion()
  const [params, setParams] = useSearchParams()
  const [filtro, setFiltro] = useState<FiltroVehiculos>({ condicion: 'usado' })
  const [conAvisos, setConAvisos] = useState(false)
  const [soloQuietos, setSoloQuietos] = useState(false)
  const [editando, setEditando] = useState<Borrador | null>(null)

  const marcas = useMemo(() => [...new Set(filas.map((v) => v.marca))].sort(), [filas])
  const avisos = useMemo(() => new Map(filas.filter((v) => v.estado !== 'vendido' && v.estado !== 'baja').map((v) => [v.id, alertasVehiculo(v)] as const).filter(([, a]) => a.length)), [filas])
  const lista = useMemo(() => {
    const l = filtrarVehiculos(filas, filtro)
    return l.filter((v) => (!conAvisos || avisos.has(v.id)) && (!soloQuietos || (diasEnStock(v) ?? 0) >= DIAS_STOCK_QUIETO))
  }, [filas, filtro, conAvisos, soloQuietos, avisos])
  const paginas = usePaginas(lista, POR_PAGINA, JSON.stringify([filtro, conAvisos, soloQuietos]))
  const quietos = useMemo(() => filas.filter((v) => (diasEnStock(v) ?? 0) >= DIAS_STOCK_QUIETO).length, [filas])
  const cambiar = (f: FiltroVehiculos) => {
    setFiltro((x) => ({ ...x, ...f }))
  }

  const fisicos = filas.filter((v) => v.origen !== 'catalogo')
  const cuantos = (e: EstadoVehiculo) => fisicos.filter((v) => v.estado === e).length
  const valor = (m: Moneda) => fisicos.filter((v) => v.moneda === m && (v.estado === 'disponible' || v.estado === 'reservado')).reduce((s, v) => s + (v.precio ?? 0), 0)
  const kpi = (estado: EstadoVehiculo) => ({
    label: ETIQUETA_VEHICULO[estado],
    valor: cuantos(estado),
    activo: filtro.estado === estado,
    onClick: () => cambiar({ estado: filtro.estado === estado ? '' : estado, condicion: '', origen: '' })
  })

  const abierto = filas.find((v) => v.id === params.get('id'))
  const abrir = (id: string | null) => setParams(id ? { id } : {}, { replace: !id })

  return (
    <Pagina
      titulo="Vehículos"
      error={error}
      acciones={puedeEscribir('vehiculos', sesion) && (
        <>
          <button type="button" className="rm-btn" onClick={() => setEditando({ ...vehiculoVacio() })}>Cargar sin revisión</button>
          <BotonAgregarAuto className="rm-btn rm-btn--pri">Agregar auto</BotonAgregarAuto>
        </>
      )}
    >
      <Kpis
        datos={[
          kpi('preparacion'), kpi('disponible'), kpi('reservado'), kpi('vendido'),
          { label: 'Para revisar', valor: avisos.size, nota: 'precio, km o fotos', activo: conAvisos, onClick: () => { setConAvisos(!conAvisos); cambiar({ condicion: '', estado: '' }) } },
          {
            label: `Más de ${DIAS_STOCK_QUIETO} días`, valor: quietos, nota: 'en el salón sin venderse', activo: soloQuietos,
            onClick: () => { setSoloQuietos(!soloQuietos); cambiar({ condicion: '', estado: '', orden: soloQuietos ? 'recientes' : 'antiguedad' }) }
          },
          { label: 'Stock en venta', valor: `$ ${Math.round(valor('ARS') / 1e6).toLocaleString('es-AR')} M`, nota: valor('USD') ? `más ${formatoMonto(valor('USD'), 'USD')}` : 'millones de pesos, a precio de lista' }
        ]}
      />
      <div className="rm-filtros">
        <input type="search" placeholder="Buscar marca, modelo, año o dominio" aria-label="Buscar" value={filtro.texto ?? ''} onChange={(e) => cambiar({ texto: e.target.value })} />
        <select aria-label="Condición" value={filtro.condicion ?? ''} onChange={(e) => cambiar({ condicion: e.target.value })}>
          <option value="">Usados y 0 km</option><option value="usado">Usados</option><option value="0km">0 km</option>
        </select>
        <select aria-label="Marca" value={filtro.marca ?? ''} onChange={(e) => cambiar({ marca: e.target.value })}>
          <option value="">Todas las marcas</option>{marcas.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select aria-label="Origen" value={filtro.origen ?? ''} onChange={(e) => cambiar({ origen: e.target.value })}>
          <option value="">Todos los orígenes</option>{aOpciones(ETIQUETA_ORIGEN).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        <select aria-label="Estado" value={filtro.estado ?? ''} onChange={(e) => cambiar({ estado: e.target.value })}>
          <option value="">Todos los estados</option>{aOpciones(ETIQUETA_VEHICULO).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        <select aria-label="Orden" value={filtro.orden ?? 'recientes'} onChange={(e) => cambiar({ orden: e.target.value as FiltroVehiculos['orden'] })}>
          <option value="recientes">Más recientes</option><option value="precio_asc">Menor precio</option><option value="precio_desc">Mayor precio</option><option value="km_asc">Menos km</option><option value="antiguedad">Más días en stock</option>
        </select>
      </div>

      {cargando ? <Vacio>Cargando el stock…</Vacio> : !lista.length ? <Vacio>Ningún vehículo con estos filtros.</Vacio> : (
        <div className="rm-grilla">
          {paginas.visibles.map((v) => {
            const dias = diasEnStock(v)
            const specs = [v.anio, v.km != null && `${v.km.toLocaleString('es-AR')} km`, v.transmision, v.combustible].filter(Boolean)
            const extra = [v.dominio, v.origen !== 'propio' && ETIQUETA_ORIGEN[v.origen]].filter(Boolean)
            return (
              <button key={v.id} type="button" className="rm-auto" onClick={() => abrir(v.id)}>
                <span className="rm-foto">
                  {v.fotos[0] ? <img src={v.fotos[0]} alt="" loading="lazy" /> : <span className="rm-foto-vacia">Sin fotos</span>}
                  {v.origen !== 'catalogo' && <Chip tono={v.estado}>{ETIQUETA_VEHICULO[v.estado]}</Chip>}
                  {dias != null && (
                    <span className="rm-dias" data-nivel={nivelStock(dias)} title={`Ingresó hace ${dias} días`}>
                      {dias} {dias === 1 ? 'día' : 'días'}
                    </span>
                  )}
                  {v.fotos.length > 1 && <span className="rm-cant-fotos">{v.fotos.length} fotos</span>}
                </span>
                <span className="rm-auto-datos">
                  <b>{v.marca} {v.modelo}</b>
                  {specs.length > 0 && <span className="rm-specs">{specs.map((x) => <i key={String(x)}>{x}</i>)}</span>}
                  {extra.length > 0 && <small>{extra.join(' · ')}</small>}
                  {avisos.get(v.id)?.slice(0, 1).map((a) => <span key={a} className="rm-aviso">{a}</span>)}
                  <strong className="rm-auto-precio">{formatoMonto(v.precio, v.moneda)}</strong>
                </span>
              </button>
            )
          })}
        </div>
      )}
      <Paginador paginas={paginas} nombre={['vehículo', 'vehículos']} />

      {abierto && !editando && <Ficha v={abierto} onCerrar={() => abrir(null)} onEditar={() => setEditando(abierto)} />}
      {editando && <Edicion inicial={editando} marcas={marcas} onCerrar={() => setEditando(null)} />}
    </Pagina>
  )
}

function Ficha({ v, onCerrar, onEditar }: { v: Vehiculo; onCerrar: () => void; onEditar: () => void }) {
  const sesion = useSesion()
  const navigate = useNavigate()
  const [foto, setFoto] = useState(0)
  const { correr, ocupado, error } = useAccion()
  const { filas: operaciones } = useColeccion('operaciones', puedeEscribir('operaciones', sesion))
  const suyas = operaciones.filter((o) => o.vehiculo_id === v.id)
  const m = margen(v, v.precio)
  const edita = puedeEscribir('vehiculos', sesion)
  const datos: Array<[string, string | number | null | false]> = [
    ['Condición', v.condicion === '0km' ? '0 km' : 'Usado'], ['Origen', ETIQUETA_ORIGEN[v.origen]], ['Año', v.anio],
    ['Kilómetros', v.km == null ? null : v.km.toLocaleString('es-AR')], ['Dominio', v.dominio], ['Tipo', v.tipo], ['Color', v.color],
    ['Combustible', v.combustible], ['Transmisión', v.transmision], ['Motor', v.motor_nro], ['Chasis', v.chasis_nro],
    ['Ingreso', v.fecha_ingreso && `${formatoFecha(v.fecha_ingreso)}${v.estado === 'vendido' ? '' : ` (${diasEntre(v.fecha_ingreso, hoy())} días en stock)`}`],
    ['Venta', v.fecha_venta && formatoFecha(v.fecha_venta)]
  ]
  return (
    <Dialogo ancho titulo={nombreVehiculo(v)} onCerrar={onCerrar}>
      <div className="rm-cuerpo rm-detalle">
        <div className="rm-galeria">
          {v.fotos.length ? <img src={v.fotos[foto] ?? v.fotos[0]} alt={`Foto ${foto + 1} de ${nombreVehiculo(v)}`} /> : <div className="rm-foto-vacia">Sin fotos</div>}
          {v.fotos.length > 1 && (
            <div className="rm-mini">
              {v.fotos.map((f, i) => <button key={f} type="button" aria-label={`Ver foto ${i + 1}`} aria-current={i === foto} onClick={() => setFoto(i)}><img src={f} alt="" loading="lazy" /></button>)}
            </div>
          )}
          {v.descripcion && <div className="rm-bloque"><h3>Descripción</h3><p>{v.descripcion}</p></div>}
          {v.notas && <div className="rm-bloque"><h3>Notas internas</h3><p>{v.notas}</p></div>}
        </div>
        <div>
          <Chip tono={v.estado}>{ETIQUETA_VEHICULO[v.estado]}</Chip>
          <p className="rm-precio">{formatoMonto(v.precio, v.moneda)}</p>
          {alertasVehiculo(v).map((a) => <p key={a} className="rm-aviso">{a}</p>)}
          {error && <p className="rm-error" role="alert">{error}</p>}
          <div className="rm-botonera">
            {puedeEscribir('operaciones', sesion) && (v.estado === 'disponible' || v.origen === 'catalogo') && (
              <button type="button" className="rm-btn rm-btn--pri" onClick={() => navigate(`/operaciones?vehiculo=${encodeURIComponent(v.id)}`)}>Nueva operación</button>
            )}
            <button type="button" className="rm-btn" onClick={() => navigate(`/agenda?vehiculo=${encodeURIComponent(v.id)}`)}>Agendar prueba</button>
            {puedeEscribir('ordenes', sesion) && rutaPermitida(sesion, '/taller') && v.origen !== 'catalogo' && v.estado !== 'vendido' && v.estado !== 'baja' && (
              <button type="button" className="rm-btn" onClick={() => navigate(`/taller?vehiculo=${encodeURIComponent(v.id)}`)}>Mandar al taller</button>
            )}
            {edita && <button type="button" className="rm-btn" onClick={onEditar}>Editar</button>}
            {edita && v.estado === 'preparacion' && (
              <button type="button" className="rm-btn" disabled={ocupado} onClick={() => correr(() => guardar('vehiculos', { id: v.id, version: v.version, estado: 'disponible' }, sesion))}>Pasar a disponible</button>
            )}
            {edita && (
              <button type="button" className="rm-btn" disabled={ocupado} onClick={() => correr(() => guardar('vehiculos', { id: v.id, version: v.version, publicado: !v.publicado }, sesion))}>
                {v.publicado ? 'Quitar de la web' : 'Publicar en la web'}
              </button>
            )}
          </div>
          <dl className="rm-datos">
            {datos.filter(([, x]) => x).map(([k, x]) => [<dt key={k}>{k}</dt>, <dd key={`${k}-v`}>{x}</dd>])}
          </dl>
          {puedeVerCostos(sesion.rol) && v.origen !== 'catalogo' && (
            <div className="rm-bloque">
              <h3>{v.origen === 'consignacion' ? 'Consignación' : 'Costo y margen'}</h3>
              <dl className="rm-datos">
                {v.origen === 'consignacion' ? (
                  <>
                    <dt>Dueño</dt><dd>{[v.consignante_nombre, v.consignante_telefono].filter(Boolean).join(' · ') || 'Sin cargar'}</dd>
                    <dt>Comisión</dt><dd>{v.comision_pct == null ? 'Sin cargar' : `${String(v.comision_pct).replace('.', ',')} %`}</dd>
                  </>
                ) : <><dt>Compra</dt><dd>{v.costo_compra == null ? 'Sin cargar' : formatoMonto(v.costo_compra, v.moneda)}</dd></>}
                <dt>Gastos ({v.gastos.length})</dt><dd>{formatoMonto(totalGastos(v), v.moneda)}</dd>
                <dt className="rm-total">Margen estimado</dt>
                <dd className="rm-total">{m ? `${formatoMonto(m.monto, v.moneda)} (${m.pct.toFixed(1).replace('.', ',')} %)` : '—'}</dd>
              </dl>
            </div>
          )}
          {suyas.length > 0 && (
            <div className="rm-bloque">
              <h3>Operaciones</h3>
              <ul className="rm-historial">
                {suyas.map((o) => <li key={o.id}><button type="button" className="rm-btn rm-btn--chico" onClick={() => navigate(`/operaciones?id=${encodeURIComponent(o.id)}`)}>{o.numero}</button> {o.cliente_nombre} <Chip tono={o.estado}>{o.estado}</Chip></li>)}
              </ul>
            </div>
          )}
          {puedeBorrar(sesion.rol) && (
            <div className="rm-botonera">
              <button type="button" className="rm-btn rm-btn--chico rm-btn--peligro" disabled={ocupado}
                onClick={() => window.confirm(`¿Borrar ${nombreVehiculo(v)}? No se puede deshacer.`) && correr(async () => { await borrar('vehiculos', v.id, sesion); onCerrar() })}>
                Borrar vehículo
              </button>
            </div>
          )}
        </div>
      </div>
    </Dialogo>
  )
}

function Edicion({ inicial, marcas, onCerrar }: { inicial: Borrador; marcas: string[]; onCerrar: () => void }) {
  const sesion = useSesion()
  const [v, setV] = useState(inicial)
  const poner = (x: Partial<Borrador>) => setV((a) => ({ ...a, ...x }))
  const costos = puedeVerCostos(sesion.rol)
  const enOperacion = inicial.estado === 'reservado' || inicial.estado === 'vendido'
  return (
    <Dialogo ancho titulo={inicial.id ? 'Editar vehículo' : 'Ingresar vehículo'} onCerrar={onCerrar}>
      <Formulario onCerrar={onCerrar} onGuardar={() => guardar('vehiculos', v, sesion)}>
        <Opciones<Condicion> label="Condición" valor={v.condicion} onCambio={(condicion) => poner({ condicion })} opciones={[{ id: 'usado', label: 'Usado' }, { id: '0km', label: '0 km' }]} />
        <Opciones<Origen> label="Origen" valor={v.origen} onCambio={(origen) => poner({ origen })} opciones={aOpciones(ETIQUETA_ORIGEN)} />
        {!enOperacion && (
          <Opciones<EstadoVehiculo> label="Estado" valor={v.estado} onCambio={(estado) => poner({ estado })}
            opciones={aOpciones(ETIQUETA_VEHICULO).filter((o) => o.id !== 'reservado' && o.id !== 'vendido')} />
        )}
        <Texto label="Marca" requerido valor={v.marca} lista={marcas} onCambio={(x) => poner({ marca: x.toUpperCase() })} />
        <Texto label="Modelo y versión" requerido valor={v.modelo} onCambio={(x) => poner({ modelo: x.toUpperCase() })} />
        <Numero label="Año" sinMiles valor={v.anio} onCambio={(anio) => poner({ anio })} />
        <Numero label="Kilómetros" valor={v.km} onCambio={(km) => poner({ km })} />
        <Texto label="Dominio" valor={v.dominio} onCambio={(x) => poner({ dominio: x.toUpperCase().replace(/\s/g, '') || null })} />
        <Texto label="Tipo" valor={v.tipo} lista={TIPOS_VEHICULO} onCambio={(x) => poner({ tipo: x.toUpperCase() || null })} />
        <Texto label="Color" valor={v.color} onCambio={(color) => poner({ color: color || null })} />
        <Texto label="Combustible" valor={v.combustible} lista={['Nafta', 'Diésel', 'Nafta y GNC', 'Híbrido', 'Eléctrico']} onCambio={(x) => poner({ combustible: x || null })} />
        <Texto label="Transmisión" valor={v.transmision} lista={['Manual', 'Automática']} onCambio={(x) => poner({ transmision: x || null })} />
        <Texto label="Número de motor" valor={v.motor_nro} onCambio={(x) => poner({ motor_nro: x || null })} />
        <Texto label="Número de chasis" valor={v.chasis_nro} onCambio={(x) => poner({ chasis_nro: x || null })} />
        <Texto label="Fecha de ingreso" tipo="date" valor={v.fecha_ingreso} onCambio={(x) => poner({ fecha_ingreso: x || null })} />
        <h3>Precio</h3>
        <Opciones<Moneda> label="Moneda" valor={v.moneda} onCambio={(moneda) => poner({ moneda })} opciones={[{ id: 'ARS', label: 'Pesos' }, { id: 'USD', label: 'Dólares' }]} />
        <Numero label="Precio de venta" ayuda="Vacío: en la web dice «Consultar»" valor={v.precio} onCambio={(precio) => poner({ precio })} />
        {costos && v.origen === 'propio' && <Numero label="Costo de compra" ayuda="En la misma moneda" valor={v.costo_compra} onCambio={(costo_compra) => poner({ costo_compra })} />}
        {costos && v.origen === 'consignacion' && (
          <>
            <Porcentaje label="Comisión %" valor={v.comision_pct} onCambio={(comision_pct) => poner({ comision_pct })} />
            <Texto label="Dueño" valor={v.consignante_nombre} onCambio={(x) => poner({ consignante_nombre: x || null })} />
            <Texto label="Teléfono del dueño" tipo="tel" valor={v.consignante_telefono} onCambio={(x) => poner({ consignante_telefono: x || null })} />
          </>
        )}
        {costos && v.origen !== 'catalogo' && (
          <div className="rm-ancho">
            <div className="rm-campo"><span>Gastos de preparación</span></div>
            {v.gastos.map((g, i) => {
              const cambiar = (x: Partial<typeof g>) => poner({ gastos: v.gastos.map((y, j) => (j === i ? { ...y, ...x } : y)) })
              return (
                <div key={g.id} className="rm-linea">
                  <input type="date" aria-label="Fecha del gasto" value={g.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />
                  <input placeholder="Concepto" aria-label="Concepto" required value={g.concepto} onChange={(e) => cambiar({ concepto: e.target.value })} />
                  <input inputMode="numeric" placeholder="Monto" aria-label="Monto" required value={g.monto ? g.monto.toLocaleString('es-AR') : ''} onChange={(e) => cambiar({ monto: Number(e.target.value.replace(/\D/g, '').slice(0, 13)) })} />
                  <button type="button" className="rm-btn rm-btn--chico" onClick={() => poner({ gastos: v.gastos.filter((_, j) => j !== i) })}>Quitar</button>
                </div>
              )
            })}
            <button type="button" className="rm-btn rm-btn--chico" style={{ marginTop: 8 }} onClick={() => poner({ gastos: [...v.gastos, { id: nuevoId(), fecha: hoy(), concepto: '', monto: 0 }] })}>Agregar gasto</button>
          </div>
        )}
        <h3>Publicación</h3>
        <SelectorFotos fotos={v.fotos} onCambio={(fotos) => poner({ fotos })} />
        <Texto label="Descripción para la web" filas={3} valor={v.descripcion} onCambio={(x) => poner({ descripcion: x || null })} />
        <div className="rm-checks">
          <label className="rm-check"><input type="checkbox" checked={v.publicado} onChange={(e) => poner({ publicado: e.target.checked })} /> Publicado en la web</label>
          <label className="rm-check"><input type="checkbox" checked={v.destacado} onChange={(e) => poner({ destacado: e.target.checked })} /> Destacado en el inicio</label>
        </div>
        <Texto label="Notas internas" filas={2} valor={v.notas} onCambio={(x) => poner({ notas: x || null })} />
      </Formulario>
    </Dialogo>
  )
}
