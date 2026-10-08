interface StarRatingProps {
  // Rating in half-stars (0–10). null renders as empty.
  value: number | null
  // When provided, the component becomes interactive and emits half-stars (1–10).
  onChange?: (halfStars: number) => void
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
  const v = Math.max(0, Math.min(10, value ?? 0))

  return (
    <div className={`inline-flex items-center gap-1 ${SIZES[size]}`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const full = v >= i * 2
        const half = v === i * 2 - 1

        if (interactive) {
          // Two 50%-width hit targets per star: left = half (i*2-1), right = full (i*2).
          return (
            <span key={i} className="relative inline-block">
              {/* Glyph underneath: filled star when full/half, empty otherwise. */}
              <span
                aria-hidden
                className={
                  full || half ? 'text-monster-accent' : 'text-monster-border'
                }
              >
                {full || half ? '★' : '☆'}
              </span>
              {half && (
                <span
                  aria-hidden
                  className="absolute inset-0 w-1/2 overflow-hidden text-monster-accent"
                >
                  ★
                </span>
              )}
              <button
                type="button"
                aria-label={`${i * 2 - 1} meia-estrela${i > 1 ? 's' : ''}`}
                onClick={() => onChange?.(i * 2 - 1)}
                className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
              />
              <button
                type="button"
                aria-label={`${i * 2} estrela${i > 1 ? 's' : ''}`}
                onClick={() => onChange?.(i * 2)}
                className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
              />
            </span>
          )
        }

        // Non-interactive display.
        if (half) {
          return (
            <span key={i} className="relative inline-block" aria-hidden>
              <span className="text-monster-border">☆</span>
              <span className="absolute inset-0 w-1/2 overflow-hidden text-monster-accent">
                ★
              </span>
            </span>
          )
        }
        return (
          <span
            key={i}
            aria-hidden
            className={full ? 'text-monster-accent' : 'text-monster-border'}
          >
            {full ? '★' : '☆'}
          </span>
        )
      })}
    </div>
  )
}
