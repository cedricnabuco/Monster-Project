import { useLayoutEffect, useRef } from 'react'

// Animação de reordenação de lista pela técnica FLIP (First, Last, Invert,
// Play), sem biblioteca (item 2.3). Quando os itens trocam de posição (ex.: ao
// mudar o critério/período do Ranking), eles DESLIZAM suavemente para o novo
// lugar em vez de pular.
//
// Como funciona:
//   First  — na renderização anterior guardamos a posição (top/left) de cada
//            item, indexada por uma key estável.
//   Last   — após o DOM refletir a nova ordem, medimos a nova posição.
//   Invert — aplicamos um transform que coloca o item de volta VISUALMENTE na
//            posição antiga (delta = antigo - novo), sem transição.
//   Play   — no quadro seguinte, zeramos o transform COM transição, e o
//            navegador anima o item da posição antiga até a nova.
//
// Uso:
//   const register = useFlipReorder(orderedKeys)
//   items.map(it => <li key={it.id} ref={register(it.id)}>…</li>)
// `orderedKeys` é a lista de keys na ordem atual; mudar essa ordem dispara a
// animação. `register(key)` devolve uma ref callback para o elemento do item.
//
// Respeita prefers-reduced-motion: se o usuário pede menos movimento, não anima
// (os itens simplesmente aparecem já na posição nova).

type RefCallback = (el: HTMLElement | null) => void

// Duração/curva do "play". Mantidas em sincronia conceitual com os tokens de
// index.css (--anim-base/--ease-out); como aqui setamos transition via JS,
// repetimos os valores.
const FLIP_MS = 240
const FLIP_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function useFlipReorder(orderedKeys: readonly string[]) {
  // Elementos atuais por key.
  const elements = useRef(new Map<string, HTMLElement>())
  // Posições medidas na última renderização, por key.
  const prevRects = useRef(new Map<string, DOMRect>())

  const register = (key: string): RefCallback => {
    return (el: HTMLElement | null) => {
      if (el) elements.current.set(key, el)
      else elements.current.delete(key)
    }
  }

  useLayoutEffect(() => {
    const els = elements.current
    const prev = prevRects.current
    const reduce = prefersReducedMotion()

    // Last: mede as posições novas.
    const newRects = new Map<string, DOMRect>()
    for (const key of orderedKeys) {
      const el = els.get(key)
      if (el) newRects.set(key, el.getBoundingClientRect())
    }

    if (!reduce && prev.size > 0) {
      for (const key of orderedKeys) {
        const el = els.get(key)
        const oldRect = prev.get(key)
        const newRect = newRects.get(key)
        if (!el || !oldRect || !newRect) continue

        const dx = oldRect.left - newRect.left
        const dy = oldRect.top - newRect.top
        // Só anima quem realmente se moveu (evita trabalho à toa).
        if (dx === 0 && dy === 0) continue

        // Invert: joga o item de volta à posição antiga, sem transição.
        el.style.transition = 'none'
        el.style.transform = `translate(${dx}px, ${dy}px)`
      }

      // Play: no próximo quadro, anima de volta a zero.
      requestAnimationFrame(() => {
        for (const key of orderedKeys) {
          const el = els.get(key)
          if (!el) continue
          if (el.style.transform === '') continue
          el.style.transition = `transform ${FLIP_MS}ms ${FLIP_EASE}`
          el.style.transform = ''
        }
      })
    }

    // Guarda as posições novas como "antigas" para a próxima reordenação.
    prevRects.current = newRects
  }, [orderedKeys])

  return register
}
