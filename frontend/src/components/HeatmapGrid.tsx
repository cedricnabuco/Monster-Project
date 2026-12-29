import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { HeatmapCell, StatPeriod } from '../types'
import { useScrollProgress } from '../hooks/useScrollProgress'

// Animação de entrada do heatmap (item 1.5), amarrada ao SCROLL (scroll-linked).
// O progresso (0→1) vem da posição da grade na tela; conforme ela sobe da borda
// de baixo até o meio, as células revelam em cascata e revertem ao rolar de
// volta. Para não registrar centenas de elementos no scroll, observamos só o
// CONTÊINER (um hook) e DISTRIBUÍMOS o progresso às células com um pequeno
// offset por índice — mantendo a cascata ligada ao scroll.
// IMPORTANTE: o tamanho das células é calculado em JS via ResizeObserver; por
// isso NÃO animamos layout (width/height/posição), só opacidade+escala.

// Quanto do progresso total cada célula "atrasa" no máximo, criando a cascata.
// Em p=0 nada visível; a última célula só completa quando o progresso do
// contêiner passa deste ponto. 0.4 = as células terminam de entrar ao longo dos
// primeiros 60% do avanço; o resto do caminho mantém tudo visível.
const CELL_CASCADE_SPREAD = 0.4

// Progresso individual de uma célula dado o progresso do contêiner e a fração
// posicional da célula (0 = primeira, 1 = última). A célula só começa a revelar
// depois do seu offset e satura em 1. Resultado em 0..1.
function cellProgress(containerP: number, frac: number): number {
  const offset = frac * CELL_CASCADE_SPREAD
  const span = 1 - CELL_CASCADE_SPREAD
  if (span <= 0) return containerP >= offset ? 1 : 0
  const v = (containerP - offset) / span
  return v <= 0 ? 0 : v >= 1 ? 1 : v
}

// Estilo da célula a partir do seu progresso: fade + escala (parte menor).
function cellStyleFor(p: number) {
  return {
    opacity: p,
    transform: `scale(${0.4 + p * 0.6})`,
  }
}

interface HeatmapGridProps {
  cells: HeatmapCell[]
  period: StatPeriod
}

// Quantos dias cada período cobre (espelha a janela do backend). 'all' usa a
// amplitude real dos dados.
const PERIOD_DAYS: Record<Exclude<StatPeriod, 'all'>, number> = {
  week: 7,
  month: 30,
  '90d': 90,
  '180d': 180,
  year: 365,
}

const ACCENT = '#39FF14'

// Teto de tamanho do quadrado (px) para não ficar gigante quando há poucas
// colunas (ex.: "Semana" tem 1–2 colunas). Abaixo disso, o quadrado é
// calculado para preencher a largura do card.
const MAX_CELL = 40
// Fração do lado usada como gap entre quadrados.
const GAP_RATIO = 0.18

// Quatro degraus de intensidade derivados do verde de acento (opacidade
// crescente sobre o fundo escuro). 0 consumos usa o "vazio".
const EMPTY = '#1a1a1a'
function intensityColor(count: number, max: number): string {
  if (count <= 0) return EMPTY
  if (max <= 0) return EMPTY
  const ratio = count / max
  // 4 buckets: ~0.25, 0.5, 0.75, 1.0 de opacidade.
  const opacity = ratio <= 0.25 ? 0.3 : ratio <= 0.5 ? 0.5 : ratio <= 0.75 ? 0.75 : 1
  return hexWithOpacity(ACCENT, opacity)
}

