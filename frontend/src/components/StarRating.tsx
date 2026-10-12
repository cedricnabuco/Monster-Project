import { useState, type CSSProperties } from 'react'

interface StarRatingProps {
  // Rating as whole stars (1–7). null renders as empty.
  value: number | null
  // When provided, the component becomes interactive and emits whole stars (1–7).
  onChange?: (stars: number) => void
  size?: 'sm' | 'md' | 'lg'
  // Classes applied to filled stars (★). Defaults to the neon green glow; the
  // top-1 podium card overrides it to keep the glow readable over the photo.
  fullStarClassName?: string
  // Inline style applied to filled stars (★). Used to force an exact colour
  // (e.g. a can's hex accent on a podium card) that beats any class colour.
  fullStarStyle?: CSSProperties
}

// Font size per preset plus a matching square box so each star has a real,
// clickable area covering the whole star.
// Each preset scales up only from the `sm:` breakpoint (>=640px) so stars stay
// compact on phones (where podium cards are tight) and grow on larger screens.
const SIZES: Record<
  NonNullable<StarRatingProps['size']>,
  { text: string; box: string }
> = {
  sm: { text: 'text-sm sm:text-base', box: 'h-3.5 w-3.5 sm:h-4 sm:w-4' },
  md: { text: 'text-base sm:text-xl', box: 'h-5 w-5 sm:h-6 sm:w-6' },
  lg: { text: 'text-xl sm:text-3xl', box: 'h-6 w-6 sm:h-9 sm:w-9' },
}

export default function StarRating({
  value,
  onChange,
  size = 'md',
  fullStarClassName = 'text-monster-accent star-glow',
  fullStarStyle,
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
      className={`inline-flex items-center gap-0.5 sm:gap-1 ${text}`}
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
                style={full ? fullStarStyle : undefined}
                className={`absolute inset-0 flex items-center justify-center ${
                  full ? fullStarClassName : 'text-monster-muted'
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
            style={full ? fullStarStyle : undefined}
            className={full ? fullStarClassName : 'text-monster-muted'}
          >
            {full ? '★' : '☆'}
          </span>
        )
      })}
    </div>
  )
}
