// Lógica pura de decisão de um gesto de swipe horizontal.
//
// A detecção de gestos (eventos de ponteiro/touch no DOM) vive no hook
// `useHorizontalSwipe`; aqui fica só a regra de decisão, sem dependência de
// DOM, para ser testada de forma determinística.

export type SwipeDirection = 'left' | 'right'

/** Deslocamento total de um gesto, da posição inicial à final. */
export interface SwipeDelta {
  /** Deslocamento horizontal em px (final - inicial). Positivo = para a direita. */
  dx: number
  /** Deslocamento vertical em px (final - inicial). Positivo = para baixo. */
  dy: number
  /** Duração do gesto em ms (fim - início). */
  dt: number
}

/** Parâmetros que definem o que conta como um swipe horizontal deliberado. */
export interface SwipeThresholds {
  /** Distância horizontal mínima (px) para o gesto contar como swipe. */
  minDistance: number
  /**
   * Quão dominante o eixo horizontal deve ser sobre o vertical. O swipe só
   * dispara quando |dx| >= horizontalRatio * |dy|. Valores > 1 exigem que o
   * movimento seja claramente mais horizontal que vertical, evitando roubar
   * o scroll vertical em diagonais ambíguas.
   */
  horizontalRatio: number
  /**
   * Duração máxima (ms) do gesto. Arrastos mais lentos que isso são tratados
   * como manipulação de conteúdo, não como swipe de navegação.
   */
  maxDuration: number
}

/** Limiares padrão de swipe, afinados para a navegação por abas no mobile. */
export const DEFAULT_SWIPE_THRESHOLDS: SwipeThresholds = {
  minDistance: 50,
  horizontalRatio: 1.5,
  maxDuration: 600,
}

/**
 * Decide se um gesto é um swipe horizontal deliberado e, em caso afirmativo,
 * em que direção. Retorna `null` quando o gesto deve ser ignorado (scroll
 * vertical, toque curto, arrasto lento ou diagonal ambígua).
 *
 * - `'left'`  = dedo arrastado para a esquerda (dx < 0): avançar à próxima aba.
 * - `'right'` = dedo arrastado para a direita (dx > 0): voltar à aba anterior.
 */
export function resolveSwipe(
  delta: SwipeDelta,
  thresholds: SwipeThresholds = DEFAULT_SWIPE_THRESHOLDS,
): SwipeDirection | null {
  const { dx, dy, dt } = delta
  const { minDistance, horizontalRatio, maxDuration } = thresholds

  // Gesto lento demais: provavelmente manipulação de conteúdo, não navegação.
  if (dt > maxDuration) return null

  const absX = Math.abs(dx)
  const absY = Math.abs(dy)

  // Distância horizontal insuficiente.
  if (absX < minDistance) return null

  // O eixo horizontal precisa dominar o vertical para não roubar scroll.
  if (absX < horizontalRatio * absY) return null

  return dx < 0 ? 'left' : 'right'
}
