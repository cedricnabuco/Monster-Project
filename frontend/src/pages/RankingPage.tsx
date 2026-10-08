import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getRanking } from '../api/client'
import StarRating from '../components/StarRating'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import type { Monster } from '../types'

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

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">Ranking</h2>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : monsters.length === 0 ? (
        <EmptyState message="Você ainda não avaliou nenhum Monster." />
      ) : (
        <ol className="flex flex-col gap-2">
          {monsters.map((m, index) => (
            <li key={m.id}>
              <Link
                to={`/monsters/${m.id}`}
                className="card flex items-center gap-3 transition-colors hover:border-monster-accent"
              >
                <span className="w-8 flex-none text-center text-lg font-bold text-monster-accent">
                  {index + 1}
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
                  <StarRating value={m.review?.half_stars ?? null} size="sm" />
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
    </section>
  )
}
