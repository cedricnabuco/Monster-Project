import {
  useCallback,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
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

/** Props para espalhar no elemento que recebe o swipe (ex.: `<main>`). */
export interface SwipeHandlers {
  onPointerDown: (event: ReactPointerEvent) => void
  onPointerMove: (event: ReactPointerEvent) => void
  onPointerUp: (event: ReactPointerEvent) => void
  onPointerCancel: (event: ReactPointerEvent) => void
  style: CSSProperties
}

interface SwipeState {
  x: number
  y: number
  t: number
  /** Última posição observada durante o gesto (atualizada no pointermove). */
  lastX: number
  lastY: number
  lastT: number
}

/**
 * Detecta swipes horizontais via Pointer Events e dispara os callbacks de
 * direção. Retorna props para espalhar no elemento alvo:
 *
 *     const swipe = useHorizontalSwipe({ onSwipeLeft, onSwipeRight })
 *     <main {...swipe}>…</main>
 *
 * Decisões de projeto:
 * - A regra de "o que conta como swipe" fica em `resolveSwipe` (pura/testável).
 * - `touch-action: pan-y` deixa o scroll vertical com o navegador mas reserva o
 *   gesto horizontal para a gente. Sem isso, o navegador assume o arrasto
 *   horizontal e cancela o ponteiro antes do `pointerup`, então o swipe nunca
 *   era reconhecido no mobile.
 * - Acompanhamos a posição no `pointermove` e avaliamos o gesto tanto no
 *   `pointerup` quanto no `pointercancel` (o mobile costuma disparar cancel ao
 *   fim de um pan), usando a última posição conhecida.
 * - Gestos iniciados dentro de um elemento `data-no-swipe` (ex.: carrossel
 *   horizontal) são ignorados.
 */
export function useHorizontalSwipe({
  onSwipeLeft,
  onSwipeRight,
  thresholds = DEFAULT_SWIPE_THRESHOLDS,
}: UseHorizontalSwipeOptions): SwipeHandlers {
  const stateRef = useRef<SwipeState | null>(null)

  const onPointerDown = useCallback((event: ReactPointerEvent) => {
    // Só gestos de toque/caneta disparam a navegação; mouse fica de fora para
    // não trocar de aba ao arrastar com o cursor.
    if (event.pointerType === 'mouse') {
      stateRef.current = null
      return
    }

    // Respeita áreas que gerenciam o próprio gesto horizontal.
    const target = event.target as Element | null
    if (target?.closest('[data-no-swipe]')) {
      stateRef.current = null
      return
    }

    stateRef.current = {
      x: event.clientX,
      y: event.clientY,
      t: event.timeStamp,
      lastX: event.clientX,
      lastY: event.clientY,
      lastT: event.timeStamp,
    }
  }, [])

  const onPointerMove = useCallback((event: ReactPointerEvent) => {
    const state = stateRef.current
    if (!state) return
    state.lastX = event.clientX
    state.lastY = event.clientY
    state.lastT = event.timeStamp
  }, [])

  const finish = useCallback(
    (event: ReactPointerEvent) => {
      const state = stateRef.current
      stateRef.current = null
      if (!state) return

      // Prefere a posição do próprio evento de término; se o navegador não
      // informar deslocamento (ex.: pointercancel com clientX zerado), recorre
      // à última posição observada no pointermove.
      const endX = event.clientX || state.lastX
      const endY = event.clientY || state.lastY
      const endT = event.timeStamp || state.lastT

      const direction = resolveSwipe(
        { dx: endX - state.x, dy: endY - state.y, dt: endT - state.t },
        thresholds,
      )

      if (direction === 'left') onSwipeLeft?.()
      else if (direction === 'right') onSwipeRight?.()
    },
    [onSwipeLeft, onSwipeRight, thresholds],
  )

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
    // pan-y: scroll vertical nativo preservado; gesto horizontal fica conosco.
    style: { touchAction: 'pan-y' },
  }
}
