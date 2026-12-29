import { useEffect, useRef } from 'react'
import { useDialogAnimation } from '../hooks/useDialogAnimation'

interface ConfirmDialogProps {
  open: boolean
  title: string
  body: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

// Shared controlled modal confirm/cancel dialog. Renders null when closed; while
// open it draws a full-screen overlay (which blocks interaction with the page)
// plus a centered panel. Overlay-click and Escape both trigger onCancel.
export default function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Mantém o diálogo montado durante a animação de saída (ver hook/Modal).
  const { rendered, closing, onAnimationEnd } = useDialogAnimation(open)

  useEffect(() => {
    if (!open) return
    // Land keyboard focus inside the dialog, on the safe (cancel) action.
    cancelRef.current?.focus()
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!rendered) return null

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 ${
        closing ? 'anim-overlay-out' : 'anim-overlay-in'
      }`}
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onAnimationEnd={onAnimationEnd}
        className={`w-full max-w-sm rounded-lg border border-monster-border bg-monster-card p-5 shadow-xl ${
          closing ? 'anim-modal-out' : 'anim-modal-in'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold text-monster-text">{title}</h3>
        <div className="mt-2 text-sm text-monster-muted">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            ref={cancelRef}
            className="btn-ghost"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="btn-primary bg-red-600 hover:bg-red-500"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
