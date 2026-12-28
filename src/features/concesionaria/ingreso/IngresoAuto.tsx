import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CircleCheck, Hand, Layers, Power, Wrench } from 'lucide-react'
import { rutaPermitida } from '../../../utils/accesoAreas'
import { areasOrdenDe, ETIQUETA_AREA, type AreaOrden } from '../areas'
import { guardar, useColeccion, useSesion } from '../almacen'
import { ETIQUETA_ORIGEN, nombreVehiculo, TIPOS_VEHICULO, vehiculoVacio } from '../logica'
import { puedeEscribir, puedeVerCostos, puedeVerOrden } from '../permisos'
import SelectorFotos from '../SelectorFotos'
import { ordenVacia } from '../taller'
import type { Condicion, Moneda, OrdenTaller, Origen, Vehiculo } from '../tipos'
import { aOpciones, Dialogo, Numero, Opciones, Texto, useAccion } from '../ui'
import { crearAuto3D, type Auto3D } from './auto3d'
import { DatosTrabajo, DuenoVehiculo, UnidadStock, type Dueno } from './DatosRecepcion'
import { alternarFalla, marcadas, marcar, notaRevision, ordenDeRevision, ordenesDeRecepcion, PARTE, PARTES, porArea, siluetaDeTipo, type Capa, type Marcas, type Parte, type ParteId, type Recibido, type Silueta } from './revision'
import './ingreso.css'

/** Alta de un auto: primero se revisa tocando el modelo 3D, después se cargan los datos. Lo marcado sale como órdenes del taller.
 * Con `recibir` (el área desde la que se abre) es la recepción del taller, para autos de clientes o del stock. */

const SILUETAS: Array<{ id: Silueta; label: string; tipo: string }> = [
  { id: 'auto', label: 'Auto', tipo: 'SEDAN (4P)' }, { id: 'suv', label: 'SUV', tipo: 'SUV' }, { id: 'pickup', label: 'Pickup', tipo: 'PICK UP' }
]
const COLORES = [
  { nombre: 'Gris plata', hex: '#8d97aa' }, { nombre: 'Blanco', hex: '#eceef2' }, { nombre: 'Negro', hex: '#15171d' }, { nombre: 'Gris oscuro', hex: '#545a66' },
  { nombre: 'Azul', hex: '#1f3f9c' }, { nombre: 'Rojo', hex: '#a3131c' }, { nombre: 'Verde', hex: '#1f4a3a' }, { nombre: 'Beige', hex: '#b8a78a' }
]
const ESTADOS = [{ id: null, label: 'Bien' }, { id: 'revisar', label: 'Revisar' }, { id: 'reparar', label: 'Reparar' }] as const
const CAPAS: Array<{ id: Capa; label: string }> = [{ id: 'fuera', label: 'Por fuera' }, { id: 'dentro', label: 'Interior' }, { id: 'mecanica', label: 'Mecánica' }, { id: 'motor', label: 'Motor' }, { id: 'electricidad', label: 'Electricidad' }]
/** Lo que se puede hacer funcionar en cada vista. */
const MARCHA: Partial<Record<Capa, { si: string; no: string; ayuda: string; separa?: boolean }>> = {
  mecanica: { si: 'Hacer andar', no: 'Frenar', separa: true, ayuda: 'Tocá una parte de la mecánica. También podés mirar el auto desde abajo, separar las piezas o hacerlo andar.' },
  motor: { si: 'Encender', no: 'Apagar', separa: true, ayuda: 'Tocá una pieza del motor o de esta lista. Desarmalo para ver todas, o encendelo para verlo andar.' },
  electricidad: { si: 'Dar contacto', no: 'Cortar', ayuda: 'Tocá un componente o un cable. Con el contacto dado se ve por dónde pasa la corriente.' }
}

type Hecho = { nombre: string; vehiculo: Vehiculo | null; ordenes: Array<Pick<OrdenTaller, 'id' | 'area'>> }
type Props = { onCerrar: () => void; recibir?: AreaOrden }

export default function IngresoAuto({ onCerrar, recibir }: Props) {
  const [vuelta, setVuelta] = useState(0)
  return <Ingreso key={vuelta} recibir={recibir} onCerrar={onCerrar} onOtro={() => setVuelta(vuelta + 1)} />
}

