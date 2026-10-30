import { Link } from 'react-router-dom'
import type { Monster } from '../types'

interface MonsterCardProps {
  monster: Monster
}

// Fallback image used when a monster has no photo_url. Served from
// frontend/public/images (see frontend/public/images/README.md).
const FALLBACK_IMAGE = '/images/logoVerde-Bpreta.jpg'

export default function MonsterCard({ monster }: MonsterCardProps) {
  const tried = monster.review?.tried ?? false

  return (
    <Link
      to={`/monsters/${monster.id}`}
      className="card relative flex flex-col items-center gap-3 transition-colors hover:border-monster-accent hover:shadow-neon"
    >
      {tried ? (
        <span
          role="img"
          aria-label="Experimentado"
          title="Experimentado"
          className="absolute right-2 top-2 z-10 h-3 w-3 rounded-full bg-monster-accent shadow-neon"
        />
      ) : (
        <span
          aria-label="Não experimentado"
          title="Não experimentado"
          className="absolute left-2 top-2 z-10 rounded-full border border-monster-border bg-monster-surface-2 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-monster-muted"
        >
          Não experimentado
        </span>
      )}
      <img
        src={monster.photo_url || FALLBACK_IMAGE}
        alt={monster.name}
        className="h-24 w-24 flex-none rounded-lg bg-black/20 object-contain p-1"
        loading="lazy"
      />
      <h3 className="w-full text-balance break-words text-center font-semibold leading-tight text-monster-text">
        {monster.name}
      </h3>
    </Link>
  )
}
