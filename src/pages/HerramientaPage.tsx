import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PLOT_CENTER_DESIGN_TOOLS } from '../constants/plotCenterDesignTools'
import './HerramientaPage.css'

type HerramientaPageProps = {
  onBack: () => void
}

const HerramientaPage = ({ onBack }: HerramientaPageProps) => {
  const [loading] = useState(false)

  return (
    <div className="herramienta-page">
      <header className="herramienta-header">
        <div className="herramienta-header-content">
          <div className="herramienta-header-brand">
            <img 
              src="/rubia-icono.png" 
              alt="Rubia Motors Logo" 
              className="herramienta-logo"
            />
            <button className="back-button" onClick={onBack}>
              ← Volver al Tablero
            </button>
          </div>
          <h1>Nueva Herramienta</h1>
        </div>
      </header>

      <div className="herramienta-container">
        <div className="herramienta-card">
          <h2>🔧 Herramientas Disponibles</h2>
          <p>Acceso rápido a herramientas útiles para el trabajo diario.</p>
          
          <div className="herramientas-grid">
            <Link to="/generador-codigo-barras-afip" className="herramienta-link-card">
              <div className="herramienta-icon">🧾</div>
              <div className="herramienta-content">
                <h3>Código de barras AFIP</h3>
                <p>Generar ITF RG 1702 (CUIT, tipo, punto de venta, CAE/CAI)</p>
                <span className="herramienta-url">/generador-codigo-barras-afip</span>
              </div>
            </Link>

            <a href="/lector-afip/" target="_blank" rel="noopener noreferrer" className="herramienta-link-card">
              <div className="herramienta-icon">📷</div>
              <div className="herramienta-content">
                <h3>Lector AFIP</h3>
                <p>Escanear con la cámara el código de barras de comprobantes (PWA)</p>
                <span className="herramienta-url">/lector-afip/</span>
              </div>
            </a>

            {PLOT_CENTER_DESIGN_TOOLS.map((tool) => (
              <a
                key={tool.id}
                href={tool.url}
                target="_blank"
                rel="noopener noreferrer"
                className="herramienta-link-card"
              >
                <div className="herramienta-icon">{tool.icon}</div>
                <div className="herramienta-content">
                  <h3>{tool.title}</h3>
                  <p>{tool.description}</p>
                  <span className="herramienta-url">{tool.host}</span>
                </div>
              </a>
            ))}
          </div>
          
          {loading && (
            <div className="loading-state">
              <p>Cargando...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default HerramientaPage

