import { useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, BookOpen, Calculator, Calendar, Car, ClipboardList, CreditCard, FileText, Globe, House, KanbanSquare, Key, LayoutGrid,
  LogOut, Mail, MessageCircle, Package, Receipt, Search, Settings, ShoppingCart, Truck, UserCog, UserSearch, Users, Wallet, Wrench, X,
  type LucideIcon
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { Dialogo } from '../features/concesionaria/web/piezas'
import { adminStaffHomeRoute } from '../utils/adminStaffHome'
import {
  ADMIN_MODULE_CATALOG, CATEGORY_META, canUserAccessModule, resolveModuleNavigatePath, type AdminModuleCategory
} from './admin-module/adminModuleCatalog'
import TemaToggle from './TemaToggle'
import './NavegacionStaff.css'

/** Navegación común del equipo: barra lateral en la computadora, barra inferior en el celular y menú con todos los módulos. */

const ICONOS: Record<string, LucideIcon> = {
  vehiculos: Car, operaciones: Key, 'consultas-web': MessageCircle, tasaciones: UserSearch, taller: Wrench, gestoria: ClipboardList,
  agenda: Calendar, financiacion: Calculator, 'web-publica': Globe, tablero: KanbanSquare, estadisticas: BarChart3, calendario: Calendar,
  clientes: Users, ventas: Receipt, remitos: FileText, 'cuenta-corriente': CreditCard, caja: Wallet, erp: Calculator, compras: ShoppingCart,
  'gestion-stock': Package, proveedores: Truck, rrhh: UserCog, flota: Truck, configuraciones: Settings, usuarios: Users,
  'manual-usuario': BookOpen, chat: MessageCircle, mensajeria: Mail, 'reportes-admin': BarChart3
}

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
  { id: 'rrhh', label: 'RRHH', rutas: ['/rrhh'] }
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

  const inicio = adminStaffHomeRoute(usuario.rol) ?? '/'
  const fijos = FIJOS.flatMap((f) => {
    const m = modulos.find((x) => x.id === f.id)
    return m ? [{ ...f, ruta: resolveModuleNavigatePath(m), Icono: ICONOS[f.id] ?? LayoutGrid }] : []
  })

  return (
    <>
      <nav className="nav-staff" aria-label="Principal">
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
  const { pathname } = useLocation()
  const [texto, setTexto] = useState('')
  const palabras = sinAcentos(texto).split(/\s+/).filter(Boolean)
  const lista = modulos.filter((m) => {
    const pajar = sinAcentos(`${m.title} ${m.description} ${CATEGORY_META[m.category].label}`)
    return palabras.every((p) => pajar.includes(p))
  })
  const categorias = (Object.keys(CATEGORY_META) as AdminModuleCategory[])
    .map((c) => ({ c, items: lista.filter((m) => m.category === c) }))
    .filter((g) => g.items.length)
  /** La web y las páginas sueltas (.html, otros sitios) van en otra pestaña. */
  const aparte = (m: (typeof modulos)[number]) => m.openInNewTab || m.id === 'web-publica' || /^https?:|\.html|^\/lector-afip/.test(m.path)
  const buscar = (e: FormEvent) => {
    e.preventDefault()
    const m = palabras.length ? lista[0] : undefined
    if (!m) return
    if (aparte(m)) window.open(m.path, '_blank', 'noopener,noreferrer')
    else navigate(resolveModuleNavigatePath(m))
    onCerrar()
  }
  return (
    <Dialogo etiqueta="Menú" clase="menu-staff" onCerrar={onCerrar}>
      <header>
        <form role="search" onSubmit={buscar}>
          <Search size={20} aria-hidden="true" />
          <input type="search" autoFocus aria-label="Buscar un módulo" placeholder="¿A dónde querés ir?" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </form>
        <button type="button" className="menu-staff__cerrar" aria-label="Cerrar" onClick={onCerrar}><X size={24} aria-hidden="true" /></button>
      </header>
      <div className="menu-staff__cuerpo">
        {categorias.map(({ c, items }) => (
          <section key={c}>
            <h2>{CATEGORY_META[c].label}</h2>
            <ul>
              {items.map((m) => {
                const Icono = ICONOS[m.id] ?? LayoutGrid
                const nuevo = aparte(m)
                const ruta = nuevo ? m.path : resolveModuleNavigatePath(m)
                return (
                  <li key={m.id}>
                    <Link
                      to={ruta} reloadDocument={nuevo} target={nuevo ? '_blank' : undefined} rel={nuevo ? 'noreferrer' : undefined}
                      title={m.description} aria-current={pathname === ruta ? 'page' : undefined} onClick={onCerrar}
                    >
                      <Icono size={20} aria-hidden="true" />{m.title}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {!categorias.length && <p>No hay ningún módulo con ese nombre.</p>}
      </div>
      <footer>
        <b>{nombre}</b>
        <TemaToggle className="menu-staff__tema" />
        <button type="button" className="menu-staff__salir" onClick={onLogout}><LogOut size={18} aria-hidden="true" /> Salir</button>
      </footer>
    </Dialogo>
  )
}
