import { useEffect, useRef } from 'react'
import { useDialogAnimation } from '../hooks/useDialogAnimation'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
}

// Modal flutuante reutilizável, espelhando o padrão do ConfirmDialog: renderiza
// null quando fechado; aberto, desenha um overlay full-screen que escurece e
// embaça o fundo (`backdrop-blur`), com um painel centralizado. Clicar fora
// (no overlay) e Escape disparam onClose. O foco inicial vai para o painel.
export default function Modal({ open, title, onClose, children }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  // Mantém o modal montado durante a animação de saída (ver hook). `closing`
  // troca as classes de entrada pelas de saída; `onAnimationEnd` desmonta ao
  // fim da animação do painel.
  const { rendered, closing, onAnimationEnd } = useDialogAnimation(open)

  useEffect(() => {
    if (!open) return
    // Land keyboard focus inside the dialog panel so Escape/Tab stay contained.
    panelRef.current?.focus()
    // Trava o scroll da página de fundo enquanto o modal está aberto (senão o
    // body continua rolável por trás do overlay). Restaura no fechamento.
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  if (!rendered) return null

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm ${
        closing ? 'anim-overlay-out' : 'anim-overlay-in'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={panelRef}
        onAnimationEnd={onAnimationEnd}
        className={`max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-monster-border bg-monster-card p-5 shadow-xl outline-none ${
          closing ? 'anim-modal-out' : 'anim-modal-in'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-monster-text">{title}</h3>
          <button
            type="button"
            className="rounded-full border border-monster-border p-1.5 text-monster-muted hover:border-monster-accent hover:text-monster-accent"
            aria-label="Fechar"
            title="Fechar"
            onClick={onClose}
          >
            <svg
              width={18}
              height={18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
              focusable={false}
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
