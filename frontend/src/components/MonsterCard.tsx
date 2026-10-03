import { Link } from 'react-router-dom'
import type { Monster } from '../types'
import StarRating from './StarRating'

interface MonsterCardProps {
  monster: Monster
}

export default function MonsterCard({ monster }: MonsterCardProps) {
  const review = monster.review
  const tried = review?.tried ?? false

  return (
    <Link
      to={`/monsters/${monster.id}`}
      className="card flex flex-col gap-3 transition-colors hover:border-monster-accent hover:shadow-neon"
    >
      <div className="flex items-start gap-3">
        {monster.photo_url ? (
          <img
            src={monster.photo_url}
            alt={monster.name}
            className="h-16 w-16 flex-none rounded-lg bg-black/20 object-contain p-1"
            loading="lazy"
          />
        ) : (
          <div
            className="h-16 w-16 flex-none rounded-lg border border-monster-border"
            style={{ backgroundColor: monster.color || '#171717' }}
            aria-hidden
          />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-monster-text">
            {monster.name}
          </h3>
          <p className="truncate text-xs text-monster-muted">
            {monster.line} · {monster.flavor}
          </p>
          <div className="mt-1">
            {tried ? (
              <StarRating value={review?.stars ?? null} size="sm" />
            ) : (
              <span className="text-xs text-monster-muted">Não provado</span>
            )}
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-md bg-monster-surface-2 p-2">
          <dt className="text-monster-muted">Cafeína</dt>
          <dd className="font-semibold text-monster-accent">
            {monster.caffeine_mg} mg
          </dd>
        </div>
        <div className="rounded-md bg-monster-surface-2 p-2">
          <dt className="text-monster-muted">Calorias</dt>
          <dd className="font-semibold">{monster.calories}</dd>
        </div>
        <div className="rounded-md bg-monster-surface-2 p-2">
          <dt className="text-monster-muted">Açúcar</dt>
          <dd className="font-semibold">{monster.sugar_g} g</dd>
        </div>
      </dl>
    </Link>
  )
}
