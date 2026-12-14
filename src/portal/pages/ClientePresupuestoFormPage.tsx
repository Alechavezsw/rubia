import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import { useClienteAuth } from '../hooks/useClienteAuth'
import { portalPublicApi } from '../services/portalPublicApi'
import portalApi from '../services/portalApi'
import type { ArticuloEmpresaRecord } from '../../types/api'
import ClientePageHeader from '../components/ClientePageHeader'
import ClientePageLayout from '../components/ClientePageLayout'
import ClientePageLoading from '../components/ClientePageLoading'
import ClienteProductoImagen from '../components/ClienteProductoImagen'
import ClientePresupuestoEnviarDialog from '../components/ClientePresupuestoEnviarDialog'
import { precioAR, precioOCotizar } from '../utils/formatoPortal'
import './ClientePresupuestoFormPage.css'

const PRODUCTOS_POR_PAGINA = 12
/** Mismo tope que valida el servidor. */
const CANTIDAD_MAX = 9999

type Linea = {
  /** Clave local: el mismo producto puede ir dos veces con medidas distintas. */
  clave: number
  id_articulo: number
  nombre: string
  precio: number
  cantidad: number
  nota: string
}

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

export default function ClientePresupuestoFormPage() {
  const { id } = useParams<{ id: string }>()
  const idPresupuesto = id ? Number(id) : null
  const { cliente, loading: authLoading } = useClienteAuth()
  const navigate = useNavigate()

  const [articulos, setArticulos] = useState<ArticuloEmpresaRecord[]>([])
  const [lineas, setLineas] = useState<Linea[]>([])
  const [vigencia, setVigencia] = useState('')
  const [comentarios, setComentarios] = useState('')
  const [loading, setLoading] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [intento, setIntento] = useState(0)

  const [guardando, setGuardando] = useState<'borrador' | 'enviado' | null>(null)
  const [error, setError] = useState('')
  const [confirmando, setConfirmando] = useState(false)

  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState('')
  const [visibles, setVisibles] = useState(PRODUCTOS_POR_PAGINA)

  const proximaClave = useRef(1)
  const hojaRef = useRef<HTMLElement>(null)
  const [hojaALaVista, setHojaALaVista] = useState(false)

  useEffect(() => {
    if (authLoading) return
    if (!cliente) {
      navigate('/cliente/login')
      return
    }
    let vigente = true
    const cargar = async () => {
      setLoading(true)
      setErrorCarga('')
      const [catalogo, existente] = await Promise.all([
        portalPublicApi.getArticulosEmpresa(true),
        idPresupuesto ? portalApi.getDetallePresupuestoCliente(idPresupuesto) : null
      ])
      if (!vigente) return
      if (existente?.success && existente.data && existente.data.presupuesto.estado !== 'borrador') {
        // Ya se envió: no se edita, se mira.
        navigate(`/cliente/presupuesto/${idPresupuesto}`, { replace: true })
        return
      }
      if (existente && (!existente.success || !existente.data)) {
        setErrorCarga(existente.error || 'No pudimos cargar el presupuesto.')
      } else if (!catalogo.success || !catalogo.data) {
        setErrorCarga('No pudimos cargar los productos.')
      } else {
        setArticulos(catalogo.data)
        setLineas(
          (existente?.data?.items ?? []).map((it) => ({
            clave: proximaClave.current++,
            id_articulo: it.id_articulo,
            nombre: it.articulo?.nombre || 'Producto',
            precio: Number(it.precio_unitario) || 0,
            cantidad: it.cantidad,
            nota: it.descripcion_personalizada || ''
          }))
        )
        setVigencia(existente?.data?.presupuesto.fecha_vencimiento?.slice(0, 10) || '')
        setComentarios(existente?.data?.presupuesto.observaciones_cliente || '')
      }
      setLoading(false)
    }
    void cargar()
    return () => {
      vigente = false
    }
  }, [cliente, authLoading, navigate, idPresupuesto, intento])

  // La barra de abajo (celular) se esconde cuando la hoja ya está en pantalla.
  useEffect(() => {
    const hoja = hojaRef.current
    if (!hoja) return
    const obs = new IntersectionObserver(([e]) => setHojaALaVista(e.isIntersecting), { rootMargin: '0px 0px -80px 0px' })
    obs.observe(hoja)
    return () => obs.disconnect()
  }, [loading, errorCarga])

  useEffect(() => {
    setVisibles(PRODUCTOS_POR_PAGINA)
  }, [busqueda, categoria])

  const categorias = useMemo(() => {
    const cuentas = new Map<string, number>()
    for (const a of articulos) if (a.categoria) cuentas.set(a.categoria, (cuentas.get(a.categoria) || 0) + 1)
    return [...cuentas.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([c]) => c)
  }, [articulos])

  const encontrados = useMemo(() => {
    const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean)
    return articulos.filter((a) => {
      if (categoria && a.categoria !== categoria) return false
      const texto = normalizar(`${a.nombre} ${a.categoria || ''} ${a.descripcion || ''}`)
      return palabras.every((p) => texto.includes(p))
    })
  }, [articulos, busqueda, categoria])

  const articuloPorId = useMemo(() => new Map(articulos.map((a) => [a.id, a])), [articulos])
  const total = lineas.reduce((suma, l) => suma + l.precio * l.cantidad, 0)
  const hayACotizar = lineas.some((l) => l.precio <= 0)

  const cambiar = (clave: number, cambios: Partial<Pick<Linea, 'cantidad' | 'nota'>>) =>
    setLineas((prev) => prev.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)))

  const agregar = (a: ArticuloEmpresaRecord) => {
    // Si ya está y no tiene una aclaración propia, suma uno; si la tiene, va como otro renglón.
    const igual = lineas.find((l) => l.id_articulo === a.id && !l.nota.trim())
    if (igual) {
      cambiar(igual.clave, { cantidad: Math.min(CANTIDAD_MAX, igual.cantidad + 1) })
      return
    }
    const nueva: Linea = {
      clave: proximaClave.current++,
      id_articulo: a.id,
      nombre: a.nombre,
      precio: Number(a.precio_base) || 0,
      cantidad: 1,
      nota: ''
    }
    setLineas((prev) => [...prev, nueva])
  }

  const duplicar = (linea: Linea) => {
    const copia = { ...linea, clave: proximaClave.current++ }
    setLineas((prev) => prev.flatMap((l) => (l.clave === linea.clave ? [l, copia] : [l])))
  }

  const guardar = async (estado: 'borrador' | 'enviado') => {
    if (lineas.length === 0 || guardando) return
    setGuardando(estado)
    setError('')
    const datos = {
      items: lineas.map((l) => ({
        id_articulo: l.id_articulo,
        cantidad: Math.max(1, l.cantidad),
        descripcion_personalizada: l.nota.trim() || undefined
      })),
      fecha_vencimiento: vigencia || undefined,
      observaciones_cliente: comentarios.trim() || undefined,
      estado
    }
    const r = idPresupuesto
      ? await portalApi.actualizarPresupuestoCliente(idPresupuesto, datos)
      : await portalApi.crearPresupuestoCliente(datos)
    setGuardando(null)
    if (!r.success) {
      setError(r.error || 'No pudimos guardar el presupuesto. Probá de nuevo.')
      return
    }
    const idGuardado = r.data?.id ?? idPresupuesto
    if (estado === 'enviado' && idGuardado) {
      navigate(`/cliente/presupuesto/${idGuardado}`, { replace: true, state: { enviado: true } })
    } else {
      navigate('/cliente/presupuestos', { state: { aviso: 'Guardamos tu borrador. Seguilo cuando quieras.' } })
    }
  }

  if (authLoading || loading) return <ClientePageLoading />

  const volver = (
    <button type="button" className="cliente-btn-outline" onClick={() => navigate('/cliente/presupuestos')}>
      <ArrowLeft size={18} strokeWidth={3} aria-hidden /> Mis presupuestos
    </button>
  )

  if (errorCarga) {
    return (
      <ClientePageLayout>
        <div className="cliente-page-empty">
          <p>{errorCarga}</p>
          <button type="button" className="cliente-btn-primary" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </button>
        </div>
      </ClientePageLayout>
    )
  }

  return (
    <ClientePageLayout className="cl-pre-form">
      <ClientePageHeader
        title={idPresupuesto ? 'Editar presupuesto' : 'Nuevo presupuesto'}
        subtitle="Elegí los productos, contanos medidas y detalles, y te respondemos por acá."
        actions={volver}
      />

      <div className="cl-pre-form__columnas">
        <section className="cl-pre-catalogo" aria-label="Productos">
          <label className="cl-pre-buscar">
            <Search size={20} strokeWidth={2.75} aria-hidden />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscá banners, vinilos, carteles…"
              aria-label="Buscar productos"
            />
            {busqueda ? (
              <button type="button" onClick={() => setBusqueda('')} aria-label="Borrar búsqueda">
                <X size={18} strokeWidth={3} />
              </button>
            ) : null}
          </label>

          {categorias.length > 1 && (
            <div className="cl-pre-categorias" role="group" aria-label="Filtrar por categoría">
              {['', ...categorias].map((c) => (
                <button
                  key={c || 'todo'}
                  type="button"
                  aria-pressed={categoria === c}
                  className={`cliente-page-pill${categoria === c ? ' active' : ''}`}
                  onClick={() => setCategoria(c)}
                >
                  {c || 'Todo'}
                </button>
              ))}
            </div>
          )}

          {encontrados.length === 0 ? (
            <div className="cliente-page-empty">
              <p>
                {articulos.length === 0
                  ? 'Todavía no hay productos cargados.'
                  : 'No encontramos ese producto. Agregá el más parecido y contanos en la aclaración qué necesitás.'}
              </p>
              {(busqueda || categoria) && (
                <button
                  type="button"
                  className="cliente-btn-outline"
                  onClick={() => {
                    setBusqueda('')
                    setCategoria('')
                  }}
                >
                  Ver todos
                </button>
              )}
            </div>
          ) : (
            <ul className="cl-pre-productos">
              {encontrados.slice(0, visibles).map((a) => {
                const enHoja = lineas.filter((l) => l.id_articulo === a.id).reduce((n, l) => n + l.cantidad, 0)
                return (
                  <li key={a.id} className={enHoja > 0 ? 'elegido' : ''}>
                    <div className="cl-pre-productos__foto">
                      <ClienteProductoImagen articulo={a} />
                    </div>
                    <div className="cl-pre-productos__info">
                      <strong title={a.nombre}>{a.nombre}</strong>
                      <span>{precioOCotizar(a.precio_base)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => agregar(a)}
                      aria-label={`Agregar ${a.nombre}${enHoja > 0 ? `, ya tenés ${enHoja}` : ''}`}
                    >
                      {enHoja > 0 ? enHoja : <Plus size={20} strokeWidth={3} aria-hidden />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {encontrados.length > visibles && (
            <button
              type="button"
              className="cliente-btn-outline cl-pre-catalogo__mas"
              onClick={() => setVisibles((n) => n + PRODUCTOS_POR_PAGINA)}
            >
              Ver más ({encontrados.length - visibles})
            </button>
          )}
        </section>

        <section className="cl-pre-pedido" ref={hojaRef} aria-labelledby="cl-pre-pedido-titulo">
          <h2 id="cl-pre-pedido-titulo">Tu presupuesto</h2>

          <div className="cl-pre-pedido__cuerpo">
            {lineas.length === 0 ? (
              <p className="cl-pre-pedido__vacio">Los productos que agregues aparecen acá, con su cantidad y su total.</p>
            ) : (
              <ul className="cl-pre-lineas">
                {lineas.map((l) => (
                  <li key={l.clave}>
                    <div className="cl-pre-lineas__cabeza">
                      <strong>{articuloPorId.get(l.id_articulo)?.nombre ?? l.nombre}</strong>
                      <span>{precioOCotizar(l.precio * Math.max(1, l.cantidad))}</span>
                    </div>
                    <textarea
                      rows={1}
                      value={l.nota}
                      onChange={(e) => cambiar(l.clave, { nota: e.target.value })}
                      placeholder="Medidas, material, colores…"
                      aria-label={`Aclaración para ${l.nombre}`}
                    />
                    <div className="cl-pre-lineas__controles">
                      <div className="cl-pre-cantidad">
                        <button
                          type="button"
                          onClick={() => cambiar(l.clave, { cantidad: l.cantidad - 1 })}
                          disabled={l.cantidad <= 1}
                          aria-label={`Uno menos de ${l.nombre}`}
                        >
                          <Minus size={16} strokeWidth={3} aria-hidden />
                        </button>
                        <input
                          inputMode="numeric"
                          value={l.cantidad || ''}
                          onChange={(e) =>
                            cambiar(l.clave, {
                              cantidad: Math.min(CANTIDAD_MAX, Number(e.target.value.replace(/\D/g, '')) || 0)
                            })
                          }
                          onBlur={() => l.cantidad < 1 && cambiar(l.clave, { cantidad: 1 })}
                          aria-label={`Cantidad de ${l.nombre}`}
                        />
                        <button
                          type="button"
                          onClick={() => cambiar(l.clave, { cantidad: l.cantidad + 1 })}
                          disabled={l.cantidad >= CANTIDAD_MAX}
                          aria-label={`Uno más de ${l.nombre}`}
                        >
                          <Plus size={16} strokeWidth={3} aria-hidden />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="cl-pre-lineas__icono"
                        onClick={() => duplicar(l)}
                        title="Duplicar para pedir otra medida"
                        aria-label={`Duplicar ${l.nombre} para pedir otra medida`}
                      >
                        <Copy size={18} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="cl-pre-lineas__icono"
                        onClick={() => setLineas((prev) => prev.filter((x) => x.clave !== l.clave))}
                        title="Quitar"
                        aria-label={`Quitar ${l.nombre}`}
                      >
                        <Trash2 size={18} aria-hidden />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {lineas.length > 0 && (
              <div className="cl-pre-extras">
                <div className="cliente-page-field">
                  <label htmlFor="cl-pre-comentarios">Comentarios (opcional)</label>
                  <textarea
                    id="cl-pre-comentarios"
                    rows={3}
                    value={comentarios}
                    onChange={(e) => setComentarios(e.target.value)}
                    placeholder="Fechas, lugar de colocación, lo que nos sirva saber"
                  />
                </div>
                <div className="cliente-page-field">
                  <label htmlFor="cl-pre-vigencia">¿Hasta cuándo te sirve? (opcional)</label>
                  <input id="cl-pre-vigencia" type="date" value={vigencia} onChange={(e) => setVigencia(e.target.value)} />
                </div>
              </div>
            )}
          </div>

          <div className="cl-pre-pedido__pie">
            <div className="cl-pre-pedido__total">
              <span>Total estimado</span>
              <strong>{precioAR(total)}</strong>
            </div>
            {hayACotizar && <p>No incluye los productos a cotizar.</p>}
            {error && !confirmando && (
              <p className="cliente-page-alert cliente-page-alert--error" role="alert">
                {error}
              </p>
            )}
            <div className="cl-pre-pedido__botones">
              <button
                type="button"
                className="cliente-btn-primary"
                onClick={() => {
                  setError('')
                  setConfirmando(true)
                }}
                disabled={lineas.length === 0 || guardando !== null}
              >
                Enviar
              </button>
              <button
                type="button"
                className="cliente-btn-outline"
                onClick={() => void guardar('borrador')}
                disabled={lineas.length === 0 || guardando !== null}
              >
                {guardando === 'borrador' ? 'Guardando…' : 'Guardar borrador'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {lineas.length > 0 && !hojaALaVista && (
        <button
          type="button"
          className="cl-pre-barra"
          onClick={() => hojaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        >
          <span>
            {lineas.length} {lineas.length === 1 ? 'producto' : 'productos'}
          </span>
          <strong>{precioAR(total)}</strong>
          <span>Revisar</span>
        </button>
      )}

      {confirmando && (
        <ClientePresupuestoEnviarDialog
          cantidad={lineas.length}
          total={total}
          enviando={guardando === 'enviado'}
          error={error}
          onConfirmar={() => void guardar('enviado')}
          onCerrar={() => {
            setConfirmando(false)
            setError('')
          }}
        />
      )}
    </ClientePageLayout>
  )
}
