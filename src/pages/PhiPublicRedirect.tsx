import { Navigate } from 'react-router-dom'

/** /phi era la bolsa de diseño pública de la imprenta: acá lleva a la web de la concesionaria. */
export default function PhiPublicRedirect() {
  return <Navigate to="/web" replace />
}
