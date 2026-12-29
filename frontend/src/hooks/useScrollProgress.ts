import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'

// Animação AMARRADA AO SCROLL (scroll-linked, leva 2 etapa 3). O progresso da
// animação (0→1) vem da POSIÇÃO do elemento na tela, não do tempo:
//   - 0   quando o topo do elemento está na borda de baixo do viewport;
//   - 1   quando o topo do elemento chega ao MEIO do viewport;
//   - acima do meio (rumo ao topo) fica estável em 1 (opção X): só reverte
//     quando o usuário rola de volta para baixo, e aí a reversão fica visível.
//
// Como usar:
//   const [ref, p] = useScrollProgress<HTMLDivElement>()
//   <div ref={ref} style={revealStyle(p)} />
//
// Teto de velocidade (sem mínimo): não aplicamos o progresso-alvo bruto a cada
// scroll; perseguimos o alvo com interpolação linear (lerp) por frame. Rolar
// muito rápido não "estoura" a animação — ela alcança o alvo suavemente (fica
// lisa). Rolar devagar deixa a animação andar devagar junto, sem piso.
//
// Performance: UM único listener de scroll/resize e UM rAF para todos os
// elementos registrados (ver registry abaixo), em vez de um por hook. Cada
// elemento só lê o próprio getBoundingClientRect dentro do frame. Para grades
// com muitos itens (heatmap), anime o CONTÊINER (um hook) e distribua o
// progresso às células, em vez de registrar centenas de elementos.
//
// Ambiente de teste (jsdom, sem layout real / sem rAF confiável): retorna 1
// (tudo visível) para os testes continuarem enxergando o conteúdo.

// Fator de suavização por frame (0..1). Menor = mais amortecido (teto de
// velocidade mais baixo). ~0.14 dá um "liso" perceptível sem parecer arrastado.
const SMOOTHING = 0.14
// Abaixo desta diferença consideramos que já chegou ao alvo (encaixa e para).
const EPSILON = 0.002

function isTestEnv(): boolean {
  return (
    typeof window === 'undefined' ||
    typeof window.requestAnimationFrame !== 'function'
  )
}

// Progresso-alvo cru a partir da posição: topo do elemento vs. viewport.
// start = borda de baixo (innerHeight) → 0; end = meio (innerHeight/2) → 1.
function targetFromRect(rect: DOMRect, viewportH: number): number {
  const start = viewportH
  const end = viewportH / 2
  const top = rect.top
  if (top >= start) return 0
  if (top <= end) return 1
  return (start - top) / (start - end)
}

// --- Registry compartilhado: um listener e um rAF para todos os elementos. ---
interface Entry {
  el: HTMLElement
  current: number
  target: number
  notify: (value: number) => void
}

const entries = new Set<Entry>()
let rafId: number | null = null
let listening = false

function measureAll() {
  const vh = window.innerHeight
  for (const e of entries) {
    e.target = targetFromRect(e.el.getBoundingClientRect(), vh)
  }
  ensureRaf()
}

function tick() {
  rafId = null
  let needsMore = false
  for (const e of entries) {
    const diff = e.target - e.current
    if (Math.abs(diff) < EPSILON) {
      if (e.current !== e.target) {
        e.current = e.target
        e.notify(e.current)
      }
      continue
    }
    e.current += diff * SMOOTHING
    e.notify(e.current)
    needsMore = true
  }
  if (needsMore) ensureRaf()
}

function ensureRaf() {
  if (rafId == null) rafId = window.requestAnimationFrame(tick)
}

function startListening() {
  if (listening) return
  listening = true
  window.addEventListener('scroll', measureAll, { passive: true })
  window.addEventListener('resize', measureAll)
}

function stopListening() {
  if (!listening || entries.size > 0) return
  listening = false
  window.removeEventListener('scroll', measureAll)
  window.removeEventListener('resize', measureAll)
  if (rafId != null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
}

export function useScrollProgress<T extends HTMLElement = HTMLElement>(): [
  RefObject<T>,
  number,
] {
  const ref = useRef<T>(null)
  const [progress, setProgress] = useState(() => (isTestEnv() ? 1 : 0))

  useEffect(() => {
    const el = ref.current
    if (!el || isTestEnv()) return

    const entry: Entry = {
      el,
      current: 0,
      target: 0,
      notify: setProgress,
    }
    entries.add(entry)
    startListening()
    // Mede já na montagem para posicionar corretamente itens já visíveis.
    measureAll()

    return () => {
      entries.delete(entry)
      stopListening()
    }
  }, [])

  return [ref, progress]
}

// Estilo de "revelar subindo" em função do progresso (0→1): fade + sobe.
export function revealStyle(p: number): CSSProperties {
  return {
    opacity: p,
    transform: `translateY(${(1 - p) * 10}px)`,
    willChange: 'opacity, transform',
  }
}

// Estilo de "revelar com escala" para células do heatmap (parte menor).
export function revealScaleStyle(p: number): CSSProperties {
  return {
    opacity: p,
    transform: `scale(${0.4 + p * 0.6})`,
    willChange: 'opacity, transform',
  }
}
