import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { borrar, guardar, useColeccion, useSesion } from '../almacen'
import { hoy, linkWhatsApp, nombreVehiculo, sumarDias } from '../logica'
import { puedeBorrar } from '../permisos'
import type { EventoAgenda, TipoEvento } from '../tipos'
import { aOpciones, Chip, Dialogo, Formulario, Opciones, Pagina, Paginador, Texto, usePaginas, Vacio, WhatsApp } from '../ui'

const TIPOS: Record<TipoEvento, string> = { prueba: 'Prueba de manejo', entrega: 'Entrega', registro: 'Turno en el Registro', visita: 'Visita o peritaje' }
const ESTADOS: Record<EventoAgenda['estado'], string> = { pendiente: 'Pendiente', hecho: 'Hecho', cancelado: 'Cancelado' }

function tituloDia(fecha: string): string {
  const [a, m, d] = fecha.split('-').map(Number)
  const texto = new Date(a, m - 1, d).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
  return fecha === hoy() ? `Hoy, ${texto}` : fecha === sumarDias(hoy(), 1) ? `Mañana, ${texto}` : texto[0].toUpperCase() + texto.slice(1)
}

export default function AgendaPage() {
  const { filas, cargando, error } = useColeccion('agenda')
  const { filas: vehiculos } = useColeccion('vehiculos')
  const sesion = useSesion()
  const [params, setParams] = useSearchParams()
  const [pasados, setPasados] = useState(false)
  const [editando, setEditando] = useState<Partial<EventoAgenda> | null>(null)
  const vacio = (): Partial<EventoAgenda> => ({ tipo: 'prueba', estado: 'pendiente', fecha: hoy(), hora: '10:00', cliente: '', responsable: sesion.quien })

  useEffect(() => {
    const id = params.get('vehiculo')
    const cliente = params.get('cliente')
    if ((!id && !cliente) || (id && !vehiculos.length)) return
    const v = vehiculos.find((x) => x.id === id)
    setEditando({ ...vacio(), vehiculo_id: v?.id ?? null, vehiculo_desc: v ? nombreVehiculo(v) : null, cliente: cliente ?? '', telefono: params.get('telefono') })
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, vehiculos, setParams])

  // Lo pendiente de días anteriores no se esconde: hay que cerrarlo o reprogramarlo.
  const lista = filas
    .filter((e) => (pasados ? e.fecha < hoy() : e.fecha >= hoy() || e.estado === 'pendiente'))
    .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`) * (pasados ? -1 : 1))
  // Se pagina por turnos y se agrupan por día los de la página.
  const paginas = usePaginas(lista, undefined, String(pasados))
  const dias = [...new Set(paginas.visibles.map((e) => e.fecha))]
  // Misma unidad, mismo día y hora: se avisa, porque el auto es uno solo.
  const choque = editando?.vehiculo_id && vehiculos.find((v) => v.id === editando.vehiculo_id)?.origen !== 'catalogo'
    ? filas.find((e) => e.id !== editando.id && e.estado === 'pendiente' && e.vehiculo_id === editando.vehiculo_id && e.fecha === editando.fecha && e.hora === editando.hora)
    : undefined
  const poner = (x: Partial<EventoAgenda>) => setEditando((a) => ({ ...a, ...x }))

  return (
    <Pagina
      titulo="Agenda"
      error={error}
      acciones={
        <>
          <button type="button" className="rm-btn" onClick={() => setPasados(!pasados)}>{pasados ? 'Ver próximos' : 'Ver anteriores'}</button>
          <button type="button" className="rm-btn rm-btn--pri" onClick={() => setEditando(vacio())}>Agendar</button>
        </>
      }
    >
      {cargando ? <Vacio>Cargando agenda…</Vacio> : !lista.length && <Vacio>{pasados ? 'No hay turnos anteriores.' : 'No hay nada agendado.'}</Vacio>}
      {dias.map((d) => (
        <section key={d}>
          <h2 className="rm-dia">{tituloDia(d)}</h2>
          <div className="rm-lista">
            {paginas.visibles.filter((e) => e.fecha === d).map((e) => (
              <button key={e.id} type="button" className="rm-fila" onClick={() => setEditando(e)}>
                <span><b>{e.hora} · {e.cliente}</b><small>{e.telefono}</small></span>
                <span>{e.vehiculo_desc ?? '—'}<small>{TIPOS[e.tipo]}</small></span><span><small>{e.responsable}</small></span>
                {e.estado === 'pendiente' && e.fecha < hoy() ? <Chip tono="vencido">Sin cerrar</Chip> : <Chip tono={e.estado}>{ESTADOS[e.estado]}</Chip>}
              </button>
            ))}
          </div>
        </section>
      ))}
      <Paginador paginas={paginas} nombre={['turno', 'turnos']} />
      {editando && (
        <Dialogo titulo={editando.id ? 'Editar turno' : 'Agendar'} onCerrar={() => setEditando(null)}>
          <Formulario
            onCerrar={() => setEditando(null)}
            onGuardar={() => guardar('agenda', editando, sesion)}
            extra={editando.id && (
              <>
                {puedeBorrar(sesion.rol) && <button type="button" className="rm-btn rm-btn--peligro" onClick={() => window.confirm('¿Borrar este turno? No se puede deshacer.') && void borrar('agenda', editando.id!, sesion).then(() => setEditando(null))}>Borrar</button>}
                <WhatsApp href={linkWhatsApp(editando.telefono, `Hola ${(editando.cliente ?? '').split(' ')[0]}, te recordamos tu turno en Rubia Motors: ${TIPOS[editando.tipo!].toLowerCase()}, ${tituloDia(editando.fecha!).toLowerCase()} a las ${editando.hora}.`)}>Recordar</WhatsApp>
              </>
            )}
          >
            <Opciones<TipoEvento> label="Qué es" valor={editando.tipo!} onCambio={(tipo) => poner({ tipo })} opciones={aOpciones(TIPOS)} />
            <Texto label="Fecha" tipo="date" requerido valor={editando.fecha ?? ''} onCambio={(fecha) => poner({ fecha })} />
            <Texto label="Hora" tipo="time" requerido valor={editando.hora ?? ''} onCambio={(hora) => poner({ hora })} />
            <Opciones label="Vehículo" ancho vacio="Sin vehículo" valor={editando.vehiculo_id ?? ''}
              onCambio={(id) => { const v = vehiculos.find((x) => x.id === id); poner({ vehiculo_id: v?.id ?? null, vehiculo_desc: v ? nombreVehiculo(v) : null }) }}
              opciones={vehiculos.filter((v) => (v.origen !== 'catalogo' && v.estado !== 'vendido' && v.estado !== 'baja') || v.id === editando.vehiculo_id).map((v) => ({ id: v.id, label: `${nombreVehiculo(v)}${v.dominio ? ` · ${v.dominio}` : ''}` }))} />
            {choque && <p className="rm-aviso rm-ancho">Esa unidad ya está agendada a las {choque.hora} con {choque.cliente}.</p>}
            <Texto label="Cliente" requerido valor={editando.cliente ?? ''} onCambio={(cliente) => poner({ cliente })} />
            <Texto label="Teléfono" tipo="tel" valor={editando.telefono ?? ''} onCambio={(x) => poner({ telefono: x || null })} />
            <Texto label="Responsable" valor={editando.responsable ?? ''} onCambio={(x) => poner({ responsable: x || null })} />
            <Opciones<EventoAgenda['estado']> label="Estado" valor={editando.estado!} onCambio={(estado) => poner({ estado })} opciones={aOpciones(ESTADOS)} />
            <Texto label="Notas" filas={2} valor={editando.notas ?? ''} onCambio={(x) => poner({ notas: x || null })} />
          </Formulario>
        </Dialogo>
      )}
    </Pagina>
  )
}
