import type { BadgeOut } from '../types'
import { useScrollProgress } from '../hooks/useScrollProgress'
import { boostProgress } from '../utils/scrollReveal'

interface GamificationCardProps {
  badges: BadgeOut[]
}

// Rótulos legíveis por categoria, na ordem em que os grupos aparecem no card.
const CATEGORY_ORDER: { key: string; label: string }[] = [
  { key: 'colecao', label: 'Coleção' },
  { key: 'habito', label: 'Hábito' },
  { key: 'curadoria', label: 'Curadoria' },
]

// Formata uma data de desbloqueio como dd/MM/AAAA. O backend envia unlocked_at
// como ISO UTC completo (ex.: '2026-03-06T12:34:56+00:00'); tomamos só a parte
// YYYY-MM-DD e a parseamos como meia-noite local (sem 'Z'), para o rótulo bater
// com o dia local sem shift de UTC — como o formatDay de HighlightsCard.
function formatUnlockedAt(iso: string): string {
  const dayPart = iso.slice(0, 10)
  const d = new Date(dayPart + 'T00:00:00')
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}/${d.getFullYear()}`
}

function progressPercent(current: number, target: number): number {
  if (target <= 0) return 0
  return Math.min(100, (current / target) * 100)
}

function BadgeRow({ badge }: { badge: BadgeOut }) {
  const pct = progressPercent(badge.current, badge.target)
  // Scroll-linked: a barra cresce conforme a linha sobe da borda de baixo ao
  // meio da tela, e encolhe ao rolar de volta. Ver useScrollProgress.
  const [barRef, progress] = useScrollProgress<HTMLDivElement>()
  return (
    <div className={badge.unlocked ? '' : 'opacity-50'}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{badge.title}</p>
          <p className="text-xs text-monster-muted">{badge.description}</p>
        </div>
        <span className="flex-none text-right text-xs text-monster-muted">
          {badge.current}/{badge.target}
          {badge.unlocked_at && (
            <span className="block">{formatUnlockedAt(badge.unlocked_at)}</span>
          )}
        </span>
      </div>
      <div ref={barRef} className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-monster-border">
        {/* A largura é pct% × progresso-de-scroll (0→1): a barra cresce conforme
            a linha sobe até o meio da tela e encolhe ao rolar de volta. Sem
            transition CSS — o valor já vem suavizado (lerp) do hook. */}
        <div
          className="h-full rounded-full bg-monster-accent"
          // boostProgress faz a barra completar ANTES de a linha chegar ao meio
          // da tela, para ficar mais tempo cheia/pronta enquanto você rola.
          style={{ width: `${pct * boostProgress(progress)}%` }}
        />
      </div>
    </div>
  )
}

// Card de metas e conquistas (Onda 7). Agrupa as badges por categoria com um
// subtítulo por grupo; conquistadas ficam destacadas e bloqueadas esmaecidas.
export default function GamificationCard({ badges }: GamificationCardProps) {
  // Mantém só as categorias conhecidas, na ordem fixa, preservando a ordem das
  // badges dentro de cada grupo como vieram do backend.
  const groups = CATEGORY_ORDER.map(({ key, label }) => ({
    label,
    items: badges.filter((b) => b.category === key),
  })).filter((g) => g.items.length > 0)

  return (
    <div className="card">
      <h3 className="mb-2 font-semibold">Metas e conquistas</h3>
      <div className="flex flex-col gap-4">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 text-xs uppercase tracking-wide text-monster-muted">
              {group.label}
            </p>
            <div className="flex flex-col gap-3">
              {group.items.map((badge) => (
                <BadgeRow key={badge.id} badge={badge} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
