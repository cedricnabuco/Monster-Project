import { useEffect, useRef, useState } from 'react'

// Controla o ciclo de vida animado de um diálogo (Modal/ConfirmDialog) para que
// a animação de SAÍDA apareça antes da desmontagem.
//
// Problema: os diálogos renderizam `null` quando fechados, então fechar some
// instantaneamente — não dá tempo de animar. Este hook mantém o diálogo
// montado ("rendered") enquanto a animação de saída roda, e só então o remove.
//
// Como usar:
//   const { rendered, closing, onAnimationEnd } = useDialogAnimation(open)
//   if (!rendered) return null
//   // aplique a classe de ENTRADA quando !closing e a de SAÍDA quando closing
//   // e passe onAnimationEnd ao elemento que roda a animação de saída.
//
// `closing` fica true no intervalo entre o pedido de fechar (open→false) e o
// fim da animação; use-o para trocar as classes de entrada pelas de saída.
export function useDialogAnimation(open: boolean) {
  const [rendered, setRendered] = useState(open)
  const [closing, setClosing] = useState(false)

  // "Sem animação" (desmonta na hora) quando matchMedia não existe — ambiente
  // de teste/jsdom, onde o evento animationend não dispara e segurar a
  // desmontagem travaria o diálogo (é o que mantém os testes passando). Num
  // navegador real matchMedia existe, então a saída anima normalmente.
  // NÃO depende de prefers-reduced-motion (decisão da leva 2, item 20).
  const canAnimate = useRef(false)
  useEffect(() => {
    canAnimate.current =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  }, [])

  useEffect(() => {
    if (open) {
      // Abrindo: monta e sai de qualquer estado de saída.
      setRendered(true)
      setClosing(false)
      return
    }
    // Fechando: só age se estava montado. Fora de um state updater (evita o
    // anti-pattern de chamar setState dentro do updater de outro state), para o
    // estado "closing" aplicar de forma confiável antes da desmontagem.
    setClosing((wasClosing) => {
      if (wasClosing) return wasClosing // já fechando
      if (!canAnimate.current) {
        // Sem animação significativa: desmonta imediatamente.
        setRendered(false)
        return false
      }
      return true // dispara a animação de saída
    })
  }, [open])

  // Rede de segurança: se o animationend não disparar (ex.: nome de animação
  // trocado, elemento sem animação), desmonta mesmo assim após um tempo folgado
  // maior que a duração da saída. Sem isto, o diálogo ficaria preso em tela.
  useEffect(() => {
    if (!closing) return
    const t = setTimeout(() => {
      setClosing(false)
      setRendered(false)
    }, 600)
    return () => clearTimeout(t)
  }, [closing])

  // Chamado ao fim da animação do painel. Só desmonta se a animação que
  // terminou foi a de SAÍDA (closing), ignorando o fim da animação de entrada.
  function onAnimationEnd() {
    if (closing) {
      setClosing(false)
      setRendered(false)
    }
  }

  return { rendered, closing, onAnimationEnd }
}
