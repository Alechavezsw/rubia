import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import { ClienteThemeContext, useClienteThemeProviderValue } from '../hooks/useClienteTheme'
import ClientePillNav from './ClientePillNav'
import ClientePortalFooter from './ClientePortalFooter'
import '../styles/clientePortalTheme.css'
import '../styles/clientePortalPages.css'

type Props = {
  children: ReactNode
}

export default function ClientePortalShell({ children }: Props) {
  const themeValue = useClienteThemeProviderValue()
  const { pathname } = useLocation()
  // Solo cambia de sección (catalogo, carrito…): así los cambios de parámetro no remontan la pantalla.
  const seccion = pathname.split("/")[2] || ""

  return (
    <ClienteThemeContext.Provider value={themeValue}>
      {/* reducedMotion="user": si la persona pidió menos movimiento en su sistema, se respeta. */}
      <MotionConfig reducedMotion="user">
        <div
          className="cliente-portal-root"
          data-cliente-theme-scope
          data-cliente-theme={themeValue.theme}
        >
          <ClientePillNav />
          <motion.main
            key={seccion}
            className="cliente-portal-main"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.main>
          <ClientePortalFooter />
        </div>
      </MotionConfig>
    </ClienteThemeContext.Provider>
  )
}
