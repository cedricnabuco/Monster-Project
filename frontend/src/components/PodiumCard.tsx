import { Link } from 'react-router-dom'
import StarRating from './StarRating'
import type { Monster } from '../types'

// Brand neon green — the fallback accent when a can has no curated hex color.
export const BRAND_ACCENT = '#39FF14'

// Readability helper for the note text layered over a background photo.
const PHOTO_TEXT_SHADOW = '[text-shadow:_0_2px_8px_rgba(0,0,0,0.9),_0_0_2px_rgba(0,0,0,0.9)]'

// Per-position sizing. Top-1 stays taller/larger for emphasis; the only other
// per-position difference is the rank number shown in the badge.
const POSITION_SIZES: Record<
  number,
  { card: string; title: string; stars: 'md' | 'lg'; badge: string }
> = {
  1: {
    card: 'min-h-[13rem] sm:min-h-[16rem]',
    title: 'text-3xl sm:text-5xl',
    stars: 'lg',
    badge: 'h-10 w-10 text-xl sm:h-12 sm:w-12',
  },
  2: {
    card: 'min-h-[9rem] sm:min-h-[10rem]',
    title: 'text-2xl sm:text-3xl',
    stars: 'md',
    badge: 'h-9 w-9 text-base sm:h-11 sm:w-11 sm:text-lg',
  },
  3: {
    card: 'min-h-[9rem] sm:min-h-[10rem]',
    title: 'text-2xl sm:text-3xl',
    stars: 'md',
    badge: 'h-9 w-9 text-base sm:h-11 sm:w-11 sm:text-lg',
  },
}

// Discreet consumption badge shown only in the "por consumo" ranking, to give
// meaning to the ordering. `count` is null in the "por nota" ranking (hidden).
export function ConsumptionBadge({ count, accent }: { count: number; accent: string }) {
  return (
    <span
      className="rounded-full border px-2 py-0.5 text-xs font-semibold"
      style={{ borderColor: accent, color: accent }}
    >
      {count} {count === 1 ? 'consumo' : 'consumos'}
    </span>
  )
}

// A single data-driven podium card for positions 1/2/3. All styling comes from
// the monster's own data (background_image + hex color), never from the rank:
//   - With a background_image: render it as the card background + a dark scrim,
//     and drive the accent (name/stars/badge/border) from the hex color via
//     inline styles (Tailwind can't emit arbitrary runtime-hex classes).
//   - With a color but no background_image: neutral/brand card, hex accent.
//   - With neither: neutral card with the green brand accent.
export default function PodiumCard({
  monster,
  rank,
  consumptionCount,
  from,
}: {
  monster: Monster
  rank: number
  consumptionCount: number | null
  // Rota de origem repassada no state da navegação (ex.: '/ranking'), para o
  // botão voltar do detalhe retornar à tela correta.
  from?: string
}) {
  const size = POSITION_SIZES[rank] ?? POSITION_SIZES[3]
  const hasPhoto = Boolean(monster.background_image)
  const accent = monster.color ?? BRAND_ACCENT

  if (hasPhoto) {
    // Photo card: image background + dark scrim (readability — required), with
    // the hex accent applied to name/stars/badge/border via inline styles and
    // dark-halo glow helpers for legibility over the photo.
    return (
      <Link
        to={`/monsters/${monster.id}`}
        state={from ? { from } : undefined}
        aria-label={`${rank}º lugar: ${monster.name}`}
        className={`group relative flex ${size.card} flex-col items-center justify-center overflow-hidden rounded-xl border-2 bg-monster-surface bg-cover bg-center transition-shadow`}
        style={{
          backgroundImage: `url('${monster.background_image}')`,
          borderColor: accent,
          // Ambient glow in the can's own color (replaces the fixed green neon).
          boxShadow: `0 0 24px ${accent}66`,
        }}
      >
        {/* Dark scrim: above the image, behind the text, for readability. */}
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/40"
        />
        {/* Rank badge pinned to the top-left corner. */}
        <span
          className={`absolute left-3 top-3 z-20 flex items-center justify-center rounded-full font-black text-black ${size.badge}`}
          style={{ backgroundColor: accent }}
        >
          {rank}
        </span>
        <div className="relative z-10 flex w-full flex-col items-center gap-2 px-4 py-5 text-center sm:gap-3 sm:py-6">
          <p
            className={`w-full truncate font-display uppercase tracking-wide text-glow-on-photo ${size.title}`}
            style={{ color: accent }}
          >
            {monster.name}
          </p>
          <StarRating
            value={monster.review?.stars ?? null}
            size={size.stars}
            fullStarClassName="star-glow-on-photo"
            fullStarStyle={{ color: accent }}
          />
          {consumptionCount != null && (
            <ConsumptionBadge count={consumptionCount} accent={accent} />
          )}
          {monster.review?.note && (
            <p className={`line-clamp-2 max-w-sm text-xs text-monster-text/90 sm:text-sm ${PHOTO_TEXT_SHADOW}`}>
              {monster.review.note}
            </p>
          )}
        </div>
      </Link>
    )
  }

  // Neutral/brand card (no curated photo). The hex accent (or brand green)
  // drives the name/stars/badge/border via inline styles.
  const hasColor = Boolean(monster.color)
  // With a hex color, drive the star glyph via inline style and suppress the
  // default green glow class. Without a color, fall back to the brand green.
  const titleGlow = hasColor ? '' : 'text-glow'
  const starClassName = hasColor ? 'star-glow-hex' : 'text-monster-accent star-glow'

  return (
    <Link
      to={`/monsters/${monster.id}`}
      state={from ? { from } : undefined}
      aria-label={`${rank}º lugar: ${monster.name}`}
      className={`group relative flex ${size.card} flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border bg-gradient-to-br from-monster-surface-2 to-monster-surface px-4 py-5 text-center transition-shadow sm:gap-3`}
      style={{
        borderColor: accent,
        // Ambient glow in the can's own color (replaces the fixed green neon).
        boxShadow: `0 0 20px ${accent}4d`,
      }}
    >
      <span
        className={`absolute left-3 top-3 flex items-center justify-center rounded-full font-black text-black ${size.badge}`}
        style={{ backgroundColor: accent }}
      >
        {rank}
      </span>
      <p
        className={`w-full truncate font-display uppercase tracking-wide ${size.title} ${titleGlow}`}
        style={hasColor ? { color: accent } : undefined}
      >
        {monster.name}
      </p>
      <StarRating
        value={monster.review?.stars ?? null}
        size={size.stars}
        fullStarClassName={starClassName}
        fullStarStyle={hasColor ? { color: accent } : undefined}
      />
      {consumptionCount != null && (
        <ConsumptionBadge count={consumptionCount} accent={accent} />
      )}
      {monster.review?.note && (
        <p className="line-clamp-2 max-w-sm text-xs text-monster-muted">
          {monster.review.note}
        </p>
      )}
    </Link>
  )
}
