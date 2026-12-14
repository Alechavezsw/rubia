import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { CONTABLE_MODULES } from '../../pages/erpDashboardModules'
import './AgenteContextualButton.css'

const ROLES_ERP = ['gerencia', 'administracion']
const ROLES_RRHH = ['gerencia', 'administracion', 'recursos-humanos']

/** Mismo criterio de acceso que el servidor (api/_lib/claude/agents.ts). */
type AgenteCtx = 'erp' | 'rrhh' | 'comercial' | 'portal'
const NOMBRE: Record<AgenteCtx, string> = { erp: 'Finanzas', rrhh: 'RRHH', comercial: 'Ventas', portal: 'Portal de Clientes' }

function agenteParaRuta(path: string, rol: string | undefined): { agente: AgenteCtx; contexto: string } | null {
  if (path === '/erp/uso-ia') return null
  // Tablero: el agente Ventas (cualquier staff) busca clientes y prepara OP o ventas.
  if ((path === '/' || path === '/tablero') && rol) return { agente: 'comercial', contexto: 'Tablero' }
  if (path === '/ventas' && rol) return { agente: 'comercial', contexto: 'Ventas y presupuestos' }
  // Portal de Clientes: el agente coordina bandeja, mensajes, compras, pedidos y presupuestos.
  if (path.startsWith('/clientes-web') && rol) return { agente: 'portal', contexto: 'Portal de Clientes' }
  if (path.startsWith('/erp') && rol && ROLES_ERP.includes(rol)) {
    const mod = CONTABLE_MODULES.filter((m) => path === m.path || path.startsWith(`${m.path}/`)).sort((a, b) => b.path.length - a.path.length)[0]
    return { agente: 'erp', contexto: mod?.title || 'ERP' }
  }
  if (path.startsWith('/rrhh') && rol && ROLES_RRHH.includes(rol)) {
    const seg = path.split('/')[2] || 'panel'
    return { agente: 'rrhh', contexto: `RRHH · ${seg.replace(/-/g, ' ')}` }
  }
  return null
}

/** Botón flotante en el tablero, ERP y RRHH: abre Agentes con el agente de esa área y la pantalla como contexto. */
export default function AgenteContextualButton() {
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  const { usuario } = useAuth()
  const destino = agenteParaRuta(pathname, usuario?.rol)
  if (!destino || hash.startsWith('#agentes')) return null
  const nombre = NOMBRE[destino.agente]
  return (
    <button
      type="button"
      className="agente-ctx-btn"
      onClick={() => navigate(`${pathname}${search}#agentes?agente=${destino.agente}&contexto=${encodeURIComponent(destino.contexto)}`)}
      title={`Preguntarle a RubiaAI (${nombre}) sobre «${destino.contexto}»`}
      aria-label={`Abrir RubiaAI · ${nombre}`}
    >
      <span className="agente-ctx-btn__logo" aria-hidden="true">
        <img src="/favicon.png" alt="" width={26} height={26} decoding="async" />
        <span className="agente-ctx-btn__spark">✦</span>
      </span>
      <span className="agente-ctx-btn__text">
        <strong>RubiaAI</strong>
        <small>{nombre}</small>
      </span>
    </button>
  )
}
