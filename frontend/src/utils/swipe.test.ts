import { describe, expect, it } from 'vitest'
import { DEFAULT_SWIPE_THRESHOLDS, resolveSwipe, type SwipeDelta } from './swipe'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function delta(overrides: Partial<SwipeDelta> = {}): SwipeDelta {
  return { dx: 0, dy: 0, dt: 100, ...overrides }
}

const { minDistance, horizontalRatio, maxDuration } = DEFAULT_SWIPE_THRESHOLDS

// ---------------------------------------------------------------------------
// resolveSwipe — direção e limiares
// ---------------------------------------------------------------------------

describe('resolveSwipe', () => {
  it('reconhece swipe para a esquerda quando o horizontal domina e passa do limiar', () => {
    expect(resolveSwipe(delta({ dx: -(minDistance + 20), dy: 5 }))).toBe('left')
  })

  it('reconhece swipe para a direita quando o horizontal domina e passa do limiar', () => {
    expect(resolveSwipe(delta({ dx: minDistance + 20, dy: 5 }))).toBe('right')
  })

  it('ignora gesto vertical dominante (scroll)', () => {
    // dx passa do limiar de distância, mas dy domina: não é navegação.
    expect(resolveSwipe(delta({ dx: minDistance + 10, dy: 300 }))).toBeNull()
  })

  it('ignora gesto horizontal abaixo do limiar de distância', () => {
    expect(resolveSwipe(delta({ dx: minDistance - 1, dy: 0 }))).toBeNull()
    expect(resolveSwipe(delta({ dx: -(minDistance - 1), dy: 0 }))).toBeNull()
  })

  it('ignora gesto lento que ultrapassa o teto de tempo', () => {
    expect(
      resolveSwipe(delta({ dx: minDistance + 100, dy: 0, dt: maxDuration + 1 })),
    ).toBeNull()
  })

  it('ignora diagonal ambígua onde o horizontal não domina o suficiente', () => {
    // dx acima do limiar, mas dy grande o bastante para violar a razão.
    const dx = minDistance + 10
    const dy = dx // razão 1:1, abaixo da exigência de horizontalRatio (1.5)
    expect(horizontalRatio).toBeGreaterThan(1)
    expect(resolveSwipe(delta({ dx, dy }))).toBeNull()
  })

  it('aceita diagonal leve desde que o horizontal domine pela razão exigida', () => {
    const dx = minDistance + 40
    const dy = Math.floor(dx / horizontalRatio) - 1 // garante absX >= ratio*absY
    expect(resolveSwipe(delta({ dx, dy }))).toBe('right')
    expect(resolveSwipe(delta({ dx: -dx, dy }))).toBe('left')
  })

  it('respeita limiares customizados', () => {
    const thresholds = { minDistance: 10, horizontalRatio: 1, maxDuration: 1000 }
    expect(resolveSwipe(delta({ dx: 12, dy: 11 }), thresholds)).toBe('right')
    expect(resolveSwipe(delta({ dx: 9, dy: 0 }), thresholds)).toBeNull()
  })
})
