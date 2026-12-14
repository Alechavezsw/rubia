import { Link } from 'react-router-dom'
import { User } from 'lucide-react'
import { PHI_ABOUT_BULLETS, phiAsset } from '../phiContent'
import { OPERARIO_EXTERNO_LOGIN } from '../../work-pool/workPoolOperarioExterno'

export default function PhiAbout() {
  return (
    <section id="nosotros" className="phi-section">
      <div className="phi-container phi-about-grid">
        <div className="phi-about-visual">
          <div className="phi-about-frame">
            <img src={phiAsset('images/about-me.svg')} alt="Equipo creativo Bolsa de diseño" />
          </div>
        </div>

        <div className="phi-about-copy">
          <h2 className="phi-section-title phi-section-title--left">
            ¿Quién está detrás de{' '}
            <span className="phi-highlight phi-highlight--blue">phi (φ)</span>?
          </h2>
          <p className="phi-section-desc phi-section-desc--left">
            Bolsa de diseño conecta diseñadores externos con la operación diaria de Rubia Motors: bolsa
            de trabajos, briefs, revisiones y pagos en un solo flujo dentro de Rubia Motors.
          </p>

          <ul className="phi-about-list">
            {PHI_ABOUT_BULLETS.map((item) => (
              <li key={item.title}>
                <span className="phi-about-bullet" style={{ background: item.color }} aria-hidden />
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </li>
            ))}
          </ul>

          <Link to={OPERARIO_EXTERNO_LOGIN} className="phi-btn phi-btn--dark phi-btn--lg">
            <User size={20} aria-hidden />
            Ir al panel diseñador
          </Link>
        </div>
      </div>
    </section>
  )
}
