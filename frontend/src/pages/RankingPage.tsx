import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getRanking } from '../api/client'
import StarRating from '../components/StarRating'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import type { Monster } from '../types'

// Per-position styling for the podium rank badge (top 1/2/3). The gold/silver/
// bronze feel stays inside the dark/neon-green brand palette.
const BADGE_STYLES: Record<number, string> = {
  1: 'bg-monster-accent text-black shadow-neon-lg',
  2: 'bg-monster-surface-2 text-monster-accent-soft border border-monster-accent/60',
  3: 'bg-monster-surface-2 text-monster-accent/80 border border-monster-accent/30',
}

// Readability helper for text layered over the top-1 background photo.
const PHOTO_TEXT_SHADOW = '[text-shadow:_0_2px_8px_rgba(0,0,0,0.9),_0_0_2px_rgba(0,0,0,0.9)]'

function PodiumCard({ monster, rank }: { monster: Monster; rank: number }) {
  const isTopOne = rank === 1

  if (isTopOne) {
    // Top-1: fundoMangoLoco.jpg background + dark scrim + text-shadow.
    return (
      <Link
        to={`/monsters/${monster.id}`}
        aria-label={`1º lugar: ${monster.name}`}
        className="group relative flex min-h-[11rem] overflow-hidden rounded-xl border border-monster-accent bg-monster-surface bg-[url('/images/fundoMangoLoco.jpg')] bg-cover bg-center shadow-neon-lg transition-shadow hover:shadow-neon-lg"
      >
        {/* Dark scrim: above the image, behind the text. */}
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/60 to-black/40"
        />
        <div className="relative z-10 flex w-full items-center gap-4 p-5">
          <span
            className={`flex h-14 w-14 flex-none items-center justify-center rounded-full text-2xl font-black ${BADGE_STYLES[1]}`}
          >
            1
          </span>
          {monster.photo_url ? (
            <img
              src={monster.photo_url}
              alt={monster.name}
              className="h-24 w-24 flex-none rounded-lg bg-black/40 object-contain p-1 ring-2 ring-monster-accent/70"
            />
          ) : (
            <span
              className="h-24 w-24 flex-none rounded-lg border-2 border-monster-accent/70"
              style={{ backgroundColor: monster.color || '#171717' }}
              aria-hidden
            />
          )}
          <div className="min-w-0 flex-1">
            <p
              className={`truncate font-display text-3xl uppercase tracking-wide text-white ${PHOTO_TEXT_SHADOW}`}
            >
              {monster.name}
            </p>
            <div className={PHOTO_TEXT_SHADOW}>
              <StarRating value={monster.review?.stars ?? null} size="lg" />
            </div>
            {monster.review?.note && (
              <p className={`mt-1 line-clamp-2 text-sm text-monster-text/90 ${PHOTO_TEXT_SHADOW}`}>
                {monster.review.note}
              </p>
            )}
          </div>
        </div>
      </Link>
    )
  }

  // Top-2 / Top-3: aggressive gradient/border/badge styling, no background image.
  const accentBorder =
    rank === 2 ? 'border-monster-accent/60' : 'border-monster-accent/30'

  return (
    <Link
      to={`/monsters/${monster.id}`}
      aria-label={`${rank}º lugar: ${monster.name}`}
      className={`group relative flex min-h-[9rem] items-center gap-4 overflow-hidden rounded-xl border bg-gradient-to-br from-monster-surface-2 to-monster-surface p-5 transition-colors hover:border-monster-accent hover:shadow-neon ${accentBorder}`}
    >
      <span
        className={`flex h-12 w-12 flex-none items-center justify-center rounded-full text-xl font-black ${BADGE_STYLES[rank]}`}
      >
        {rank}
      </span>
      {monster.photo_url ? (
        <img
          src={monster.photo_url}
          alt={monster.name}
          className="h-20 w-20 flex-none rounded-lg bg-black/20 object-contain p-1"
        />
      ) : (
        <span
          className="h-20 w-20 flex-none rounded-lg border border-monster-border"
          style={{ backgroundColor: monster.color || '#171717' }}
          aria-hidden
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xl font-bold uppercase tracking-wide text-monster-text">
          {monster.name}
        </p>
        <StarRating value={monster.review?.stars ?? null} size="md" />
        {monster.review?.note && (
          <p className="mt-1 line-clamp-2 text-xs text-monster-muted">
            {monster.review.note}
          </p>
        )}
      </div>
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
      <h2 className="font-display text-3xl uppercase tracking-wider text-monster-accent star-glow">
        Ranking
      </h2>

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
              {rest.map((m, index) => (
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
                      <p className="truncate font-semibold">{m.name}</p>
                      <StarRating value={m.review?.stars ?? null} size="sm" />
                      {m.review?.note && (
                        <p className="mt-1 truncate text-xs text-monster-muted">
                          {m.review.note}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
