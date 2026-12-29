import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AREAS_ORDEN, areasOrdenDe, esAreaOrden, ETIQUETA_AREA, type AreaOrden } from '../areas'
import { borrar, guardar, pasar, useColeccion, useSesion } from '../almacen'
import BotonAgregarAuto from '../ingreso/BotonAgregarAuto'
import { formatoFecha, formatoMonto, hoy, linkWhatsApp, nombreVehiculo, nuevoId, sumarDias } from '../logica'
import { puedeBorrar, puedeEscribir } from '../permisos'
import SelectorFotos from '../SelectorFotos'
import {
  COLUMNAS_TALLER, cuentaOrden, diasEnTaller, ETIQUETA_COMBUSTIBLE, ETIQUETA_ORDEN, impedimentoOrden, ordenActiva, ordenAtrasada, ordenVacia,
  PASOS_ORDEN, pasoOrden, proximosEstadosOrden, subtotalItem, TRABAJOS_FRECUENTES
} from '../taller'
import type { EstadoOrden, ItemOrden, MedioPago, Moneda, OrdenTaller, Pago, Vehiculo } from '../tipos'
import { aOpciones, Chip, Dialogo, Formulario, Kpis, Numero, Opciones, Pagina, Paginador, Texto, useAccion, usePaginas, Vacio, WhatsApp } from '../ui'

const MEDIOS: Record<MedioPago, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta', cheque: 'Cheque', mercadopago: 'Mercado Pago' }
/** Color de la etiqueta de cada estado (mismas clases que el resto de la concesionaria). */
const TONO: Record<EstadoOrden, string> = {
  turno: 'nueva', recibido: 'nueva', diagnostico: 'en_curso', presupuesto: 'reservada', reparacion: 'en_curso', repuestos: 'observado',
  control: 'en_curso', listo: 'listo', entregado: 'entregada', cancelado: 'cancelado'
}

type Borrador = Omit<OrdenTaller, 'id' | 'numero' | 'codigo' | 'creado_en' | 'version'> & Partial<Pick<OrdenTaller, 'id' | 'numero' | 'codigo' | 'version' | 'creado_en'>>

export const linkSeguimiento = (codigo: string) => `${window.location.origin}/web/taller/${codigo}`

/** Mensaje de WhatsApp según el momento de la orden, con el link de seguimiento. */
function mensajeCliente(o: OrdenTaller): string {
  const nombre = o.cliente_nombre.split(' ')[0]
  const auto = `${o.marca} ${o.modelo}`
  const link = linkSeguimiento(o.codigo)
  const c = cuentaOrden(o)
  if (o.estado === 'presupuesto')
    return `Hola ${nombre}, te escribimos del taller de Rubia Motors. El presupuesto de tu ${auto} está listo (${formatoMonto(c.total, o.moneda)}). Lo podés ver y aprobar acá: ${link}`
  if (o.estado === 'listo')
    return `Hola ${nombre}, tu ${auto} está listo para retirar.${c.saldo > 0 ? ` Saldo: ${formatoMonto(c.saldo, o.moneda)}.` : ''} Detalle: ${link}`
  if (o.estado === 'turno')
    return `Hola ${nombre}, te escribimos del taller de Rubia Motors por el turno de tu ${auto}.${o.fecha_turno ? ` Te esperamos el ${formatoFecha(o.fecha_turno)}.` : ''} Seguimiento: ${link}`
  return `Hola ${nombre}, podés seguir el estado de tu ${auto} en el taller de Rubia Motors acá: ${link}`
}

