import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { borrar, guardar, useColeccion, useSesion } from '../almacen'
import { formatoFecha, formatoMonto, hoy, linkWhatsApp, puntosInspeccion, vehiculoVacio } from '../logica'
import { puedeBorrar } from '../permisos'
import type { EstadoTasacion, Moneda, PuntoInspeccion, Tasacion } from '../tipos'
import { aOpciones, Chip, Dialogo, Formulario, Kpis, Numero, Opciones, Pagina, Paginador, Texto, useAccion, usePaginas, Vacio, WhatsApp } from '../ui'

const ESTADOS: Record<EstadoTasacion, string> = { nueva: 'Nueva', contactada: 'Contactada', tasada: 'Tasada', aceptada: 'Aceptada', rechazada: 'No se tomó' }

export default function TasacionesPage() {
  const { filas, cargando, error } = useColeccion('tasaciones')
  const [params, setParams] = useSearchParams()
  const [estado, setEstado] = useState<EstadoTasacion | ''>('')
  const [nueva, setNueva] = useState(false)
  const lista = filas.filter((t) => !estado || t.estado === estado)
  const actual = filas.find((t) => t.id === params.get('id'))
  const paginas = usePaginas(lista, undefined, estado)
  return (
    <Pagina titulo="Tasaciones" error={error} acciones={<button type="button" className="rm-btn rm-btn--pri" onClick={() => setNueva(true)}>Nueva tasación</button>}>
      <Kpis datos={aOpciones(ESTADOS).map(({ id, label }) => ({ label, valor: filas.filter((t) => t.estado === id).length, activo: estado === id, onClick: () => setEstado(estado === id ? '' : id) }))} />
      {cargando ? <Vacio>Cargando tasaciones…</Vacio> : !lista.length ? <Vacio>No hay tasaciones acá. Las de «Vendé con nosotros» aparecen solas.</Vacio> : (
        <div className="rm-lista">
          {paginas.visibles.map((t) => (
            <button key={t.id} type="button" className="rm-fila" onClick={() => setParams({ id: t.id })}>
              <span><b>{[t.marca, t.modelo, t.anio].filter(Boolean).join(' ')}</b><small>{t.km != null && `${t.km.toLocaleString('es-AR')} km`} {t.dominio}</small></span>
              <span>{t.nombre}<small>{t.telefono} · {t.origen === 'web' ? 'Web' : 'Salón'} · {formatoFecha(t.creado_en)}</small></span>
              <span><small>Pide {t.precio_pretendido == null ? 'sin precio' : formatoMonto(t.precio_pretendido, t.moneda)}</small>{t.valor_toma != null && <b>Toma {formatoMonto(t.valor_toma, t.moneda)}</b>}</span>
              <Chip tono={t.estado}>{ESTADOS[t.estado]}</Chip>
            </button>
          ))}
        </div>
      )}
      <Paginador paginas={paginas} nombre={['tasación', 'tasaciones']} />
      {(nueva || actual) && <Edicion key={actual?.id ?? 'nueva'} inicial={actual ?? { estado: 'nueva', origen: 'salon', nombre: '', telefono: '', marca: '', modelo: '', moneda: 'ARS', inspeccion: [] }} onCerrar={() => { setNueva(false); setParams({}) }} />}
    </Pagina>
  )
}

