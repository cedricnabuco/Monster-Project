import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { computeTargetSize } from './imageResize'

// ---------------------------------------------------------------------------
// Property 1 (design): o redimensionamento respeita o limite do maior lado,
// mantém lados >= 1, nunca amplia e preserva a razão de aspecto (dentro da
// folga de arredondamento do Math.round / clamp em 1).
//
// Validates: Requirements 1.3
// ---------------------------------------------------------------------------

const dim = fc.integer({ min: 1, max: 10000 })

describe('computeTargetSize — Property 1', () => {
  it('respeita o limite, mantém >= 1, não amplia e preserva a razão', () => {
    fc.assert(
      fc.property(dim, dim, dim, (w, h, maxEdge) => {
        const { width, height } = computeTargetSize(w, h, maxEdge)

        // Maior lado dentro do limite.
        expect(Math.max(width, height)).toBeLessThanOrEqual(maxEdge)

        // Lados sempre inteiros positivos.
        expect(width).toBeGreaterThanOrEqual(1)
        expect(height).toBeGreaterThanOrEqual(1)
        expect(Number.isInteger(width)).toBe(true)
        expect(Number.isInteger(height)).toBe(true)

        // Nunca amplia.
        expect(width).toBeLessThanOrEqual(w)
        expect(height).toBeLessThanOrEqual(h)

        // Razão de aspecto preservada: compara w/h com width/height via
        // produto cruzado. A tolerância cobre o erro do Math.round em cada
        // lado (até ~0.5 px por lado) e o clamp em 1. O resíduo de |w*height -
        // h*width| cresce linearmente com a escala, então a folga é
        // proporcional a (w + h) mais uma margem fixa para o clamp.
        const cross = Math.abs(w * height - h * width)
        const tolerance = (w + h) + Math.max(w, h)
        expect(cross).toBeLessThanOrEqual(tolerance)
      }),
      { numRuns: 300 },
    )
  })

  it('não amplia quando a imagem já cabe no limite', () => {
    fc.assert(
      fc.property(dim, dim, dim, (w, h, extra) => {
        const maxEdge = Math.max(w, h) + extra // garante max(w, h) <= maxEdge
        expect(computeTargetSize(w, h, maxEdge)).toEqual({ width: w, height: h })
      }),
      { numRuns: 300 },
    )
  })
})