/** Tablero de órdenes. El Taller se divide en áreas; Equipamiento es un departamento con el mismo sistema. */
export default function TallerPage({ equipamiento = false, pestanas }: { equipamiento?: boolean; pestanas?: ReactNode }) {
  const { filas: todas, cargando, error } = useColeccion('ordenes')
  const { filas: vehiculos } = useColeccion('vehiculos')
  const sesion = useSesion()
  const [params, setParams] = useSearchParams()
  const propias = areasOrdenDe(sesion).filter((a) => (a === 'equipamiento') === equipamiento)
  const pedida = params.get('area')
  const area = esAreaOrden(pedida) && propias.includes(pedida) ? pedida : ''
  const filas = useMemo(() => todas.filter((o) => (area ? o.area === area : (o.area === 'equipamiento') === equipamiento)), [todas, area, equipamiento])
  const ir = (x: { area?: string; id?: string }) => setParams({ ...(x.area ? { area: x.area } : {}), ...(x.id ? { id: x.id } : {}) })
  const abrir = (id?: string) => ir({ area, id })
  const barraAreas = useRef<HTMLDivElement>(null)
  // En el celular los botones de área no entran: la barra se corre hasta el elegido.
  useEffect(() => {
    const barra = barraAreas.current
    const elegido = barra?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (barra && elegido) barra.scrollLeft += elegido.getBoundingClientRect().left - barra.getBoundingClientRect().left - (barra.clientWidth - elegido.clientWidth) / 2
  }, [area])
  const nuevaEn = area || (propias.includes('mecanica') ? 'mecanica' : propias[0])
  const [texto, setTexto] = useState('')
  const [mecanico, setMecanico] = useState('')
  const [vista, setVista] = useState<'tablero' | 'historial'>('tablero')
  const [filtroKpi, setFiltroKpi] = useState<'' | 'atrasadas' | 'presupuesto' | 'listo'>('')
  const [editando, setEditando] = useState<Borrador | null>(null)

  // Llegar desde la ficha de un vehículo del stock: abre una orden de reacondicionamiento.
  useEffect(() => {
    const id = params.get('vehiculo')
    if (!id || !vehiculos.length) return
    const v = vehiculos.find((x) => x.id === id)
    if (v) setEditando({ ...desdeStock(v), area: nuevaEn })
    setParams({}, { replace: true })
  }, [params, vehiculos, setParams, nuevaEn])

  const mecanicos = useMemo(() => [...new Set(filas.map((o) => o.mecanico).filter((x): x is string => !!x))].sort(), [filas])
  const lista = useMemo(() => {
    const t = texto.trim().toLowerCase()
    return filas.filter((o) => {
      if (mecanico && o.mecanico !== mecanico) return false
      if (filtroKpi === 'atrasadas' && !ordenAtrasada(o)) return false
      if (filtroKpi && filtroKpi !== 'atrasadas' && o.estado !== filtroKpi) return false
      return !t || `${o.numero} ${o.cliente_nombre} ${o.marca} ${o.modelo} ${o.dominio ?? ''} ${o.mecanico ?? ''}`.toLowerCase().includes(t)
    })
  }, [filas, texto, mecanico, filtroKpi])
  const historial = lista.filter((o) => !ordenActiva(o.estado))
  const paginas = usePaginas(historial, undefined, `${texto}|${mecanico}|${filtroKpi}|${area}`)

  const activas = filas.filter((o) => ordenActiva(o.estado))
  const turnos = activas.filter((o) => o.estado === 'turno').length
  const mes = hoy().slice(0, 7)
  const facturado = (m: Moneda) =>
    filas.filter((o) => o.estado === 'entregado' && o.tipo === 'cliente' && o.moneda === m && o.fecha_entrega?.startsWith(mes)).reduce((s, o) => s + cuentaOrden(o).total, 0)
  const kpi = (clave: typeof filtroKpi, label: string, valor: number, nota?: string) => ({
    label, valor, nota, activo: filtroKpi === clave, onClick: () => { setFiltroKpi(filtroKpi === clave ? '' : clave); setVista('tablero') }
  })
  const abierta = todas.find((o) => o.id === params.get('id'))
  const escribe = puedeEscribir('ordenes', sesion) && propias.length > 0

  return (
    <Pagina
      titulo={equipamiento ? 'Equipamiento' : area ? `Taller: ${ETIQUETA_AREA[area]}` : 'Taller'}
      error={error}
      acciones={
        <>
          <a className="rm-btn" href="/web/taller" target="_blank" rel="noreferrer">Página para clientes ↗</a>
          <button type="button" className="rm-btn" aria-pressed={vista === 'historial'} onClick={() => setVista(vista === 'tablero' ? 'historial' : 'tablero')}>
            {vista === 'tablero' ? 'Ver entregados' : 'Ver tablero'}
          </button>
          {escribe && <BotonAgregarAuto className="rm-btn rm-btn--pri" recibir={nuevaEn}>Recibir vehículo</BotonAgregarAuto>}
        </>
      }
    >
      {pestanas}
      {propias.length > 1 && (
        <div ref={barraAreas} className="rm-areas" role="group" aria-label="Área del taller">
          {(['', ...propias] as const).map((a) => (
            <button key={a} type="button" aria-pressed={area === a} onClick={() => { ir({ area: a }); setMecanico('') }}>
              {a ? ETIQUETA_AREA[a] : 'Todas'} <span>{todas.filter((o) => (a ? o.area === a : o.area !== 'equipamiento') && ordenActiva(o.estado)).length}</span>
            </button>
          ))}
        </div>
      )}
      <Kpis
        datos={[
          { label: equipamiento ? 'En equipamiento' : area ? `En ${ETIQUETA_AREA[area].toLowerCase()}` : 'En el taller', valor: activas.filter((o) => o.estado !== 'turno').length, nota: turnos === 1 ? '1 turno por venir' : `${turnos} turnos por venir` },
          kpi('presupuesto', 'Esperan aprobación', filas.filter((o) => o.estado === 'presupuesto').length, 'presupuestos enviados'),
          kpi('atrasadas', 'Atrasadas', filas.filter((o) => ordenAtrasada(o)).length, 'pasó la fecha prometida'),
          kpi('listo', 'Para retirar', filas.filter((o) => o.estado === 'listo').length, 'avisá al cliente'),
          { label: 'Facturado este mes', valor: formatoMonto(facturado('ARS')), nota: facturado('USD') ? `más ${formatoMonto(facturado('USD'), 'USD')}` : 'trabajos entregados' }
        ]}
      />
      <div className="rm-filtros">
        <input type="search" aria-label="Buscar orden" placeholder="Buscar cliente, vehículo, dominio o número" value={texto} onChange={(e) => setTexto(e.target.value)} />
        {mecanicos.length > 0 && (
          <select aria-label="Responsable" value={mecanico} onChange={(e) => setMecanico(e.target.value)}>
            <option value="">Responsables</option>{mecanicos.map((m) => <option key={m}>{m}</option>)}
          </select>
        )}
      </div>

      {cargando ? <Vacio>Cargando las órdenes…</Vacio> : vista === 'historial' ? (
        <div className="rm-lista">
          {paginas.visibles.map((o) => (
            <button key={o.id} type="button" className="rm-fila" onClick={() => abrir(o.id)}>
              <span><b>{o.marca} {o.modelo}</b><small>{o.numero} · {o.cliente_nombre}</small></span>
              <span>{o.motivo.slice(0, 80)}<small>{o.fecha_entrega ? `Entregado ${formatoFecha(o.fecha_entrega)}` : ''}</small></span>
              <span className="rm-num">{formatoMonto(cuentaOrden(o).total, o.moneda)}</span>
              <Chip tono={TONO[o.estado]}>{ETIQUETA_ORDEN[o.estado]}</Chip>
            </button>
          ))}
          {!historial.length && <Vacio>Todavía no hay trabajos entregados.</Vacio>}
          <Paginador paginas={paginas} nombre={['trabajo entregado', 'trabajos entregados']} />
        </div>
      ) : !activas.length && !filtroKpi && !texto ? (
        <Vacio>{equipamiento || area ? 'No hay vehículos en esta área. Tocá «Recibir vehículo» para abrir una orden.' : 'El taller está vacío. Tocá «Recibir vehículo» para abrir la primera orden, o compartí la página para clientes para que pidan turno.'}</Vacio>
      ) : (
        <div className="rm-tablero rm-tablero--taller">
          {COLUMNAS_TALLER.map((e) => {
            const col = lista.filter((o) => o.estado === e)
            if (!col.length && (e === 'repuestos' || e === 'control')) return null
            return (
              <section key={e} className="rm-columna" data-estado={e} data-vacia={!col.length || undefined}>
                <h2>{ETIQUETA_ORDEN[e]} <span>{col.length}</span></h2>
                {col.map((o) => <TarjetaOrden key={o.id} o={o} conArea={!equipamiento && !area && propias.length > 1} onAbrir={() => abrir(o.id)} />)}
              </section>
            )
          })}
        </div>
      )}
      {abierta && !editando && <Detalle o={abierta} onCerrar={() => abrir()} onEditar={() => setEditando(abierta)} />}
      {editando && (
        <Edicion inicial={editando} vehiculos={vehiculos} mecanicos={mecanicos} onCerrar={() => setEditando(null)} areas={propias} onCreada={(id, a) => ir({ area: area && a, id })} />
      )}
    </Pagina>
  )
}

