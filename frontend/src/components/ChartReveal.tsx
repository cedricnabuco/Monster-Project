import type { ReactNode } from 'react'
import { useScrollProgress } from '../hooks/useScrollProgress'

interface ChartRevealProps {
  // Recebe o progresso de scroll (0→1) do gráfico. Multiplique os VALORES dos
  // dados por ele para as barras crescerem/encolherem junto com o scroll.
  children: (progress: number) => ReactNode
  className?: string
}

// Barras de gráfico AMARRADAS AO SCROLL (igual às barras de conquista): o
// progresso (0→1) vem da posição do gráfico na tela (useScrollProgress). Em vez
// de usar a animação nativa do Recharts (que roda sozinha por tempo ao montar),
// o consumidor multiplica os valores dos dados pelo progresso — então as barras
// sobem conforme você rola e revertem ao voltar, seguindo o dedo.
export default function ChartReveal({ children, className }: ChartRevealProps) {
  const [ref, progress] = useScrollProgress<HTMLDivElement>()
  return (
    <div ref={ref} className={className}>
      {children(progress)}
    </div>
  )
}
