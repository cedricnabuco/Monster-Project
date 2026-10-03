interface StarRatingProps {
  value: number | null
  // When provided, the component becomes interactive.
  onChange?: (value: number) => void
  size?: 'sm' | 'md' | 'lg'
}

const SIZES: Record<NonNullable<StarRatingProps['size']>, string> = {
  sm: 'text-base',
  md: 'text-xl',
  lg: 'text-3xl',
}

export default function StarRating({
  value,
  onChange,
  size = 'md',
}: StarRatingProps) {
  const interactive = typeof onChange === 'function'
  const current = value ?? 0

  return (
    <div className={`inline-flex items-center gap-1 ${SIZES[size]}`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= current
        const starChar = filled ? '★' : '☆'
        if (interactive) {
          return (
            <button
              key={star}
              type="button"
              aria-label={`${star} estrela${star > 1 ? 's' : ''}`}
              onClick={() => onChange?.(star)}
              className={`transition-colors ${
                filled ? 'text-monster-accent' : 'text-monster-muted'
              } hover:text-monster-accent-soft`}
            >
              {starChar}
            </button>
          )
        }
        return (
          <span
            key={star}
            aria-hidden
            className={filled ? 'text-monster-accent' : 'text-monster-border'}
          >
            {starChar}
          </span>
        )
      })}
    </div>
  )
}