function desdeStock(v: Vehiculo): Borrador {
  return {
    ...ordenVacia(), tipo: 'stock', vehiculo_id: v.id, marca: v.marca, modelo: v.modelo, anio: v.anio, dominio: v.dominio, km: v.km,
    cliente_nombre: 'Rubia Motors (stock)', motivo: 'Reacondicionamiento para la venta', moneda: v.moneda
  }
}

function TarjetaOrden({ o, conArea, onAbrir }: { o: OrdenTaller; conArea: boolean; onAbrir: () => void }) {
  const c = cuentaOrden(o)
  const dias = diasEnTaller(o)
  const atrasada = ordenAtrasada(o)
  return (
    <button type="button" className="rm-tarjeta rm-ot" data-atrasada={atrasada} onClick={onAbrir}>
      <small>{[o.numero, conArea && ETIQUETA_AREA[o.area], o.mecanico].filter(Boolean).join(' · ')}</small>
      <b>{o.marca} {o.modelo}</b>
      <span>{[o.dominio, o.cliente_nombre].filter(Boolean).join(' · ')}</span>
      <small className="rm-ot-motivo">{o.motivo}</small>
      <span className="rm-ot-pie">
        {o.estado === 'turno' ? (
          <Chip tono="nueva">{o.fecha_turno ? `Turno ${formatoFecha(o.fecha_turno)}` : 'A confirmar día'}</Chip>
        ) : (
          <span className="rm-ot-dias" data-nivel={dias >= 7 ? 'alto' : dias >= 3 ? 'medio' : ''}>{dias === 0 ? 'Hoy' : `${dias} ${dias === 1 ? 'día' : 'días'}`}</span>
        )}
        {o.tipo === 'stock' && <Chip tono="facturada">Stock</Chip>}
        {atrasada && <Chip tono="vencido">Atrasada</Chip>}
        {c.total > 0 && <strong>{formatoMonto(c.total, o.moneda)}</strong>}
      </span>
      {o.estado === 'presupuesto' && c.pendiente > 0 && <small>Espera respuesta por {formatoMonto(c.pendiente, o.moneda)}</small>}
    </button>
  )
}

