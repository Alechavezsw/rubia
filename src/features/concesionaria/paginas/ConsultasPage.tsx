import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { borrar, guardar, useColeccion, useSesion } from '../almacen'
import { formatoFecha, hoy, linkWhatsApp } from '../logica'
import { puedeBorrar } from '../permisos'
import type { CanalConsulta, Consulta, EstadoConsulta } from '../tipos'
import { aOpciones, Chip, Dialogo, Formulario, Kpis, Opciones, Pagina, Paginador, Texto, usePaginas, Vacio, WhatsApp } from '../ui'

const ESTADOS: Record<EstadoConsulta, string> = { nueva: 'Sin responder', contactada: 'Contactada', interesado: 'Interesado', cerrada: 'Compró', perdida: 'No compró' }
const CANALES: Record<CanalConsulta, string> = { web: 'Web', whatsapp: 'WhatsApp', salon: 'Salón', instagram: 'Instagram', telefono: 'Teléfono' }
const abierta = (c: Consulta) => c.estado !== 'cerrada' && c.estado !== 'perdida'

export default function ConsultasPage() {
  const { filas, cargando, error } = useColeccion('consultas')
  const sesion = useSesion()
  const [params, setParams] = useSearchParams()
  const [estado, setEstado] = useState<EstadoConsulta | '' | 'hoy'>('')
  const [nueva, setNueva] = useState(false)
  const paraHoy = (c: Consulta) => abierta(c) && !!c.proximo_contacto && c.proximo_contacto <= hoy()
  const lista = filas.filter((c) => (estado === 'hoy' ? paraHoy(c) : estado ? c.estado === estado : abierta(c)))
  const actual = filas.find((c) => c.id === params.get('id'))
  const paginas = usePaginas(lista, undefined, estado)
  const filtro = (e: typeof estado, label: string, valor: number) => ({ label, valor, activo: estado === e, onClick: () => setEstado(estado === e ? '' : e) })

  return (
    <Pagina titulo="Consultas" error={error} acciones={<button type="button" className="rm-btn rm-btn--pri" onClick={() => setNueva(true)}>Cargar consulta</button>}>
      <Kpis
        datos={[
          filtro('nueva', 'Sin responder', filas.filter((c) => c.estado === 'nueva').length),
          filtro('hoy', 'Para llamar hoy', filas.filter(paraHoy).length),
          filtro('interesado', 'Interesados', filas.filter((c) => c.estado === 'interesado').length),
          filtro('cerrada', 'Compraron', filas.filter((c) => c.estado === 'cerrada').length),
          filtro('perdida', 'No compraron', filas.filter((c) => c.estado === 'perdida').length)
        ]}
      />
      {cargando ? <Vacio>Cargando consultas…</Vacio> : !lista.length ? <Vacio>No hay consultas acá. Las que entran por la web aparecen solas.</Vacio> : (
        <div className="rm-lista">
          {paginas.visibles.map((c) => (
            <button key={c.id} type="button" className="rm-fila" onClick={() => setParams({ id: c.id })}>
              <span><b>{c.nombre}</b><small>{c.telefono}</small></span>
              <span>{c.vehiculo_desc ?? 'Consulta general'}{c.mensaje && <small>{c.mensaje.slice(0, 90)}</small>}</span>
              <span><small>{CANALES[c.canal]} · {formatoFecha(c.creado_en)}</small>{c.proximo_contacto && <small>Volver a llamar: {formatoFecha(c.proximo_contacto)}</small>}</span>
              <Chip tono={c.estado}>{ESTADOS[c.estado]}</Chip>
            </button>
          ))}
        </div>
      )}
      <Paginador paginas={paginas} nombre={['consulta', 'consultas']} />
      {(nueva || actual) && (
        <Edicion
          key={actual?.id ?? 'nueva'}
          inicial={actual ?? { canal: 'salon', estado: 'nueva', nombre: '', telefono: '', vendedor: sesion.quien }}
          onCerrar={() => { setNueva(false); setParams({}) }}
        />
      )}
    </Pagina>
  )
}

