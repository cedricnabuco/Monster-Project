import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { HeatmapCell } from '../types'
import HeatmapGrid from './HeatmapGrid'

afterEach(cleanup)

describe('HeatmapGrid', () => {
  it('renders a titled cell per day in the window with gaps filled', () => {
    // 'all' spans from the earliest cell to today. Two cells 2 days apart
    // produce at least 3 day squares (gap filled with a 0-count day).
    const cells: HeatmapCell[] = [
      { day: '2026-03-01', count: 2 },
      { day: '2026-03-03', count: 1 },
    ]
    const { container } = render(<HeatmapGrid cells={cells} period="all" />)
    const squares = container.querySelectorAll('[title]')
    // The busiest day (count 2) must be present with its title.
    const titles = Array.from(squares).map((s) => s.getAttribute('title'))
    expect(titles).toContain('2026-03-01: 2 consumo(s)')
    expect(titles).toContain('2026-03-03: 1 consumo(s)')
    // The gap day in between is filled with a 0-count square.
    expect(titles).toContain('2026-03-02: 0 consumo(s)')
  })

  it('shows an empty message when there are no cells (all)', () => {
    const { getByText } = render(<HeatmapGrid cells={[]} period="all" />)
    expect(getByText('Sem dados ainda.')).toBeTruthy()
  })

  it('renders a horizontal strip of day squares for short periods (week)', () => {
    // "week" uses the strip layout: one square per day in the 7-day window,
    // including today, with gaps filled. The cell with a count carries its
    // title regardless of layout.
    const today = new Date()
    const iso = (d: Date) => {
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const dd = String(d.getDate()).padStart(2, '0')
      return `${y}-${m}-${dd}`
    }
    const cells: HeatmapCell[] = [{ day: iso(today), count: 2 }]
    const { container } = render(<HeatmapGrid cells={cells} period="week" />)
    const squares = container.querySelectorAll('[title]')
    // 7 days in the week window.
    expect(squares.length).toBe(7)
    const titles = Array.from(squares).map((s) => s.getAttribute('title'))
    expect(titles).toContain(`${iso(today)}: 2 consumo(s)`)
  })
})
