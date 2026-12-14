import { useEffect, useRef } from 'react'
import { precioAR } from '../utils/formatoPortal'
import ClienteModalPortal from './ClienteModalPortal'
import './ClientePresupuestoEnviarDialog.css'

type Props = {
  cantidad?: number
  total: number
  enviando: boolean
  error?: string
  onConfirmar: () => void
  onCerrar: () => void
}

/** Última confirmación antes de mandar: una vez enviado, el presupuesto no se edita más. */
export default function ClientePresupuestoEnviarDialog({ cantidad, total, enviando, error, onConfirmar, onCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <ClienteModalPortal>
      <dialog
        ref={ref}
        className="cl-pre-dialog"
        aria-labelledby="cl-pre-dialog-titulo"
        onCancel={(e) => {
          e.preventDefault()
          if (!enviando) onCerrar()
        }}
      >
        <h2 id="cl-pre-dialog-titulo">¿Enviamos tu presupuesto?</h2>
        <p>
          {cantidad ? `${cantidad} ${cantidad === 1 ? 'producto' : 'productos'} por ` : 'Total estimado: '}
          <strong>{precioAR(total)}</strong>. Una vez enviado no vas a poder editarlo.
        </p>
        {error ? (
          <p className="cliente-page-alert cliente-page-alert--error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="cl-pre-dialog__acciones">
          <button type="button" className="cliente-btn-outline" onClick={onCerrar} disabled={enviando}>
            Seguir editando
          </button>
          <button type="button" className="cliente-btn-primary" onClick={onConfirmar} disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
      </dialog>
    </ClienteModalPortal>
  )
}
