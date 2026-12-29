import type { ElementType, ReactNode } from 'react'
import { useScrollProgress, revealStyle } from '../hooks/useScrollProgress'

interface RevealOnScrollProps {
  children: ReactNode
  // Elemento a renderizar (default: div). Use 'li' dentro de listas, etc.
  as?: ElementType
  className?: string
}

// Envolve qualquer conteúdo com a animação de entrada AMARRADA AO SCROLL: o
// bloco revela (fade + sobe) conforme sobe da borda de baixo até o meio da tela
// e reverte ao rolar de volta. Centraliza o par ref+estilo do useScrollProgress
// para não repetir em cada ponto de uso (cards dos Stats, registros do Diário).
//
// Observação: aplica `style` no elemento, então evite passar um `style` próprio
// por aqui — se precisar, componha num wrapper interno.
export default function RevealOnScroll({
  children,
  as: Tag = 'div',
  className,
}: RevealOnScrollProps) {
  const [ref, progress] = useScrollProgress<HTMLElement>()
  return (
    <Tag ref={ref} className={className} style={revealStyle(progress)}>
      {children}
    </Tag>
  )
}
