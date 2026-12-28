import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import {
  DEFAULT_SWIPE_THRESHOLDS,
  resolveSwipe,
  type SwipeThresholds,
} from '../utils/swipe'

export interface UseHorizontalSwipeOptions {
  /** Chamado quando o dedo arrasta para a esquerda (avançar). */
  onSwipeLeft?: () => void
  /** Chamado quando o dedo arrasta para a direita (voltar). */
  onSwipeRight?: () => void
  /** Sobrescreve os limiares de distância/razão/tempo do swipe. */
  thresholds?: SwipeThresholds
}

/** Props de eventos de ponteiro para espalhar no elemento que recebe o swipe. */
export interface SwipeHandlers {
  onPointerDown: (event: ReactPointerEvent) => void
  onPointerUp: (event: ReactPointerEvent) => void
  onPointerCancel: () => void
}

interface SwipeStart {
  x: number
  y: number
  t: number
}

/**
 * Detecta swipes horizontais via Pointer Events e dispara os callbacks de
 * direção. Retorna handlers para espalhar no elemento alvo (ex.: `<main>`):
 *
 *     const swipe = useHorizontalSwipe({ onSwipeLeft, onSwipeRight })
 *     <main {...swipe}>…</main>
 *
 * Decisões de projeto:
 * - A regra de "o que conta como swipe" fica em `resolveSwipe` (pura/testável);
 *   aqui só capturamos início e fim do gesto.
 * - Não chamamos `preventDefault` em nenhum momento, então o scroll vertical e
 *   os toques/cliques normais continuam funcionando; só navegamos quando o
 *   gesto é claramente um swipe horizontal.
 * - Gestos iniciados dentro de um elemento marcado `data-no-swipe` (ex.: um
 *   carrossel horizontal) são ignorados, para não brigar pelo mesmo gesto.
 */
export function useHorizontalSwipe({
  onSwipeLeft,
  onSwipeRight,
  thresholds = DEFAULT_SWIPE_THRESHOLDS,
}: UseHorizontalSwipeOptions): SwipeHandlers {
  const startRef = useRef<SwipeStart | null>(null)

  const onPointerDown = useCallback((event: ReactPointerEvent) => {
    // Só gestos de toque disparam a navegação por swipe; mouse e caneta ficam
    // de fora para não trocar de aba ao arrastar com o cursor.
    if (event.pointerType === 'mouse') {
      startRef.current = null
      return
    }

    // Respeita áreas que gerenciam o próprio gesto horizontal.
    const target = event.target as Element | null
    if (target?.closest('[data-no-swipe]')) {
      startRef.current = null
      return
    }

    startRef.current = { x: event.clientX, y: event.clientY, t: event.timeStamp }
  }, [])

  const onPointerUp = useCallback(
    (event: ReactPointerEvent) => {
      const start = startRef.current
      startRef.current = null
      if (!start) return

      const direction = resolveSwipe(
        {
          dx: event.clientX - start.x,
          dy: event.clientY - start.y,
          dt: event.timeStamp - start.t,
        },
        thresholds,
      )

      if (direction === 'left') onSwipeLeft?.()
      else if (direction === 'right') onSwipeRight?.()
    },
    [onSwipeLeft, onSwipeRight, thresholds],
  )

  const onPointerCancel = useCallback(() => {
    startRef.current = null
  }, [])

  return { onPointerDown, onPointerUp, onPointerCancel }
}