function Edicion({ inicial, onCerrar }: { inicial: Partial<Consulta>; onCerrar: () => void }) {
  const sesion = useSesion()
  const navigate = useNavigate()
  const [c, setC] = useState(inicial)
  const poner = (x: Partial<Consulta>) => setC((a) => ({ ...a, ...x }))
  const { filas: vehiculos } = useColeccion('vehiculos')
  const texto = `Hola ${(c.nombre ?? '').split(' ')[0]}, te escribimos de Rubia Motors${c.vehiculo_desc ? ` por tu consulta sobre ${c.vehiculo_desc}` : ''}.`
  const cliente = `cliente=${encodeURIComponent(c.nombre ?? '')}&telefono=${encodeURIComponent(c.telefono ?? '')}`
  const unidad = vehiculos.find((v) => v.id === c.vehiculo_id)
  return (
    <Dialogo titulo={inicial.id ? `Consulta de ${inicial.nombre}` : 'Cargar consulta'} onCerrar={onCerrar}>
      <Formulario
        onCerrar={onCerrar}
        onGuardar={() => guardar('consultas', c, sesion)}
        extra={inicial.id && puedeBorrar(sesion.rol) && (
          <button type="button" className="rm-btn rm-btn--peligro" onClick={() => window.confirm('¿Borrar esta consulta? No se puede deshacer.') && void borrar('consultas', inicial.id!, sesion).then(onCerrar)}>Borrar</button>
        )}
      >
        {inicial.id && (
          <div className="rm-ancho">
            {c.vehiculo_desc && <p style={{ margin: '0 0 6px' }}><b>{c.vehiculo_desc}</b>{unidad && unidad.estado !== 'disponible' && unidad.origen !== 'catalogo' && <> <Chip tono={unidad.estado}>{unidad.estado}</Chip></>}</p>}
            {c.mensaje && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{c.mensaje}</p>}
            <div className="rm-botonera">
              <WhatsApp href={linkWhatsApp(c.telefono, texto)}>Responder por WhatsApp</WhatsApp>
              <button type="button" className="rm-btn" onClick={() => navigate(`/operaciones?${c.vehiculo_id ? `vehiculo=${encodeURIComponent(c.vehiculo_id)}&` : ''}${cliente}`)}>Crear operación</button>
              <button type="button" className="rm-btn" onClick={() => navigate(`/agenda?${c.vehiculo_id ? `vehiculo=${encodeURIComponent(c.vehiculo_id)}&` : ''}${cliente}`)}>Agendar prueba</button>
            </div>
          </div>
        )}
        <Texto label="Nombre" requerido valor={c.nombre ?? ''} onCambio={(nombre) => poner({ nombre })} />
        <Texto label="Teléfono" tipo="tel" requerido valor={c.telefono ?? ''} onCambio={(telefono) => poner({ telefono })} />
        <Texto label="Email" tipo="email" valor={c.email ?? ''} onCambio={(x) => poner({ email: x || null })} />
        <Opciones<CanalConsulta> label="Por dónde llegó" valor={c.canal ?? 'salon'} onCambio={(canal) => poner({ canal })} opciones={aOpciones(CANALES)} />
        <Opciones<EstadoConsulta> label="Estado" valor={c.estado ?? 'nueva'} onCambio={(estado) => poner({ estado })} opciones={aOpciones(ESTADOS)} />
        <Texto label="Volver a llamar" tipo="date" valor={c.proximo_contacto ?? ''} onCambio={(x) => poner({ proximo_contacto: x || null })} />
        <Texto label="Vendedor" valor={c.vendedor ?? ''} onCambio={(x) => poner({ vendedor: x || null })} />
        {!inicial.id && <Texto label="Qué busca" filas={2} valor={c.mensaje ?? ''} onCambio={(x) => poner({ mensaje: x || null })} />}
        <Texto label="Seguimiento" filas={3} valor={c.notas ?? ''} onCambio={(x) => poner({ notas: x || null })} />
      </Formulario>
    </Dialogo>
  )
}
