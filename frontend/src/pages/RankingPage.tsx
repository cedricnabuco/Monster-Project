import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getRanking } from '../api/client'
import StarRating from '../components/StarRating'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import type { Monster } from '../types'

// Brand neon green — the fallback accent when a can has no curated hex color.
const BRAND_ACCENT = '#39FF14'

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

// A single data-driven podium card for positions 1/2/3. All styling comes from
// the monster's own data (background_image + hex color), never from the rank:
//   - With a background_image: render it as the card background + a dark scrim,
//     and drive the accent (name/stars/badge/border) from the hex color via
//     inline styles (Tailwind can't emit arbitrary runtime-hex classes).
//   - With a color but no background_image: neutral/brand card, hex accent.
//   - With neither: neutral card with the green brand accent.
function PodiumCard({ monster, rank }: { monster: Monster; rank: number }) {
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
      {monster.review?.note && (
        <p className="line-clamp-2 max-w-sm text-xs text-monster-muted">
          {monster.review.note}
        </p>
      )}
    </Link>
  )
}

export default function RankingPage() {
  const [monsters, setMonsters] = useState<Monster[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        setMonsters(await getRanking())
      } catch (err) {
        console.error('Falha ao carregar o ranking:', err)
        setError('Não foi possível carregar o ranking.')
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const podium = monsters.slice(0, 3)
  const rest = monsters.slice(3)

  return (
    <section className="flex flex-col gap-5">
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : monsters.length === 0 ? (
        <EmptyState message="Você ainda não avaliou nenhum Monster." />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {podium.map((m, index) => (
              <PodiumCard key={m.id} monster={m} rank={index + 1} />
            ))}
          </div>

          {rest.length > 0 && (
            <ol className="flex flex-col gap-2">
              {rest.map((m, index) => {
                // Same data-driven accent as the podium: the can's own hex
                // colour drives the name + stars, falling back to brand green
                // when the can has no curated colour.
                const hasColor = Boolean(m.color)
                const accent = m.color ?? BRAND_ACCENT
                return (
                  <li key={m.id}>
                    <Link
                      to={`/monsters/${m.id}`}
                      className="card flex items-center gap-3 transition-colors hover:border-monster-accent hover:shadow-neon"
                    >
                      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-monster-border text-lg font-bold text-monster-accent">
                        {index + 4}
                      </span>
                      {m.photo_url ? (
                        <img
                          src={m.photo_url}
                          alt={m.name}
                          className="h-12 w-12 flex-none rounded-md bg-black/20 object-contain p-1"
                        />
                      ) : (
                        <span
                          className="h-12 w-12 flex-none rounded-md border border-monster-border"
                          style={{ backgroundColor: m.color || '#171717' }}
                          aria-hidden
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate font-semibold"
                          style={{ color: accent }}
                        >
                          {m.name}
                        </p>
                        <StarRating
                          value={m.review?.stars ?? null}
                          size="sm"
                          fullStarClassName={hasColor ? 'star-glow-hex' : 'text-monster-accent star-glow'}
                          fullStarStyle={hasColor ? { color: accent } : undefined}
                        />
                        {m.review?.note && (
                          <p className="mt-1 truncate text-xs text-monster-muted">
                            {m.review.note}
                          </p>
                        )}
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