function Edicion({ inicial, onCerrar }: { inicial: Partial<Tasacion>; onCerrar: () => void }) {
  const sesion = useSesion()
  const navigate = useNavigate()
  const { correr, ocupado, error } = useAccion()
  const [t, setT] = useState<Partial<Tasacion>>({ ...inicial, inspeccion: inicial.inspeccion?.length ? inicial.inspeccion : puntosInspeccion() })
  const poner = (x: Partial<Tasacion>) => setT((a) => ({ ...a, ...x }))
  const ingresar = () =>
    correr(async () => {
      // Primero se guarda la tasación: si otra persona ya la ingresó, acá se corta y no se duplica la unidad.
      const { id, version } = await guardar('tasaciones', { ...t, estado: 'aceptada' } as Tasacion, sesion)
      const malos = t.inspeccion!.filter((p) => p.valor === 'detalle' || p.valor === 'mal').map((p) => `${p.label}: ${p.valor === 'mal' ? 'mal' : 'con detalles'}`)
      const v = await guardar('vehiculos', {
        ...vehiculoVacio(), marca: t.marca!, modelo: t.modelo!, anio: t.anio ?? null, km: t.km ?? null, dominio: t.dominio ?? null,
        moneda: t.moneda ?? 'ARS', costo_compra: t.valor_toma ?? null, fecha_ingreso: hoy(),
        notas: [`Tomado de ${t.nombre} (${t.telefono}).`, ...malos].join('\n')
      }, sesion)
      await guardar('tasaciones', { id, version, vehiculo_id: v.id }, sesion)
      navigate(`/vehiculos?id=${encodeURIComponent(v.id)}`)
    })
  const punto = (i: number, valor: PuntoInspeccion['valor']) => poner({ inspeccion: t.inspeccion!.map((p, j) => (j === i ? { ...p, valor } : p)) })
  return (
    <Dialogo titulo={inicial.id ? `${inicial.marca} ${inicial.modelo}` : 'Nueva tasación'} onCerrar={onCerrar}>
      <Formulario
        onCerrar={onCerrar}
        onGuardar={() => guardar('tasaciones', t, sesion)}
        extra={inicial.id && puedeBorrar(sesion.rol) && <button type="button" className="rm-btn rm-btn--peligro" onClick={() => window.confirm('¿Borrar esta tasación? No se puede deshacer.') && void borrar('tasaciones', inicial.id!, sesion).then(onCerrar)}>Borrar</button>}
      >
        {inicial.id && (
          <div className="rm-ancho">
            {t.direccion && <p style={{ margin: 0 }}>{t.direccion}</p>}
            <div className="rm-botonera">
              <WhatsApp href={linkWhatsApp(t.telefono, `Hola ${(t.nombre ?? '').split(' ')[0]}, te escribimos de Rubia Motors por tu ${t.marca} ${t.modelo}.`)} />
              {t.vehiculo_id ? (
                <button type="button" className="rm-btn" onClick={() => navigate(`/vehiculos?id=${encodeURIComponent(t.vehiculo_id!)}`)}>Ver en el stock</button>
              ) : (
                <button type="button" className="rm-btn" disabled={ocupado || !t.valor_toma} title={t.valor_toma ? undefined : 'Cargá primero el valor de toma'} onClick={ingresar}>Tomar e ingresar al stock</button>
              )}
            </div>
            {error && <p className="rm-error" role="alert">{error}</p>}
          </div>
        )}
        <Texto label="Nombre" requerido valor={t.nombre ?? ''} onCambio={(nombre) => poner({ nombre })} />
        <Texto label="Teléfono" tipo="tel" requerido valor={t.telefono ?? ''} onCambio={(telefono) => poner({ telefono })} />
        <Opciones<EstadoTasacion> label="Estado" valor={t.estado ?? 'nueva'} onCambio={(estado) => poner({ estado })} opciones={aOpciones(ESTADOS)} />
        <Texto label="Marca" requerido valor={t.marca ?? ''} onCambio={(x) => poner({ marca: x.toUpperCase() })} />
        <Texto label="Modelo y versión" requerido valor={t.modelo ?? ''} onCambio={(x) => poner({ modelo: x.toUpperCase() })} />
        <Texto label="Dominio" valor={t.dominio ?? ''} onCambio={(x) => poner({ dominio: x.toUpperCase() || null })} />
        <Numero label="Año" sinMiles valor={t.anio ?? null} onCambio={(anio) => poner({ anio })} />
        <Numero label="Kilómetros" valor={t.km ?? null} onCambio={(km) => poner({ km })} />
        <h3>Revisión</h3>
        <div className="rm-ancho">
          {t.inspeccion!.map((p, i) => (
            <label key={p.label} className="rm-punto">{p.label}
              <select value={p.valor} onChange={(e) => punto(i, e.target.value as PuntoInspeccion['valor'])}>
                <option value="">Sin revisar</option><option value="bien">Bien</option><option value="detalle">Con detalles</option><option value="mal">Mal</option>
              </select>
            </label>
          ))}
        </div>
        <h3>Valores</h3>
        <Opciones<Moneda> label="Moneda" valor={t.moneda ?? 'ARS'} onCambio={(moneda) => poner({ moneda })} opciones={[{ id: 'ARS', label: 'Pesos' }, { id: 'USD', label: 'Dólares' }]} />
        <Numero label="Lo que pide" valor={t.precio_pretendido ?? null} onCambio={(precio_pretendido) => poner({ precio_pretendido })} />
        <Numero label="Valor de toma" valor={t.valor_toma ?? null} onCambio={(valor_toma) => poner({ valor_toma })} />
        <Texto label="Notas" filas={3} valor={t.notas ?? ''} onCambio={(x) => poner({ notas: x || null })} />
      </Formulario>
    </Dialogo>
  )
}
