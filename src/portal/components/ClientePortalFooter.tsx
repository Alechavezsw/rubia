import { Link } from 'react-router-dom'
import './ClientePortalFooter.css'

const LOGO_URL = '/rubia-icono.png'

const LINKS = [
  { label: 'Inicio', href: '/cliente/dashboard' },
  { label: 'Catálogo', href: '/cliente/catalogo' },
  { label: 'Presupuestos', href: '/cliente/presupuestos' },
  { label: 'Reclamos', href: '/cliente/reclamos' },
  { label: 'Chat RubiaAI', href: '/cliente/chat' },
  { label: 'Ayuda', href: '/cliente/ayuda' }
]

export default function ClientePortalFooter() {
  return (
    <footer className="cliente-portal-footer">
      <div className="cliente-container cliente-portal-footer-inner">
        <Link to="/cliente/dashboard" className="cliente-portal-footer-logo">
          <img src={LOGO_URL} alt="Rubia Motors" />
        </Link>
        <nav className="cliente-portal-footer-nav" aria-label="Enlaces del portal">
          {LINKS.map((link) => (
            <Link key={link.href} to={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="cliente-portal-footer-divider" />
        <p className="cliente-portal-footer-copy">
          © {new Date().getFullYear()} Rubia Motors · Portal de clientes
        </p>
      </div>
    </footer>
  )
}
