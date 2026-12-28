import { useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { House, LayoutGrid, LogOut, Search, X } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { Dialogo } from '../features/concesionaria/web/piezas'
import { inicioPorArea } from '../utils/accesoAreas'
import { adminStaffHomeRoute } from '../utils/adminStaffHome'
import { ADMIN_MODULE_CATALOG, canUserAccessModule, resolveModuleNavigatePath } from './admin-module/adminModuleCatalog'
import { agruparModulos } from './admin-module/gruposModulos'
import { abreAparte, iconoModulo } from './admin-module/iconosModulos'
import TemaToggle from './TemaToggle'
import './NavegacionStaff.css'

/** Navegación común del equipo: barra lateral en la computadora, barra inferior en el celular y menú con todos los módulos. */

/** Accesos fijos, por importancia: el celular muestra los primeros tres a los que la persona puede entrar. */
const FIJOS: Array<{ id: string; label: string; rutas: string[] }> = [
  { id: 'vehiculos', label: 'Autos', rutas: ['/vehiculos', '/operaciones', '/consultas', '/tasaciones', '/gestoria', '/agenda', '/financiacion'] },
  { id: 'taller', label: 'Taller', rutas: ['/taller'] },
  { id: 'ventas', label: 'Ventas', rutas: ['/ventas', '/remitos', '/mostrador'] },
  { id: 'tablero', label: 'Tablero', rutas: ['/tablero'] },
  { id: 'clientes', label: 'Clientes', rutas: ['/clientes'] },
  { id: 'caja', label: 'Caja', rutas: ['/caja'] },
  { id: 'erp', label: 'Contable', rutas: ['/erp'] },
  { id: 'compras', label: 'Compras', rutas: ['/compras'] },
  { id: 'rrhh', label: 'RRHH', rutas: ['/rrhh'] },
  { id: 'equipamiento', label: 'Equipar', rutas: ['/equipamiento'] }
]

const SIN_NAVEGACION = ['/app-campo', '/operario-externo']
const sinAcentos = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const dentroDe = (pathname: string, ruta: string) => pathname === ruta || pathname.startsWith(`${ruta}/`)

export default function NavegacionStaff({ onLogout }: { onLogout: () => void }) {
  const { usuario, nombreVisible, isOperarioExterno } = useAuth()
  const { pathname } = useLocation()
  const [abierto, setAbierto] = useState(false)
  const modulos = useMemo(
    () => ADMIN_MODULE_CATALOG.filter((m) => !m.action && canUserAccessModule(usuario, m)),
    [usuario]
  )

  if (!usuario || isOperarioExterno || SIN_NAVEGACION.some((r) => dentroDe(pathname, r))) return null

  const inicio = adminStaffHomeRoute(usuario.rol) ?? inicioPorArea(usuario) ?? '/'
  const fijos = FIJOS.flatMap((f) => {
    const m = modulos.find((x) => x.id === f.id)
    return m ? [{ ...f, ruta: resolveModuleNavigatePath(m), Icono: iconoModulo(f.id) }] : []
  })

  return (
    <>
      {/* Celular y tablet: el logo encabeza cada pantalla. En la computadora está en la barra lateral. */}
      <Link to={inicio} className="marca-staff"><img src="/rubia-logo-blanco.png" alt="Rubia Motors, ir al inicio" width={900} height={158} /></Link>
      <nav className="nav-staff" aria-label="Principal">
        <Link to={inicio} className="nav-staff__marca" title="Rubia Motors"><img src="/rubia-icono.png" alt="Rubia Motors, ir al inicio" width={52} height={52} /></Link>
        <Link to={inicio} className="nav-staff__item nav-staff__inicio" aria-current={pathname === inicio ? 'page' : undefined}>
          <House size={22} aria-hidden="true" />
          <span>Inicio</span>
        </Link>
        <div className="nav-staff__fijos">
          {fijos.map(({ id, label, rutas, ruta, Icono }) => (
            <Link key={id} to={ruta} className="nav-staff__item" aria-current={rutas.some((r) => dentroDe(pathname, r)) ? 'page' : undefined}>
              <Icono size={22} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </div>
        <button type="button" className="nav-staff__item" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
          <LayoutGrid size={22} aria-hidden="true" />
          <span>Menú</span>
        </button>
      </nav>
      {abierto && (
        <MenuModulos
          nombre={nombreVisible || usuario.nombre}
          modulos={modulos}
          onCerrar={() => setAbierto(false)}
          onLogout={() => {
            setAbierto(false)
            onLogout()
          }}
        />
      )}
    </>
  )
}

function MenuModulos({ nombre, modulos, onCerrar, onLogout }: {
  nombre: string; modulos: typeof ADMIN_MODULE_CATALOG; onCerrar: () => void; onLogout: () => void
}) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [texto, setTexto] = useState('')
  const palabras = sinAcentos(texto).split(/\s+/).filter(Boolean)
  const grupos = agruparModulos(modulos)
    .map((g) => ({
      ...g,
      subgrupos: g.subgrupos
        .map((s) => ({
          ...s,
          items: s.items.filter((m) => {
            const pajar = sinAcentos(`${m.title} ${m.description} ${g.titulo} ${s.titulo ?? ''}`)
            return palabras.every((p) => pajar.includes(p))
          })
        }))
        .filter((s) => s.items.length)
    }))
    .filter((g) => g.subgrupos.length)
  const buscar = (e: FormEvent) => {
    e.preventDefault()
    const m = palabras.length ? grupos[0]?.subgrupos[0].items[0] : undefined
    if (!m) return
    if (abreAparte(m)) window.open(m.path, '_blank', 'noopener,noreferrer')
    else navigate(resolveModuleNavigatePath(m))
    onCerrar()
  }
  return (
    <Dialogo etiqueta="Menú" clase="menu-staff" onCerrar={onCerrar}>
      <header>
        <img className="menu-staff__logo menu-staff__logo--noche" src="/rubia-logo-blanco.png" alt="Rubia Motors" width={900} height={158} />
        <img className="menu-staff__logo menu-staff__logo--dia" src="/rubia-logo.png" alt="Rubia Motors" width={900} height={158} />
        <form role="search" onSubmit={buscar}>
          <Search size={20} aria-hidden="true" />
          <input type="search" autoFocus aria-label="Buscar un módulo" placeholder="¿A dónde querés ir?" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </form>
        <button type="button" className="menu-staff__cerrar" aria-label="Cerrar" onClick={onCerrar}><X size={24} aria-hidden="true" /></button>
      </header>
      <div className="menu-staff__cuerpo">
        {grupos.map((g) => (
          <section key={g.id}>
            <h2>{g.titulo}</h2>
            {g.subgrupos.map((s) => (
            <div key={s.id}>
            {s.titulo && <h3>{s.titulo}</h3>}
            <ul>
              {s.items.map((m) => {
                const Icono = iconoModulo(m.id)
                const nuevo = abreAparte(m)
                const ruta = nuevo ? m.path : resolveModuleNavigatePath(m)
                return (
                  <li key={m.id}>
                    <Link
                      to={ruta} reloadDocument={nuevo} target={nuevo ? '_blank' : undefined} rel={nuevo ? 'noreferrer' : undefined}
                      title={m.description} aria-current={(ruta.includes('?') ? pathname + search : pathname) === ruta ? 'page' : undefined} onClick={onCerrar}
                    >
                      <Icono size={20} aria-hidden="true" />{m.title}
                    </Link>
                  </li>
                )
              })}
            </ul>
            </div>
            ))}
          </section>
        ))}
        {!grupos.length && <p>No hay ningún módulo con ese nombre.</p>}
      </div>
      <footer>
        <b>{nombre}</b>
        <TemaToggle className="menu-staff__tema" />
        <button type="button" className="menu-staff__salir" onClick={onLogout}><LogOut size={18} aria-hidden="true" /> Salir</button>
      </footer>
    </Dialogo>
  )
}