function Ingreso({ onCerrar, onOtro, recibir }: Props & { onOtro: () => void }) {
  const sesion = useSesion()
  const { filas } = useColeccion('vehiculos')
  const { filas: ordenes } = useColeccion('ordenes')
  const { correr, ocupado, error } = useAccion()
  const [paso, setPaso] = useState<'revision' | 'datos'>('revision')
  const [v, setV] = useState(vehiculoVacio)
  const [marcas, setMarcas] = useState<Marcas>({})
  const [elegida, setElegida] = useState<ParteId | null>(null)
  const [capa, setCapa] = useState<Capa>('fuera')
  const [silueta, setSilueta] = useState<Silueta>('auto')
  const [desarmado, setDesarmado] = useState(false)
  const [encendido, setEncendido] = useState(false)
  const [sin3D, setSin3D] = useState(false)
  const [alTaller, setAlTaller] = useState(true)
  const [dueno, setDueno] = useState<Dueno>(recibir ? 'cliente' : 'nuevo')
  const [r, setR] = useState<Recibido>(() => ({ ...ordenVacia(), area: recibir ?? ordenVacia().area }))
  const [hecho, setHecho] = useState<Hecho | null>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const auto = useRef<Auto3D | null>(null)
  const barra = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  // Si falla a mitad de camino, reintentar no repite lo que ya se guardó.
  const creado = useRef<Vehiculo | null>(null)
  const abiertas = useRef<Hecho['ordenes']>([])

  const poner = (x: Partial<typeof v>) => setV((a) => ({ ...a, ...x }))
  const marcasConocidas = useMemo(() => [...new Set(filas.map((f) => f.marca))].sort(), [filas])
  const lista = marcadas(marcas)
  const grupos = porArea(marcas)
  const abre = (area: AreaOrden) => puedeEscribir('ordenes', sesion) && puedeVerOrden({ area }, sesion)
  const propios = grupos.filter((g) => abre(g.area))
  const alStock = dueno === 'nuevo'
  const stock = useMemo(() => filas.filter((f) => f.origen !== 'catalogo' && f.estado !== 'vendido' && f.estado !== 'baja'), [filas])
  const responsables = useMemo(() => [...new Set(ordenes.map((o) => o.mecanico).filter((x): x is string => !!x))].sort(), [ordenes])
  /** Con algo marcado, las áreas salen de la revisión. */
  const areasLibres: AreaOrden[] = recibir === 'equipamiento' ? [recibir] : propios.length ? [] : areasOrdenDe(sesion).filter((a) => a !== 'equipamiento')
  const ajenos = grupos.filter((g) => !propios.includes(g))

  /** Tocar elige la parte y la marca para revisar. Volver a tocarla la pasa a reparar y después a bien. */
  const tocar = (id: ParteId, desdeLista: boolean) => {
    const estado = marcas[id]?.estado
    if (!estado) setMarcas((m) => marcar(m, id, 'revisar'))
    else if (id === elegida) setMarcas((m) => marcar(m, id, estado === 'revisar' ? 'reparar' : null))
    setElegida(id)
    if (PARTE[id].capa !== capa) setCapa(PARTE[id].capa)
    auto.current?.elegir(id, desdeLista)
    panel.current?.scrollTo({ top: 0, behavior: 'smooth' })
    navigator.vibrate?.(12)
  }
  const tocarRef = useRef(tocar)
  useEffect(() => { tocarRef.current = tocar })

  useEffect(() => {
    if (!lienzo.current) return
    try {
      const a = crearAuto3D(lienzo.current, (id) => tocarRef.current(id, false), () => setSin3D(true))
      auto.current = a
      return () => {
        auto.current = null
        a.destruir()
      }
    } catch {
      setSin3D(true)
    }
  }, [])
  const primera = useRef(true)
  useEffect(() => {
    if (primera.current) primera.current = false
    else auto.current?.silueta(silueta)
  }, [silueta])
  useEffect(() => {
    auto.current?.capa(capa)
    const b = barra.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (b && barra.current) barra.current.scrollLeft = b.offsetLeft - (barra.current.clientWidth - b.offsetWidth) / 2
  }, [capa])
  useEffect(() => auto.current?.marcas(marcas), [marcas])
  useEffect(() => auto.current?.desarmar(desarmado), [desarmado])
  useEffect(() => auto.current?.encender(encendido), [encendido])
  useEffect(() => auto.current?.patente(v.dominio ?? ''), [v.dominio])
  useEffect(() => {
    const c = COLORES.find((x) => x.nombre.toLowerCase() === (v.color ?? '').trim().toLowerCase())
    if (c) auto.current?.color(c.hex)
  }, [v.color])

  const cambiarCapa = (c: Capa) => {
    setCapa(c)
    setDesarmado(false)
    setEncendido(false)
    setElegida(null)
    auto.current?.elegir(null, false)
    panel.current?.scrollTo({ top: 0 })
  }
  const ir = (p: typeof paso) => {
    setPaso(p)
    setElegida(null)
    // En los datos se ve el auto por fuera: el color y la patente cambian mientras se escriben.
    setCapa('fuera')
    setDesarmado(false)
    setEncendido(false)
    auto.current?.elegir(null, true)
    panel.current?.scrollTo({ top: 0 })
  }
  const cerrar = () => {
    if (ocupado) return
    const empezado = !hecho && (lista.length > 0 || v.marca || v.modelo || v.dominio || r.cliente_nombre || r.motivo)
    if (empezado && !window.confirm(creado.current || abiertas.current.length ? 'Ya se guardó una parte, pero faltan órdenes del taller. ¿Salir igual?' : alStock ? '¿Salir sin guardar el auto?' : '¿Salir sin abrir la orden?')) return
    onCerrar()
  }

  /** Cambiar de dueño no arrastra los datos de otro auto. */
  const cambiarDueno = (d: Dueno) => {
    setDueno(d)
    if (r.vehiculo_id) setV((a) => ({ ...vehiculoVacio(), notas: a.notas }))
    setR((a) => ({ ...a, vehiculo_id: null, tipo: d === 'stock' ? 'stock' : 'cliente', estado: 'recibido', fecha_turno: null }))
  }
  const elegirUnidad = (x: Vehiculo) => {
    poner({ marca: x.marca, modelo: x.modelo, anio: x.anio, dominio: x.dominio, km: x.km, tipo: x.tipo, color: x.color, moneda: x.moneda })
    setSilueta(siluetaDeTipo(x.tipo))
    setR((a) => ({ ...a, vehiculo_id: x.id }))
  }

  const recibirVehiculo = () =>
    correr(async () => {
      const base: Recibido = {
        ...r, marca: v.marca, modelo: v.modelo, anio: v.anio, dominio: v.dominio, km: v.km, moneda: v.moneda, fotos: v.fotos, notas: v.notas,
        cliente_nombre: dueno === 'stock' ? 'Rubia Motors (stock)' : r.cliente_nombre
      }
      for (const o of ordenesDeRecepcion(base, grupos, marcas, abre)) {
        if (abiertas.current.some((a) => a.area === o.area)) continue
        const { id, area } = await guardar('ordenes', o, sesion)
        abiertas.current.push({ id, area })
      }
      setHecho({ nombre: `${v.marca} ${v.modelo}`, vehiculo: null, ordenes: [...abiertas.current] })
    })

  const guardarTodo = () =>
    correr(async () => {
      const nota = notaRevision(marcas)
      const datos = {
        ...v, notas: [v.notas, nota].filter(Boolean).join('\n\n') || null,
        estado: lista.length ? ('preparacion' as const) : v.estado
      }
      const vehiculo = await guardar('vehiculos', creado.current ? { ...datos, id: creado.current.id, version: creado.current.version } : datos, sesion)
      creado.current = vehiculo
      if (alTaller)
        for (const g of propios) {
          if (abiertas.current.some((a) => a.area === g.area)) continue
          try {
            const { id, area } = await guardar('ordenes', ordenDeRevision(vehiculo, g, marcas), sesion)
            abiertas.current.push({ id, area })
          } catch (e) {
            throw new Error(`El auto quedó guardado, pero no la orden de ${ETIQUETA_AREA[g.area]}: ${(e as Error).message} Tocá Guardar para reintentar.`)
          }
        }
      setHecho({ nombre: nombreVehiculo(vehiculo), vehiculo, ordenes: [...abiertas.current] })
    })

  const parte = elegida && (PARTE[elegida] as Parte)
  const marcha = MARCHA[capa]
  const marca = elegida && marcas[elegida]
  const nombres = [...new Set(PARTES.filter((p) => p.capa === capa).map((p) => p.grupo))]

  return (
    <Dialogo titulo={recibir ? (hecho ? 'Vehículo recibido' : 'Recibir vehículo') : hecho ? 'Auto agregado' : 'Agregar auto'} clase="ing" onCerrar={cerrar}>
      <div className="ing-cuerpo" data-paso={paso} data-hecho={hecho ? true : undefined}>
        <section className="ing-escena" data-sin3d={sin3D || undefined} aria-label="Modelo del auto">
          <canvas ref={lienzo} role="img" aria-label="Auto en 3D. Las mismas partes se pueden marcar desde la lista." />
          {sin3D && <p className="ing-aviso">Este navegador no puede mostrar el auto en 3D. Marcá las partes desde la lista.</p>}
          {!hecho && !sin3D && paso === 'revision' && (
            <>
              <div className="ing-capas" ref={barra} role="group" aria-label="Qué parte del auto ver">
                {CAPAS.map((c) => <button key={c.id} type="button" aria-pressed={capa === c.id} onClick={() => cambiarCapa(c.id)}>{c.label}</button>)}
              </div>
              <div className="ing-abajo" data-marcha={marcha ? '' : undefined}>
              {marcha && (
                <div className="ing-marcha" role="group" aria-label="Ver en funcionamiento">
                  {marcha.separa && <button type="button" aria-pressed={desarmado} onClick={() => { setDesarmado(!desarmado); setEncendido(false) }}><Layers size={17} aria-hidden="true" />{desarmado ? 'Armar' : 'Desarmar'}</button>}
                  <button type="button" aria-pressed={encendido} onClick={() => { setEncendido(!encendido); setDesarmado(false) }}><Power size={17} aria-hidden="true" />{encendido ? marcha.no : marcha.si}</button>
                </div>
              )}
              {capa !== 'motor' && <div className="ing-siluetas" role="group" aria-label="Carrocería">
                {SILUETAS.map((s) => (
                  <button key={s.id} type="button" aria-pressed={silueta === s.id} onClick={() => { setSilueta(s.id); poner({ tipo: s.tipo }) }}>{s.label}</button>
                ))}
              </div>}
              </div>
              {!lista.length && <p className="ing-pista"><Hand size={16} aria-hidden="true" /> Tocá una parte para marcarla. Arrastrá para girar.</p>}
            </>
          )}
        </section>

        <div className="ing-panel" ref={panel}>
          {hecho ? (
            <div className="ing-fin">
              <CircleCheck size={44} aria-hidden="true" />
              <h3>{hecho.nombre} ya está en {hecho.vehiculo ? 'el stock' : hecho.ordenes.every((o) => o.area === 'equipamiento') ? 'Equipamiento' : r.estado === 'turno' ? 'los turnos' : 'el taller'}</h3>
              {hecho.ordenes.length > 0 ? (
                <>
                  <p>Se {hecho.ordenes.length === 1 ? 'abrió una orden' : `abrieron ${hecho.ordenes.length} órdenes`}{lista.length > 0 && ' con lo que marcaste'}:</p>
                  <ul>
                    {hecho.ordenes.map(({ id, area: a }) => {
                      const ruta = a === 'equipamiento' ? `/equipamiento?id=${id}` : `/taller?area=${a}&id=${id}`
                      return <li key={a}>{rutaPermitida(sesion, ruta.split('?')[0]) ? <Link to={ruta} onClick={onCerrar}><Wrench size={18} aria-hidden="true" />{ETIQUETA_AREA[a]}<ArrowRight size={18} aria-hidden="true" /></Link> : ETIQUETA_AREA[a]}</li>
                    })}
                  </ul>
                </>
              ) : <p>{lista.length ? 'Lo que marcaste quedó en las notas internas del auto.' : 'No tiene nada para revisar.'}</p>}
            </div>
          ) : paso === 'revision' ? (
            <>
              <div className="ing-parte" aria-live="polite">
                {parte ? (
                  <>
                    <h3>{parte.nombre} <small>{ETIQUETA_AREA[parte.area]}</small></h3>
                    <div className="ing-estados" role="group" aria-label={`Estado de ${parte.nombre}`}>
                      {ESTADOS.map((e) => (
                        <button key={e.label} type="button" data-estado={e.id ?? 'bien'} aria-pressed={(marca?.estado ?? null) === e.id} onClick={() => setMarcas((m) => marcar(m, parte.id, e.id))}>{e.label}</button>
                      ))}
                    </div>
                    <div className="ing-fallas" role="group" aria-label="Qué tiene">
                      {parte.fallas.map((f) => (
                        <button key={f} type="button" aria-pressed={!!marca?.fallas.includes(f)} onClick={() => setMarcas((m) => alternarFalla(m, parte.id, f))}>
                          {marca?.fallas.includes(f) && <Check size={15} aria-hidden="true" />}{f}
                        </button>
                      ))}
                    </div>
                    {parte.id === 'motor' && <button type="button" className="rm-btn ing-abrir" onClick={() => cambiarCapa('motor')}><Layers size={18} aria-hidden="true" /> Abrir el motor pieza por pieza</button>}
                  </>
                ) : (
                  <>
                    <h3>¿Qué hay que revisar?</h3>
                    <p>{marcha ? marcha.ayuda : 'Tocá la parte en el auto o en esta lista. Si está todo bien, seguí a los datos.'}</p>
                  </>
                )}
              </div>
              {nombres.map((n) => (
                <fieldset key={n} className="ing-grupo">
                  <legend>{n}</legend>
                  {(PARTES as readonly Parte[]).filter((p) => p.capa === capa && p.grupo === n).map((p) => {
                    const m = marcas[p.id]
                    return (
                      <button key={p.id} type="button" className="ing-fila" data-estado={m?.estado} aria-current={p.id === elegida || undefined} onClick={() => tocar(p.id, true)}>
                        <i aria-hidden="true">{m && <Check size={14} strokeWidth={3.5} />}</i>
                        <span>{p.nombre}{m && m.fallas.length > 0 && <small>{m.fallas.join(', ')}</small>}</span>
                        <b>{m ? (m.estado === 'reparar' ? 'Reparar' : 'Revisar') : ''}</b>
                      </button>
                    )
                  })}
                </fieldset>
              ))}
            </>
          ) : (
            <form id="ing-datos" className="ing-datos" onSubmit={(e) => { e.preventDefault(); void (alStock ? guardarTodo() : recibirVehiculo()) }}>
              {recibir && <DuenoVehiculo valor={dueno} conNuevo={puedeEscribir('vehiculos', sesion)} onCambio={cambiarDueno} />}
              {dueno === 'stock' && <UnidadStock vehiculos={stock} valor={r.vehiculo_id} onCambio={elegirUnidad} />}
              <Texto label="Marca" requerido valor={v.marca} lista={marcasConocidas} onCambio={(x) => poner({ marca: x.toUpperCase() })} />
              <Texto label="Modelo y versión" requerido valor={v.modelo} onCambio={(x) => poner({ modelo: x.toUpperCase() })} />
              <Numero label="Año" sinMiles valor={v.anio} onCambio={(anio) => poner({ anio })} />
              <Numero label="Kilómetros" valor={v.km} onCambio={(km) => poner({ km })} />
              <Texto label="Dominio" valor={v.dominio} onCambio={(x) => poner({ dominio: x.toUpperCase().replace(/\s/g, '') || null })} />
              {/* La orden no guarda tipo ni color: solo se piden si va al stock. */}
              {alStock && <>
              <Texto label="Tipo" valor={v.tipo} lista={TIPOS_VEHICULO} onCambio={(x) => { const tipo = x.toUpperCase() || null; poner({ tipo }); setSilueta(siluetaDeTipo(tipo)) }} />
              <div className="rm-ancho">
                <Texto label="Color" valor={v.color} onCambio={(color) => poner({ color: color || null })} />
                <div className="ing-colores" data-tema-fijo role="group" aria-label="Colores frecuentes">
                  {COLORES.map((c) => <button key={c.nombre} type="button" title={c.nombre} aria-label={c.nombre} aria-pressed={v.color === c.nombre} style={{ '--muestra': c.hex } as CSSProperties} onClick={() => poner({ color: c.nombre })} />)}
                </div>
              </div>
              </>}
              {!alStock && <DatosTrabajo r={r} cliente={dueno === 'cliente'} areas={areasLibres} responsables={responsables} onCambio={(x) => setR((a) => ({ ...a, ...x }))} />}
              {alStock && <>
              <Opciones<Condicion> label="Condición" valor={v.condicion} onCambio={(condicion) => poner({ condicion })} opciones={[{ id: 'usado', label: 'Usado' }, { id: '0km', label: '0 km' }]} />
              <Opciones<Origen> label="Origen" valor={v.origen} onCambio={(origen) => poner({ origen })} opciones={aOpciones(ETIQUETA_ORIGEN)} />
              <Opciones<Moneda> label="Moneda" valor={v.moneda} onCambio={(moneda) => poner({ moneda })} opciones={[{ id: 'ARS', label: 'Pesos' }, { id: 'USD', label: 'Dólares' }]} />
              <Numero label="Precio de venta" valor={v.precio} onCambio={(precio) => poner({ precio })} />
              {puedeVerCostos(sesion.rol) && v.origen === 'propio' && <Numero label="Costo de compra" valor={v.costo_compra} onCambio={(costo_compra) => poner({ costo_compra })} />}
              {!lista.length && (
                <Opciones<'preparacion' | 'disponible'> label="Estado" valor={v.estado as 'preparacion'} onCambio={(estado) => poner({ estado })} opciones={[{ id: 'preparacion', label: 'En preparación' }, { id: 'disponible', label: 'Disponible' }]} />
              )}
              </>}
              <SelectorFotos fotos={v.fotos} onCambio={(fotos) => poner({ fotos })} />
              {lista.length > 0 && (
                <div className="ing-resumen rm-ancho">
                  {alStock && propios.length > 0 && (
                    <label className="rm-check"><input type="checkbox" checked={alTaller} onChange={(e) => setAlTaller(e.target.checked)} /> Abrir las órdenes de trabajo al guardar</label>
                  )}
                  <ul>{grupos.map((g) => <li key={g.area}><b>{ETIQUETA_AREA[g.area]}</b> {g.partes.map((p) => p.nombre).join(', ')}</li>)}</ul>
                  {ajenos.length > 0 && <p>Tu usuario no abre órdenes de {ajenos.map((g) => ETIQUETA_AREA[g.area]).join(', ')}: eso queda en las notas internas{alStock ? ' del auto' : ''}.</p>}
                </div>
              )}
              {!alStock && <Texto label="Notas internas (no las ve el cliente)" filas={2} valor={v.notas} onCambio={(x) => poner({ notas: x || null })} />}
              <p className="ing-nota rm-ancho">{alStock ? 'El resto de la ficha (motor, chasis, gastos, publicación) se completa después desde Vehículos.' : 'El diagnóstico, los precios y los cobros se cargan después, dentro de la orden.'}</p>
            </form>
          )}
        </div>
      </div>

      {error && <p className="rm-error ing-error" role="alert">{error}</p>}
      <footer className="ing-pie">
        {hecho ? (
          <>
            <button type="button" className="rm-btn" onClick={onOtro}>{recibir ? 'Recibir otro' : 'Agregar otro'}</button>
            {hecho.vehiculo ? <Link className="rm-btn rm-btn--pri" to={`/vehiculos?id=${encodeURIComponent(hecho.vehiculo.id)}`} onClick={onCerrar}>Ver la ficha</Link>
              : <button type="button" className="rm-btn rm-btn--pri" onClick={onCerrar}>Listo</button>}
          </>
        ) : paso === 'revision' ? (
          <>
            <span className="ing-cuenta" aria-live="polite"><b>{lista.length}</b> {lista.length === 1 ? 'parte marcada' : 'partes marcadas'}</span>
            <button type="button" className="rm-btn rm-btn--pri" onClick={() => ir('datos')}>{lista.length ? 'Seguir a los datos' : 'Está todo bien, seguir'} <ArrowRight size={18} aria-hidden="true" /></button>
          </>
        ) : (
          <>
            <button type="button" className="rm-btn" disabled={ocupado} onClick={() => ir('revision')}><ArrowLeft size={18} aria-hidden="true" /> Revisión</button>
            <button type="submit" form="ing-datos" className="rm-btn rm-btn--pri" disabled={ocupado}>{ocupado ? 'Guardando…' : alStock ? 'Guardar auto' : propios.length > 1 ? 'Abrir órdenes' : 'Abrir orden'}</button>
          </>
        )}
      </footer>
    </Dialogo>
  )
}
