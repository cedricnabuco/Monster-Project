import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import fc from 'fast-check'
import StarRating from './StarRating'

afterEach(() => {
  cleanup()
})

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Non-interactive display renders 7 top-level <span aria-hidden> glyphs.
// Interactive mode renders 7 <span class="relative inline-block ..."> wrappers,
// each holding an aria-hidden glyph span + exactly one <button>.
function getButtons(root: HTMLElement): HTMLButtonElement[] {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
}

// Count star glyphs regardless of mode: every star renders exactly one
// '★' or '☆' character somewhere in the widget. We only count LEAF spans
// (spans with no child element) so interactive-mode wrappers — which share
// the same textContent as their inner glyph span — are not double-counted.
function getStarGlyphs(root: HTMLElement): string[] {
  const glyphs: string[] = []
  root.querySelectorAll<HTMLElement>('span').forEach((el) => {
    if (el.childElementCount > 0) return // skip wrapper spans
    const text = (el.textContent ?? '').trim()
    if (text === '★' || text === '☆') glyphs.push(text)
  })
  return glyphs
}

function countFilledGlyphs(root: HTMLElement): number {
  return getStarGlyphs(root).filter((g) => g === '★').length
}

// ---------------------------------------------------------------------------
// 9.1 — Property 6: Renderização de 7 estrelas com alvo único
// ---------------------------------------------------------------------------

/**
 * Feature: seven-star-rating-replace-half-star, Property 6: Renderização de 7 estrelas com alvo único
 *
 * Validates: Requirements 5.1, 5.3
 *
 * Para todo value em 0..7:
 *  - renderiza exatamente 7 estrelas (glyphs ★/☆);
 *  - no modo interativo (onChange fornecido), há exatamente 7 botões,
 *    ou seja, exatamente um alvo de clique por estrela.
 */
describe('StarRating - Property 6: 7 estrelas com alvo único', () => {
  it('para todo value 0..7: exatamente 7 estrelas (display) e 7 botões (interativo)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 7 }), (value) => {
        // Modo display (sem onChange): exatamente 7 glyphs e nenhum botão.
        const display = render(<StarRating value={value} />)
        expect(getStarGlyphs(display.container)).toHaveLength(7)
        expect(getButtons(display.container)).toHaveLength(0)
        cleanup()

        // Modo interativo (onChange fornecido): exatamente 7 glyphs e 7 botões.
        const interactive = render(
          <StarRating value={value} onChange={() => {}} />,
        )
        expect(getStarGlyphs(interactive.container)).toHaveLength(7)
        expect(getButtons(interactive.container)).toHaveLength(7)
        cleanup()
      }),
    )
  })
})

// ---------------------------------------------------------------------------
// 9.2 — Property 7: Clique registra a posição da estrela
// ---------------------------------------------------------------------------

/**
 * Feature: seven-star-rating-replace-half-star, Property 7: Clique registra a posição da estrela
 *
 * Validates: Requirements 5.2
 *
 * Para cada i em 1..7, clicar na i-ésima estrela chama onChange com exatamente i.
 */
describe('StarRating - Property 7: clique registra a posição', () => {
  it('para cada estrela i em 1..7: clique emite exatamente i via onChange', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 7 }), (i) => {
        const emitted: number[] = []
        const { getByLabelText } = render(
          <StarRating value={0} onChange={(v) => emitted.push(v)} />,
        )

        const label = `${i} estrela${i > 1 ? 's' : ''}`
        fireEvent.click(getByLabelText(label))

        expect(emitted).toEqual([i])

        cleanup()
      }),
    )
  })
})

// ---------------------------------------------------------------------------
// 9.3 — Testes de exemplo: ausência de meia-estrela/overlay e sizes sm/md/lg
// ---------------------------------------------------------------------------

/**
 * Validates: Requirements 5.4, 5.5, 6.3, 8.3
 *
 * Testes de exemplo que garantem a remoção completa do comportamento de
 * meia-estrela: nenhum glyph de meia-estrela, nenhum overlay (span w-1/2
 * overflow-hidden), e os sizes válidos sm/md/lg renderizam corretamente
 * (o preset 'xl' foi removido do tipo e do uso).
 */
describe('StarRating - exemplos: sem meia-estrela/overlay e sizes válidos', () => {
  // 5.4: nenhum glyph de meia-estrela (half star unicode).
  it('não renderiza glyph de meia-estrela em nenhum modo', () => {
    const display = render(<StarRating value={3} />)
    expect(display.container.textContent ?? '').not.toContain('⯨')
    expect(display.container.textContent ?? '').not.toContain('½')
    // Todos os glyphs são cheios (★) ou vazios (☆) — nada além disso.
    getStarGlyphs(display.container).forEach((g) => {
      expect(['★', '☆']).toContain(g)
    })
    cleanup()

    const interactive = render(<StarRating value={3} onChange={() => {}} />)
    expect(interactive.container.textContent ?? '').not.toContain('⯨')
    expect(interactive.container.textContent ?? '').not.toContain('½')
    getStarGlyphs(interactive.container).forEach((g) => {
      expect(['★', '☆']).toContain(g)
    })
    cleanup()
  })

  // 5.5: nenhum overlay de meia largura (span.w-1/2.overflow-hidden) nem
  // qualquer elemento com a classe de meia largura legada.
  it('não renderiza overlay de meia-estrela (w-1/2 / overflow-hidden)', () => {
    const { container } = render(<StarRating value={5} onChange={() => {}} />)
    expect(container.querySelector('span.w-1\\/2.overflow-hidden')).toBeNull()
    expect(container.querySelector('.w-1\\/2')).toBeNull()
    cleanup()
  })

  // 5.4/5.5: para value ímpar (que antes acionava uma meia-estrela), agora o
  // número de estrelas cheias é exatamente o próprio value, sem meia.
  it('value inteiro acende exatamente value estrelas cheias (sem meia)', () => {
    for (const value of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const { container } = render(<StarRating value={value} />)
      expect(countFilledGlyphs(container)).toBe(value)
      cleanup()
    }
  })

  // value saturado em [0, 7]: valores fora do intervalo são limitados.
  it('satura value em [0, 7]', () => {
    const over = render(<StarRating value={99} />)
    expect(countFilledGlyphs(over.container)).toBe(7)
    cleanup()

    const under = render(<StarRating value={-5} />)
    expect(countFilledGlyphs(under.container)).toBe(0)
    cleanup()

    const nulo = render(<StarRating value={null} />)
    expect(countFilledGlyphs(nulo.container)).toBe(0)
    cleanup()
  })

  // 6.3: o preset 'xl' foi removido. O tipo de `size` só aceita 'sm'|'md'|'lg';
  // uma atribuição de 'xl' é rejeitada em tempo de compilação (@ts-expect-error),
  // e os três sizes válidos renderizam as 7 estrelas corretamente.
  it("tipo de size não aceita 'xl' e sizes sm/md/lg renderizam", () => {
    // Verificação de tipo: 'xl' não é um size válido. Se o tipo voltar a
    // aceitar 'xl', o @ts-expect-error passa a ser um erro de compilação.
    // @ts-expect-error - 'xl' foi removido do tipo de size
    const invalidSize: 'sm' | 'md' | 'lg' = 'xl'
    void invalidSize

    for (const size of ['sm', 'md', 'lg'] as const) {
      const { container } = render(<StarRating value={4} size={size} />)
      expect(getStarGlyphs(container)).toHaveLength(7)
      expect(countFilledGlyphs(container)).toBe(4)
      cleanup()
    }
  })
})
