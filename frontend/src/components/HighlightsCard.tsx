import type { PeriodHighlights } from '../types'
import { ColorDot } from './ColorDot'

interface HighlightsCardProps {
  highlights: PeriodHighlights
}

// Formata um dia ISO (YYYY-MM-DD) como dd/MM, parseando como meia-noite local
// (sem 'Z') para o rótulo bater com o dia local que o backend enviou.
function formatDay(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}`
}

interface LineProps {
  label: string
  children: React.ReactNode
}

function HighlightLine({ label, children }: LineProps) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5">
      <span className="text-sm text-monster-muted">{label}</span>
      <span className="flex items-center gap-1.5 text-right text-sm font-medium">
        {children}
      </span>
    </div>
  )
}

// Card de destaques narrativo do período (Onda 4). Monta dinamicamente: as três
// primeiras linhas aparecem sempre; dia de pico, raro, estreia e internacional
// só entram quando vêm preenchidos pelo backend — sem placeholders vazios.
export default function HighlightsCard({ highlights }: HighlightsCardProps) {
  const { total_count, favorite, caffeine_mg, top_day, rare, debut, international } =
    highlights

  return (
    <div className="card">
      <h3 className="mb-2 font-semibold">Destaques do período</h3>
      <div className="divide-y divide-monster-border/50">
        <HighlightLine label="Latas no período">{total_count}</HighlightLine>

        <HighlightLine label="Sabor favorito">
          {favorite ? (
            <>
              <ColorDot color={favorite.color} />
              <span>
                {favorite.name} ({favorite.count})
              </span>
            </>
          ) : (
            <span className="text-monster-muted">—</span>
          )}
        </HighlightLine>

        <HighlightLine label="Cafeína no período">{caffeine_mg} mg</HighlightLine>

        {top_day && (
          <HighlightLine label="Dia de maior consumo">
            {formatDay(top_day.day)} ({top_day.count})
          </HighlightLine>
        )}

        {international.length > 0 && (
          <HighlightLine label="Internacional">
            <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
              {international.map((m) => (
                <span key={m.id} className="flex items-center gap-1.5">
                  <ColorDot color={m.color} />
                  {m.name}
                </span>
              ))}
            </span>
          </HighlightLine>
        )}

        {rare.length > 0 && (
          <HighlightLine label="Sabor raro">
            <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
              {rare.map((m) => (
                <span key={m.id} className="flex items-center gap-1.5">
                  <ColorDot color={m.color} />
                  {m.name}
                </span>
              ))}
            </span>
          </HighlightLine>
        )}

        {debut.length > 0 && (
          <HighlightLine label="Estreia no período">
            <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
              {debut.map((m) => (
                <span key={m.id} className="flex items-center gap-1.5">
                  <ColorDot color={m.color} />
                  {m.name}
                </span>
              ))}
            </span>
          </HighlightLine>
        )}
      </div>
    </div>
  )
}
