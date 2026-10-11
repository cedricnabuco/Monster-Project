import { useState } from 'react'

interface StarRatingProps {
  // Rating as whole stars (1–7). null renders as empty.
  value: number | null
  // When provided, the component becomes interactive and emits whole stars (1–7).
  onChange?: (stars: number) => void
  size?: 'sm' | 'md' | 'lg'
}

// Font size per preset plus a matching square box so each star has a real,
// clickable area covering the whole star.
const SIZES: Record<
  NonNullable<StarRatingProps['size']>,
  { text: string; box: string }
> = {
  sm: { text: 'text-base', box: 'h-4 w-4' },
  md: { text: 'text-xl', box: 'h-6 w-6' },
  lg: { text: 'text-3xl', box: 'h-9 w-9' },
}

export default function StarRating({
  value,
  onChange,
  size = 'md',
}: StarRatingProps) {
  const interactive = typeof onChange === 'function'
  const v = Math.max(0, Math.min(7, value ?? 0))
  // Whole-star value under the cursor while hovering (1–7), or null.
  const [hover, setHover] = useState<number | null>(null)

  // When hovering an interactive widget, preview the hovered value instead.
  const shown = interactive && hover != null ? hover : v
  const { text, box } = SIZES[size]

  return (
    <div
      className={`inline-flex items-center gap-1 ${text}`}
      onMouseLeave={() => interactive && setHover(null)}
    >
      {[1, 2, 3, 4, 5, 6, 7].map((i) => {
        const full = shown >= i

        if (interactive) {
          // One single hit target per star covering the whole star.
          return (
            <span key={i} className={`relative inline-block ${box}`}>
              <span
                aria-hidden
                className={`absolute inset-0 flex items-center justify-center ${
                  full ? 'text-monster-accent star-glow' : 'text-monster-muted'
                }`}
              >
                {full ? '★' : '☆'}
              </span>
              <button
                type="button"
                aria-label={`${i} estrela${i > 1 ? 's' : ''}`}
                onClick={() => onChange?.(i)}
                onMouseEnter={() => setHover(i)}
                className="absolute inset-0 z-10 w-full cursor-pointer"
              />
            </span>
          )
        }

        // Non-interactive display.
        return (
          <span
            key={i}
            aria-hidden
            className={full ? 'text-monster-accent star-glow' : 'text-monster-muted'}
          >
            {full ? '★' : '☆'}
          </span>
        )
      })}
    </div>
  )
}