function Detalle({ o, onCerrar, onEditar }: { o: OrdenTaller; onCerrar: () => void; onEditar: () => void }) {
  const sesion = useSesion()
  const { correr, ocupado, error } = useAccion()
  const [novedad, setNovedad] = useState('')
  const [publica, setPublica] = useState(true)
  const [copiado, setCopiado] = useState(false)
  const [foto, setFoto] = useState(0)
  const c = cuentaOrden(o)
  const edita = puedeEscribir('ordenes', sesion)
  const cambiarArea = (area: AreaOrden) => {
    const pierde = !areasOrdenDe(sesion).includes(area)
    if (pierde && !window.confirm(`Al pasarla a ${ETIQUETA_AREA[area]} dejás de ver esta orden. ¿Seguir?`)) return
    void correr(async () => {
      await guardar('ordenes', { id: o.id, version: o.version, area }, sesion)
      if (pierde) onCerrar()
    })
  }
  const siguientes = proximosEstadosOrden(o.estado).filter((e) => e !== 'cancelado')
  const [principal, ...otros] = siguientes
  const traba = principal && impedimentoOrden(o, principal)
  const paso = pasoOrden(o.estado)
  const link = linkSeguimiento(o.codigo)
  const CONFIRMAR: Partial<Record<EstadoOrden, string>> = {
    entregado: '¿Entregaste el vehículo? La orden se cierra.',
    listo: o.tipo === 'cliente' ? 'El cliente va a ver «Listo para retirar» en su página. ¿Seguir?' : undefined
  }
  const responder = (id: string, aprobado: boolean) =>
    correr(() => guardar('ordenes', { id: o.id, version: o.version, items: o.items.map((i) => (i.id === id ? { ...i, aprobado } : i)) }, sesion))
  const enviarNovedad = () =>
    correr(async () => {
      await guardar('ordenes', { id: o.id, version: o.version, novedad: { texto: novedad, publico: publica } } as Partial<OrdenTaller>, sesion)
      setNovedad('')
    })

  return (
    <Dialogo ancho titulo={`${o.numero} · ${o.marca} ${o.modelo}`} onCerrar={onCerrar}>
      <div className="rm-cuerpo">
        {o.estado === 'cancelado' ? <Chip tono="cancelado">Orden cancelada</Chip> : o.estado === 'turno' ? (
          <p className="rm-ot-turno">Turno {o.fecha_turno ? `para el ${formatoFecha(o.fecha_turno)}` : 'sin día confirmado'}: cuando llegue el vehículo, tocá «Pasar a recibido».</p>
        ) : (
          <ol className="rm-pasos">
            {PASOS_ORDEN.map((e, i) => <li key={e} data-hecho={i <= paso} aria-current={i === paso ? 'step' : undefined}>{e === 'reparacion' && o.estado === 'repuestos' ? 'Esperando repuestos' : ETIQUETA_ORDEN[e]}</li>)}
          </ol>
        )}
        {error && <p className="rm-error" role="alert">{error}</p>}
        <div className="rm-detalle">
          <div>
            {o.fotos.length > 0 && (
              <div className="rm-galeria">
                <img src={o.fotos[foto] ?? o.fotos[0]} alt={`Foto ${foto + 1} del vehículo`} />
                {o.fotos.length > 1 && (
                  <div className="rm-mini">
                    {o.fotos.map((f, i) => <button key={f} type="button" aria-label={`Ver foto ${i + 1}`} aria-current={i === foto} onClick={() => setFoto(i)}><img src={f} alt="" loading="lazy" /></button>)}
                  </div>
                )}
              </div>
            )}
            <div className="rm-bloque"><h3>Qué pidió el cliente</h3><p>{o.motivo}</p></div>
            {o.diagnostico && <div className="rm-bloque"><h3>Diagnóstico</h3><p>{o.diagnostico}</p></div>}
            <dl className="rm-datos">
              <dt>Área</dt>
              <dd>
                {edita && ordenActiva(o.estado) ? (
                  <select className="rm-ot-area" aria-label="Área que tiene el vehículo" value={o.area} disabled={ocupado} onChange={(e) => cambiarArea(e.target.value as AreaOrden)}>
                    {AREAS_ORDEN.map((a) => <option key={a} value={a}>{ETIQUETA_AREA[a]}</option>)}
                  </select>
                ) : ETIQUETA_AREA[o.area]}
              </dd>
              <dt>Cliente</dt><dd>{o.cliente_nombre}</dd>
              {o.cliente_telefono && <><dt>Teléfono</dt><dd>{o.cliente_telefono}</dd></>}
              {o.dominio && <><dt>Dominio</dt><dd>{o.dominio}</dd></>}
              {o.anio && <><dt>Año</dt><dd>{o.anio}</dd></>}
              {o.km != null && <><dt>Km al ingresar</dt><dd>{o.km.toLocaleString('es-AR')}</dd></>}
              {o.mecanico && <><dt>Responsable</dt><dd>{o.mecanico}</dd></>}
              <dt>Ingresó</dt><dd>{formatoFecha(o.creado_en.slice(0, 10))} ({diasEnTaller(o)} días)</dd>
              {o.fecha_prometida && <><dt>Prometido para</dt><dd>{formatoFecha(o.fecha_prometida)}{ordenAtrasada(o) && ' · atrasada'}</dd></>}
              {o.fecha_entrega && <><dt>Entregado</dt><dd>{formatoFecha(o.fecha_entrega)}</dd></>}
              {o.recepcion.combustible != null && <><dt>Combustible al recibir</dt><dd>{ETIQUETA_COMBUSTIBLE[o.recepcion.combustible]}</dd></>}
            </dl>
            {o.recepcion.danios && <div className="rm-bloque"><h3>Daños previos</h3><p>{o.recepcion.danios}</p></div>}
            {o.recepcion.objetos && <div className="rm-bloque"><h3>Objetos en el vehículo</h3><p>{o.recepcion.objetos}</p></div>}
            {o.notas && <div className="rm-bloque"><h3>Notas internas</h3><p>{o.notas}</p></div>}
          </div>
          <div>
            <h3 className="rm-ot-titulo">Presupuesto</h3>
            {o.items.length ? (
              <ul className="rm-ot-items">
                {o.items.map((i) => (
                  <li key={i.id} data-aprobado={String(i.aprobado)}>
                    <span>
                      <b>{i.descripcion}</b>
                      <small>{i.tipo === 'repuesto' ? 'Repuesto' : 'Mano de obra'}{i.cantidad !== 1 && ` · ${i.cantidad} × ${formatoMonto(i.precio, o.moneda)}`}</small>
                    </span>
                    <span className="rm-num">{formatoMonto(subtotalItem(i), o.moneda)}</span>
                    {i.aprobado === null ? (
                      edita && o.estado === 'presupuesto' ? (
                        <span className="rm-ot-decide">
                          <button type="button" className="rm-btn rm-btn--chico" disabled={ocupado} onClick={() => responder(i.id, true)}>Aprobó</button>
                          <button type="button" className="rm-btn rm-btn--chico rm-btn--peligro" disabled={ocupado} onClick={() => responder(i.id, false)}>No</button>
                        </span>
                      ) : <Chip tono="reservada">Pendiente</Chip>
                    ) : <Chip tono={i.aprobado ? 'aceptada' : 'rechazada'}>{i.aprobado ? 'Aprobado' : 'Rechazado'}</Chip>}
                  </li>
                ))}
              </ul>
            ) : <p className="rm-aviso">Todavía no hay ítems cargados. Tocá «Editar» para armar el presupuesto.</p>}
            <dl className="rm-datos">
              {c.manoObra > 0 && <><dt>Mano de obra</dt><dd>{formatoMonto(c.manoObra, o.moneda)}</dd></>}
              {c.repuestos > 0 && <><dt>Repuestos</dt><dd>{formatoMonto(c.repuestos, o.moneda)}</dd></>}
              <dt className="rm-total">Total</dt><dd className="rm-total">{formatoMonto(c.total, o.moneda)}</dd>
              {o.pagos.map((p) => [<dt key={p.id}>{formatoFecha(p.fecha)} · {MEDIOS[p.medio]}{p.nota && ` · ${p.nota}`}</dt>, <dd key={`${p.id}v`}>−{formatoMonto(p.monto, o.moneda)}</dd>])}
              {c.cobrado > 0 && <><dt className="rm-total">Saldo</dt><dd className="rm-total">{formatoMonto(c.saldo, o.moneda)}</dd></>}
            </dl>
            {edita && principal && traba && <p className="rm-aviso">Para pasar a {ETIQUETA_ORDEN[principal].toLowerCase()}: {traba}</p>}
            <div className="rm-botonera">
              {edita && principal && (
                <button type="button" className="rm-btn rm-btn--pri" disabled={ocupado || !!traba}
                  onClick={() => (!CONFIRMAR[principal] || window.confirm(CONFIRMAR[principal])) && correr(() => pasar(o.id, principal, sesion))}>
                  Pasar a {ETIQUETA_ORDEN[principal].toLowerCase()}
                </button>
              )}
              {edita && otros.map((e) => (
                <button key={e} type="button" className="rm-btn" disabled={ocupado || !!impedimentoOrden(o, e)} title={impedimentoOrden(o, e) ?? undefined}
                  onClick={() => correr(() => pasar(o.id, e, sesion))}>
                  {e === 'repuestos' ? 'Esperando repuestos' : e === 'diagnostico' ? 'Volver a diagnóstico' : e === 'reparacion' && o.estado !== 'diagnostico' ? 'Volver a reparación' : `Pasar a ${ETIQUETA_ORDEN[e].toLowerCase()}`}
                </button>
              ))}
              {edita && <button type="button" className="rm-btn" onClick={onEditar}>{ordenActiva(o.estado) ? 'Editar y cobrar' : 'Fotos y notas'}</button>}
            </div>
            {o.tipo === 'cliente' && (
              <div className="rm-ot-link">
                <span>Seguimiento del cliente</span>
                <div className="rm-botonera">
                  <WhatsApp href={linkWhatsApp(o.cliente_telefono, mensajeCliente(o))}>Avisar por WhatsApp</WhatsApp>
                  <button type="button" className="rm-btn" onClick={() => { void navigator.clipboard?.writeText(link).then(() => setCopiado(true)) }}>{copiado ? 'Link copiado' : 'Copiar link'}</button>
                  <a className="rm-btn" href={link} target="_blank" rel="noreferrer">Ver como el cliente ↗</a>
                </div>
              </div>
            )}
            {edita && ordenActiva(o.estado) && (
              <div className="rm-bloque rm-ot-novedad">
                <h3>Agregar novedad</h3>
                <textarea rows={2} maxLength={1000} aria-label="Novedad" placeholder={publica ? 'Ej.: Llegó el repuesto, mañana lo terminamos.' : 'Nota para el equipo'} value={novedad} onChange={(e) => setNovedad(e.target.value)} />
                <div className="rm-botonera">
                  <label className="rm-check"><input type="checkbox" checked={publica} onChange={(e) => setPublica(e.target.checked)} /> La ve el cliente</label>
                  <span className="rm-sep" />
                  <button type="button" className="rm-btn rm-btn--chico rm-btn--pri" disabled={ocupado || !novedad.trim()} onClick={enviarNovedad}>Guardar novedad</button>
                </div>
              </div>
            )}
            {o.historial.length > 0 && (
              <div className="rm-bloque">
                <h3>Historial</h3>
                <ul className="rm-historial">
                  {[...o.historial].reverse().map((h, i) => (
                    <li key={i} data-publico={h.publico}>
                      {new Date(h.fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })} · {h.quien}: {h.texto}
                      {!h.publico && <em> (interna)</em>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {edita && ordenActiva(o.estado) && (
              <div className="rm-botonera">
                <button type="button" className="rm-btn rm-btn--chico rm-btn--peligro" disabled={ocupado}
                  onClick={() => window.confirm(`¿Cancelar ${o.numero}?${c.cobrado ? ` Hay ${formatoMonto(c.cobrado, o.moneda)} cobrados para resolver con el cliente.` : ''}`) && correr(() => pasar(o.id, 'cancelado', sesion))}>
                  Cancelar orden
                </button>
                {(o.estado === 'turno' || o.estado === 'recibido') && puedeBorrar(sesion.rol) && (
                  <button type="button" className="rm-btn rm-btn--chico rm-btn--peligro" disabled={ocupado}
                    onClick={() => window.confirm(`¿Borrar ${o.numero}? No se puede deshacer.`) && correr(async () => { await borrar('ordenes', o.id, sesion); onCerrar() })}>
                    Borrar
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialogo>
  )
}

function Edicion({ inicial, vehiculos, mecanicos, areas, onCerrar, onCreada }: {
  inicial: Borrador; vehiculos: Vehiculo[]; mecanicos: string[]; areas: AreaOrden[]; onCerrar: () => void; onCreada: (id: string, area: AreaOrden) => void
}) {
  const sesion = useSesion()
  const [o, setO] = useState(inicial)
  const poner = (x: Partial<Borrador>) => setO((a) => ({ ...a, ...x }))
  const cerrada = !!inicial.id && !ordenActiva(inicial.estado)
  const c = cuentaOrden(o)
  const stock = useMemo(() => vehiculos.filter((v) => v.origen !== 'catalogo' && v.estado !== 'vendido' && v.estado !== 'baja'), [vehiculos])
  const item = (id: string, x: Partial<ItemOrden>) => poner({ items: o.items.map((i) => (i.id === id ? { ...i, ...x } : i)) })
  const agregarItem = (base: Partial<ItemOrden> = {}) =>
    poner({ items: [...o.items, { id: nuevoId(), tipo: 'mano_obra', descripcion: '', cantidad: 1, precio: 0, aprobado: null, ...base }] })
  const pago = (i: number, x: Partial<Pago>) => poner({ pagos: o.pagos.map((p, j) => (j === i ? { ...p, ...x } : p)) })
  const guardarTodo = async () => {
    if (o.items.some((i) => !i.descripcion.trim())) throw new Error('Hay un ítem del presupuesto sin descripción.')
    if (o.pagos.some((p) => !p.monto)) throw new Error('Hay un pago sin monto.')
    const r = await guardar('ordenes', o, sesion)
    if (!inicial.id) onCreada(r.id, r.area)
  }

  return (
    <Dialogo ancho titulo={inicial.id ? `Editar ${inicial.numero}` : o.tipo === 'stock' ? 'Reacondicionar unidad del stock' : 'Recibir vehículo'} onCerrar={onCerrar}>
      <Formulario
        onCerrar={onCerrar}
        onGuardar={guardarTodo}
        texto={inicial.id ? 'Guardar' : 'Abrir orden'}
        extra={!cerrada && c.total > 0 && <strong className="rm-num" style={{ alignSelf: 'center' }}>Total: {formatoMonto(c.total, o.moneda)}{c.cobrado > 0 && ` · Saldo: ${formatoMonto(c.saldo, o.moneda)}`}</strong>}
      >
        {!cerrada && (
          <>
            {!inicial.id && (
              <div className="rm-checks">
                <label className="rm-check"><input type="radio" name="tipo" checked={o.tipo === 'cliente'} onChange={() => poner({ ...ordenVacia(), area: o.area, tipo: 'cliente', estado: o.estado })} /> Vehículo de un cliente</label>
                <label className="rm-check"><input type="radio" name="tipo" checked={o.tipo === 'stock'} onChange={() => poner({ tipo: 'stock', cliente_nombre: 'Rubia Motors (stock)', motivo: o.motivo || 'Reacondicionamiento para la venta' })} /> Unidad del stock (reacondicionamiento)</label>
                {o.tipo === 'cliente' && <label className="rm-check"><input type="checkbox" checked={o.estado === 'turno'} onChange={(e) => poner({ estado: e.target.checked ? 'turno' : 'recibido' })} /> Es un turno: el vehículo todavía no llegó</label>}
              </div>
            )}
            <h3>Vehículo</h3>
            {o.tipo === 'stock' && !inicial.id && (
              <label className="rm-campo rm-campo--ancho">
                <span>Unidad del stock</span>
                <select value={o.vehiculo_id ?? ''} onChange={(e) => { const v = stock.find((x) => x.id === e.target.value); if (v) setO({ ...desdeStock(v), area: o.area, motivo: o.motivo || desdeStock(v).motivo }) }}>
                  <option value="">Elegí la unidad</option>
                  {stock.map((v) => <option key={v.id} value={v.id}>{nombreVehiculo(v)}{v.dominio ? ` · ${v.dominio}` : ''}</option>)}
                </select>
              </label>
            )}
            <Texto label="Marca" requerido valor={o.marca} onCambio={(x) => poner({ marca: x.toUpperCase() })} />
            <Texto label="Modelo" requerido valor={o.modelo} onCambio={(x) => poner({ modelo: x.toUpperCase() })} />
            <Numero label="Año" sinMiles valor={o.anio} onCambio={(anio) => poner({ anio })} />
            <Texto label="Dominio" valor={o.dominio} onCambio={(x) => poner({ dominio: x.toUpperCase().replace(/\s+/g, '') || null })} />
            <Numero label="Kilómetros" valor={o.km} onCambio={(km) => poner({ km })} />
            {o.tipo === 'cliente' && (
              <>
                <h3>Cliente</h3>
                <Texto label="Nombre y apellido" requerido valor={o.cliente_nombre} onCambio={(cliente_nombre) => poner({ cliente_nombre })} />
                <Texto label="Teléfono (WhatsApp)" tipo="tel" valor={o.cliente_telefono} onCambio={(x) => poner({ cliente_telefono: x || null })} />
                <Texto label="Email" tipo="email" valor={o.cliente_email} onCambio={(x) => poner({ cliente_email: x || null })} />
              </>
            )}
            <h3>Trabajo</h3>
            {!inicial.id && areas.length > 1 && <Opciones<AreaOrden> label="Área" valor={o.area} onCambio={(area) => poner({ area })} opciones={areas.map((id) => ({ id, label: ETIQUETA_AREA[id] }))} />}
            <Texto label="Qué pide el cliente" requerido filas={2} valor={o.motivo} onCambio={(motivo) => poner({ motivo })} />
            <Texto label="Diagnóstico (lo ve el cliente)" filas={2} valor={o.diagnostico} onCambio={(x) => poner({ diagnostico: x || null })} />
            <Texto label="Responsable" valor={o.mecanico} lista={mecanicos} onCambio={(x) => poner({ mecanico: x || null })} />
            {o.estado === 'turno' && <Texto label="Día del turno" tipo="date" valor={o.fecha_turno} onCambio={(x) => poner({ fecha_turno: x || null })} />}
            <Texto label="Prometido para" tipo="date" valor={o.fecha_prometida} ayuda="El cliente ve esta fecha" onCambio={(x) => poner({ fecha_prometida: x || null })} />
            {!inicial.id && !o.fecha_prometida && (
              <div className="rm-checks">
                {[1, 2, 3, 5].map((d) => <button key={d} type="button" className="rm-btn rm-btn--chico" onClick={() => poner({ fecha_prometida: sumarDias(hoy(), d) })}>En {d} {d === 1 ? 'día' : 'días'}</button>)}
              </div>
            )}

            {o.estado !== 'turno' && (
              <>
                <h3>Recepción</h3>
                <Opciones<string>
                  label="Combustible" valor={o.recepcion.combustible == null ? '' : String(o.recepcion.combustible)} vacio="Sin anotar"
                  opciones={ETIQUETA_COMBUSTIBLE.map((l, i) => ({ id: String(i), label: l }))}
                  onCambio={(x) => poner({ recepcion: { ...o.recepcion, combustible: x === '' ? null : Number(x) } })}
                />
                <Texto label="Daños previos (rayones, golpes)" filas={2} valor={o.recepcion.danios} onCambio={(danios) => poner({ recepcion: { ...o.recepcion, danios } })} />
                <Texto label="Objetos que quedan en el vehículo" valor={o.recepcion.objetos} ancho onCambio={(objetos) => poner({ recepcion: { ...o.recepcion, objetos } })} />
              </>
            )}

            <h3>Presupuesto</h3>
            <div className="rm-ancho">
              {o.items.map((i) => (
                <div key={i.id} className="rm-linea rm-linea--item">
                  <select aria-label="Tipo de ítem" value={i.tipo} onChange={(e) => item(i.id, { tipo: e.target.value as ItemOrden['tipo'] })}>
                    <option value="mano_obra">Mano de obra</option><option value="repuesto">Repuesto</option>
                  </select>
                  <input aria-label="Descripción" placeholder="Descripción" value={i.descripcion} onChange={(e) => item(i.id, { descripcion: e.target.value })} />
                  <input inputMode="numeric" aria-label="Cantidad" value={i.cantidad || ''} onChange={(e) => item(i.id, { cantidad: Number(e.target.value.replace(/\D/g, '').slice(0, 4)) || 0 })} />
                  <input inputMode="numeric" aria-label="Precio unitario" placeholder="Precio" value={i.precio ? i.precio.toLocaleString('es-AR') : ''} onChange={(e) => item(i.id, { precio: Number(e.target.value.replace(/\D/g, '').slice(0, 13)) })} />
                  {i.aprobado === null ? (
                    <button type="button" className="rm-btn rm-btn--chico" onClick={() => poner({ items: o.items.filter((x) => x.id !== i.id) })}>Quitar</button>
                  ) : <Chip tono={i.aprobado ? 'aceptada' : 'rechazada'}>{i.aprobado ? 'Aprobado' : 'Rechazado'}</Chip>}
                </div>
              ))}
              <div className="rm-ot-rapidos">
                <button type="button" className="rm-btn rm-btn--chico" onClick={() => agregarItem()}>Agregar ítem</button>
                {TRABAJOS_FRECUENTES[o.area].filter((t) => !o.items.some((i) => i.descripcion === t.descripcion)).slice(0, 6).map((t) => (
                  <button key={t.descripcion} type="button" className="rm-btn rm-btn--chico rm-ot-sugerido" onClick={() => agregarItem(t)}>+ {t.descripcion}</button>
                ))}
              </div>
            </div>
            <Opciones<Moneda> label="Moneda" valor={o.moneda} onCambio={(moneda) => poner({ moneda })} opciones={[{ id: 'ARS', label: 'Pesos' }, { id: 'USD', label: 'Dólares' }]} />

            {inicial.id && o.tipo === 'cliente' && (
              <>
                <h3>Cobros</h3>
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
                    onClick={() => poner({ pagos: [...o.pagos, { id: nuevoId(), fecha: hoy(), medio: 'efectivo', monto: Math.max(0, c.saldo), nota: o.pagos.length ? '' : 'Seña' }] })}>
                    {o.pagos.length ? 'Agregar cobro' : 'Cobrar'}
                  </button>
                </div>
              </>
            )}
          </>
        )}
        <h3>Fotos</h3>
        <SelectorFotos fotos={o.fotos} onCambio={(fotos) => poner({ fotos })} />
        <Texto label="Notas internas (no las ve el cliente)" filas={2} valor={o.notas} onCambio={(x) => poner({ notas: x || null })} />
      </Formulario>
    </Dialogo>
  )
}