function hexWithOpacity(hex: string, opacity: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${opacity})`
}

function isoDay(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

// Monta a lista contínua de dias da janela (preenchendo lacunas com 0) para a
// grade estilo GitHub. Para 'all', usa do dia mais antigo com dado até hoje.
function buildDays(cells: HeatmapCell[], period: StatPeriod): HeatmapCell[] {
  const counts = new Map(cells.map((c) => [c.day, c.count]))
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  let start: Date
  if (period === 'all') {
    if (cells.length === 0) return []
    const earliest = cells.reduce(
      (min, c) => (c.day < min ? c.day : min),
      cells[0].day,
    )
    start = new Date(earliest + 'T00:00:00')
  } else {
    start = new Date(today)
    start.setDate(start.getDate() - (PERIOD_DAYS[period] - 1))
  }

  const days: HeatmapCell[] = []
  for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    const key = isoDay(d)
    days.push({ day: key, count: counts.get(key) ?? 0 })
  }
  return days
}

// Períodos curtos usam uma faixa horizontal de dias (preenche a largura e cresce
// no horizontal); os longos usam a grade estilo GitHub (coluna = semana).
const STRIP_PERIODS: ReadonlySet<StatPeriod> = new Set<StatPeriod>(['week', 'month'])

// Mapa de calor de consumo por dia. Segue o período global:
// - week/month: faixa horizontal de dias (quadrados lado a lado, com wrap),
//   para espalhar na largura em vez de virar poucos quadradões.
// - 90d+ e all: grade estilo GitHub (coluna = semana seg→dom).
export default function HeatmapGrid({ cells, period }: HeatmapGridProps) {
  const days = buildDays(cells, period)
  if (days.length === 0) {
    return <p className="text-sm text-monster-muted">Sem dados ainda.</p>
  }

  const max = days.reduce((m, c) => Math.max(m, c.count), 0)

  if (STRIP_PERIODS.has(period)) {
    return <HeatmapStrip days={days} max={max} />
  }

  // Agrupa em colunas por semana (segunda como início). A primeira coluna pode
  // começar "no meio" da semana, então preenchemos com espaços vazios no topo.
  const columns: (HeatmapCell | null)[][] = []
  let current: (HeatmapCell | null)[] = []
  const firstDow = (new Date(days[0].day + 'T00:00:00').getDay() + 6) % 7 // seg=0
  for (let i = 0; i < firstDow; i++) current.push(null)
  for (const d of days) {
    current.push(d)
    if (current.length === 7) {
      columns.push(current)
      current = []
    }
  }
  if (current.length > 0) {
    while (current.length < 7) current.push(null)
    columns.push(current)
  }

  return <HeatmapColumns columns={columns} max={max} />
}

// Faixa horizontal para janelas curtas: os dias ficam lado a lado numa única
// linha (ou poucas, com wrap), dimensionados para preencher a largura do card.
// Assim "Semana" vira 7 quadrados espalhados e "Mês" uma faixa de ~30, em vez
// de poucos quadradões.
function HeatmapStrip({ days, max }: { days: HeatmapCell[]; max: number }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const width = useMeasuredWidth(containerRef)
  // Scroll-linked: progresso da faixa pela posição na tela.
  const [revealRef, progress] = useScrollProgress<HTMLDivElement>()
  const n = days.length

  // Quantos quadrados cabem por linha preenchendo a largura: resolvemos o maior
  // `size` (≤ MAX_CELL) tal que ⌈n/linhas⌉ colunas caibam. Começamos com 1
  // linha e aumentamos até o quadrado não passar do teto.
  let rows = 1
  let size = MAX_CELL
  if (width > 0) {
    // Para `r` linhas, colunas = ceil(n/r); size = largura / (cols + gaps).
    // Escolhe o menor nº de linhas cujo size resultante caiba no teto.
    for (let r = 1; r <= n; r++) {
      const cols = Math.ceil(n / r)
      const denom = cols + (cols - 1) * GAP_RATIO
      const s = Math.floor(width / denom)
      if (s <= MAX_CELL) {
        rows = r
        size = Math.max(4, s)
        break
      }
      rows = r
      size = Math.max(4, Math.min(MAX_CELL, s))
    }
  }
  const gap = Math.max(2, Math.round(size * GAP_RATIO))
  const perRow = Math.ceil(n / rows)

  return (
    <div ref={revealRef} className="w-full overflow-hidden">
      <div
        ref={containerRef}
        className="grid"
        style={{
          gap,
          gridTemplateColumns: `repeat(${perRow}, ${size}px)`,
          justifyContent: 'start',
        }}
      >
        {days.map((cell, i) => {
          const p = cellProgress(progress, n > 1 ? i / (n - 1) : 0)
          return (
            <div
              key={cell.day}
              className="rounded-sm"
              style={{
                width: size,
                height: size,
                backgroundColor: intensityColor(cell.count, max),
                ...cellStyleFor(p),
              }}
              title={`${cell.day}: ${cell.count} consumo(s)`}
            />
          )
        })}
      </div>
    </div>
  )
}

// Mede a largura de um elemento, reagindo a resize via ResizeObserver.
function useMeasuredWidth(ref: React.RefObject<HTMLElement>): number {
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    if (ref.current) setWidth(ref.current.clientWidth)
  }, [ref])

  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) setWidth(entry.contentRect.width)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])

  return width
}

// Renderiza as colunas dimensionando cada quadrado para preencher a largura
// medida do card: lado = (largura − gaps) / nº de colunas, limitado a MAX_CELL.
// Reage a mudanças de largura (resize/rotação) via ResizeObserver.
function HeatmapColumns({
  columns,
  max,
}: {
  columns: (HeatmapCell | null)[][]
  max: number
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const width = useMeasuredWidth(containerRef)
  // Scroll-linked: progresso da grade pela posição na tela.
  const [revealRef, progress] = useScrollProgress<HTMLDivElement>()

  const cols = columns.length
  // Total de posições (colunas × 7) para derivar a fração posicional de cada
  // célula na cascata (esquerda→direita, topo→base).
  const totalSlots = Math.max(1, cols * 7 - 1)
  // Resolve o lado do quadrado para preencher a largura. gap = GAP_RATIO * lado,
  // então: width = cols*lado + (cols-1)*gap = lado*(cols + (cols-1)*GAP_RATIO).
  // Com width ainda não medida (0), usa um fallback razoável.
  const denom = cols + (cols - 1) * GAP_RATIO
  const rawSize = width > 0 && denom > 0 ? width / denom : MAX_CELL
  const size = Math.max(4, Math.min(MAX_CELL, Math.floor(rawSize)))
  const gap = Math.max(2, Math.round(size * GAP_RATIO))
  const cellStyle = { width: size, height: size }

  return (
    <div ref={revealRef} className="w-full overflow-hidden">
      <div ref={containerRef} className="flex" style={{ gap }}>
        {columns.map((week, wi) => (
          <div key={wi} className="flex flex-col" style={{ gap }}>
            {week.map((cell, di) =>
              cell ? (
                <div
                  key={cell.day}
                  className="rounded-sm"
                  style={{
                    ...cellStyle,
                    backgroundColor: intensityColor(cell.count, max),
                    ...cellStyleFor(cellProgress(progress, (wi * 7 + di) / totalSlots)),
                  }}
                  title={`${cell.day}: ${cell.count} consumo(s)`}
                />
              ) : (
                <div key={`empty-${wi}-${di}`} style={cellStyle} />
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
