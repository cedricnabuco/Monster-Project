import { useEffect, useRef } from 'react'
import type { GalleryPhoto } from '../types'
import { useDialogAnimation } from '../hooks/useDialogAnimation'
import { ColorDot } from './ColorDot'

interface PhotoLightboxProps {
  // Foto a exibir ampliada; quando null, nada é renderizado.
  photo: GalleryPhoto | null
  onClose: () => void
}

// Formata o instante do consumo (ISO/UTC) para data e hora em pt-BR.
function formatConsumedAt(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Visualização ampliada de uma foto da galeria: overlay full-screen escurecido
// com a foto grande, centralizada, e os metadados do registro (lata + cor,
// data/hora e situação). Segue o padrão do Modal — reusa `useDialogAnimation`
// para animar a abertura (classes `anim-overlay-in`/`anim-modal-in`) e manter o
// overlay montado durante a animação de saída. Fecha ao clicar fora da foto ou
// ao pressionar Escape. Sem gate de prefers-reduced-motion (convenção do projeto).
export default function PhotoLightbox({ photo, onClose }: PhotoLightboxProps) {
  const open = photo !== null
  const panelRef = useRef<HTMLDivElement>(null)
  const { rendered, closing, onAnimationEnd } = useDialogAnimation(open)

  useEffect(() => {
    if (!open) return
    // Foco no painel para que Escape fique contido e acessível.
    panelRef.current?.focus()
    // Trava o scroll do fundo enquanto a foto ampliada está aberta.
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

  if (!rendered || !photo) return null

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm ${
        closing ? 'anim-overlay-out' : 'anim-overlay-in'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Foto de ${photo.monster_name}`}
        tabIndex={-1}
        ref={panelRef}
        onAnimationEnd={onAnimationEnd}
        className={`flex max-h-[90vh] max-w-[90vw] flex-col items-center gap-3 outline-none ${
          closing ? 'anim-modal-out' : 'anim-modal-in'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={photo.photo_data}
          alt={`Foto de ${photo.monster_name}`}
          className="max-h-[80vh] max-w-[90vw] rounded-lg object-contain shadow-xl"
        />
        <div className="w-full rounded-lg bg-black/40 px-4 py-2 text-center">
          <div className="flex items-center justify-center gap-2">
            <ColorDot color={photo.color} />
            <span className="font-bold text-monster-text">
              {photo.monster_name}
            </span>
          </div>
          <p className="text-sm text-monster-muted">
            {formatConsumedAt(photo.consumed_at)}
          </p>
          {photo.situation && (
            <p className="text-sm text-monster-muted">{photo.situation}</p>
          )}
        </div>
      </div>
    </div>
  )
}
