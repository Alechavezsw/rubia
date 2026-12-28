import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { borrar, guardar, useColeccion, useSesion } from '../almacen'
import { checklistTramite, diasEntre, formatoFecha, hoy } from '../logica'
import { puedeBorrar, puedeEscribir } from '../permisos'
import type { EstadoTramite, TipoTramite, Tramite } from '../tipos'
import { aOpciones, Chip, Dialogo, Formulario, Kpis, Numero, Opciones, Pagina, Paginador, Texto, usePaginas, Vacio } from '../ui'

const TIPOS: Record<TipoTramite, string> = { transferencia: 'Transferencia', patentamiento: 'Patentamiento', prenda: 'Prenda', informe: 'Informes' }
const ESTADOS: Record<EstadoTramite, string> = { pendiente: 'Sin empezar', en_curso: 'En curso', observado: 'Observado', listo: 'Terminado' }

export default function GestoriaPage() {
  const { filas, cargando, error } = useColeccion('tramites')
  const sesion = useSesion()
  const [params, setParams] = useSearchParams()
  const [estado, setEstado] = useState<EstadoTramite | '' | 'vence'>('')
  const [nuevo, setNuevo] = useState(false)
  const porVencer = (t: Tramite) => t.estado !== 'listo' && !!t.vence && diasEntre(hoy(), t.vence) <= 7
  const lista = filas
    .filter((t) => (estado === 'vence' ? porVencer(t) : estado ? t.estado === estado : t.estado !== 'listo'))
    .sort((a, b) => (a.vence ?? '9999').localeCompare(b.vence ?? '9999'))
  const actual = filas.find((t) => t.id === params.get('id'))
  const paginas = usePaginas(lista, undefined, estado)
  return (
    <Pagina titulo="Gestoría" error={error} acciones={puedeEscribir('tramites', sesion) && <button type="button" className="rm-btn rm-btn--pri" onClick={() => setNuevo(true)}>Nuevo trámite</button>}>
      <Kpis
        datos={[
          ...aOpciones(ESTADOS).map(({ id, label }) => ({ label, valor: filas.filter((t) => t.estado === id).length, activo: estado === id, onClick: () => setEstado(estado === id ? '' : id) })),
          { label: 'Vencen en 7 días', valor: filas.filter(porVencer).length, nota: 'incluye vencidos', activo: estado === 'vence', onClick: () => setEstado(estado === 'vence' ? '' : 'vence') }
        ]}
      />
      {cargando ? <Vacio>Cargando trámites…</Vacio> : !lista.length ? <Vacio>No hay trámites acá. Se abren solos cuando una operación pasa a documentación.</Vacio> : (
        <div className="rm-lista">
          {paginas.visibles.map((t) => {
            const dias = t.vence ? diasEntre(hoy(), t.vence) : null
            return (
              <button key={t.id} type="button" className="rm-fila" onClick={() => setParams({ id: t.id })}>
                <span><b>{t.vehiculo_desc}</b><small>{TIPOS[t.tipo]} {t.dominio && `· ${t.dominio}`}</small></span>
                <span>{t.titular}<small>{t.items.filter((i) => i.hecho).length} de {t.items.length} pasos</small></span>
                <span>{t.turno_fecha && <small>Turno {formatoFecha(t.turno_fecha)}</small>}{t.vence && <small>Vence {formatoFecha(t.vence)}</small>}</span>
                {t.estado !== 'listo' && dias != null && dias < 0 ? <Chip tono="vencido">Vencido</Chip> : <Chip tono={t.estado}>{ESTADOS[t.estado]}</Chip>}
              </button>
            )
          })}
        </div>
      )}
      <Paginador paginas={paginas} nombre={['trámite', 'trámites']} />
      {(nuevo || actual) && (
        <Edicion key={actual?.id ?? 'nuevo'} inicial={actual ?? { tipo: 'transferencia', estado: 'pendiente', vehiculo_desc: '', items: checklistTramite('transferencia') }} onCerrar={() => { setNuevo(false); setParams({}) }} />
      )}
    </Pagina>
  )
}

function Edicion({ inicial, onCerrar }: { inicial: Partial<Tramite>; onCerrar: () => void }) {
  const sesion = useSesion()
  const navigate = useNavigate()
  const [t, setT] = useState(inicial)
  const poner = (x: Partial<Tramite>) => setT((a) => ({ ...a, ...x }))
  const faltan = t.items!.filter((i) => !i.hecho).length
  return (
    <Dialogo titulo={inicial.id ? `${TIPOS[inicial.tipo!]} · ${inicial.vehiculo_desc}` : 'Nuevo trámite'} onCerrar={onCerrar}>
      <Formulario
        onCerrar={onCerrar}
        onGuardar={async () => {
          if (t.estado === 'listo' && faltan && !window.confirm(`Quedan ${faltan} pasos sin tildar. ¿Darlo por terminado igual?`)) throw new Error('Tildá los pasos que faltan o cambiá el estado.')
          return guardar('tramites', t, sesion)
        }}
        extra={inicial.id && puedeBorrar(sesion.rol) && <button type="button" className="rm-btn rm-btn--peligro" onClick={() => window.confirm('¿Borrar este trámite? No se puede deshacer.') && void borrar('tramites', inicial.id!, sesion).then(onCerrar)}>Borrar</button>}
      >
        {!inicial.id && <Opciones<TipoTramite> label="Trámite" valor={t.tipo!} onCambio={(tipo) => poner({ tipo, items: checklistTramite(tipo) })} opciones={aOpciones(TIPOS)} />}
        <Opciones<EstadoTramite> label="Estado" valor={t.estado!} onCambio={(estado) => poner({ estado })} opciones={aOpciones(ESTADOS)} />
        <Texto label="Vehículo" requerido valor={t.vehiculo_desc ?? ''} onCambio={(vehiculo_desc) => poner({ vehiculo_desc })} />
        <Texto label="Dominio" valor={t.dominio ?? ''} onCambio={(x) => poner({ dominio: x.toUpperCase() || null })} />
        <Texto label="Titular" valor={t.titular ?? ''} onCambio={(x) => poner({ titular: x || null })} />
        <Texto label="Turno en el Registro" tipo="date" valor={t.turno_fecha ?? ''} onCambio={(x) => poner({ turno_fecha: x || null })} />
        <Texto label="Vence" tipo="date" valor={t.vence ?? ''} onCambio={(x) => poner({ vence: x || null })} />
        <Numero label="Costo en pesos" valor={t.costo ?? null} onCambio={(costo) => poner({ costo })} />
        <h3>Pasos</h3>
        <ul className="rm-items">
          {t.items!.map((i) => (
            <li key={i.id}>
              <label className="rm-check">
                <input type="checkbox" checked={i.hecho}
                  onChange={(e) => poner({ items: t.items!.map((x) => (x.id === i.id ? { ...x, hecho: e.target.checked } : x)), estado: t.estado === 'pendiente' && e.target.checked ? 'en_curso' : t.estado })} />
                {i.label}
              </label>
            </li>
          ))}
        </ul>
        <Texto label="Notas" filas={2} valor={t.notas ?? ''} onCambio={(x) => poner({ notas: x || null })} />
        {t.operacion_id && <div className="rm-ancho"><button type="button" className="rm-btn rm-btn--chico" onClick={() => navigate(`/operaciones?id=${encodeURIComponent(t.operacion_id!)}`)}>Ver la operación</button></div>}
      </Formulario>
    </Dialogo>
  )
}
