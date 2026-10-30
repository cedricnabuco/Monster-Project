import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { PeriodHighlights } from '../types'
import HighlightsCard from './HighlightsCard'

afterEach(cleanup)

const base: PeriodHighlights = {
  total_count: 5,
  favorite: { id: 1, name: 'Mango Loco', color: '#FF6A00', count: 3 },
  caffeine_mg: 480,
  top_day: null,
  rare: [],
  debut: [],
  international: [],
}

describe('HighlightsCard', () => {
  it('always renders the fixed lines (total, favorite, caffeine)', () => {
    render(<HighlightsCard highlights={base} />)
    expect(screen.getByText('Latas no período')).toBeTruthy()
    expect(screen.getByText(/Mango Loco \(3\)/)).toBeTruthy()
    expect(screen.getByText('480 mg')).toBeTruthy()
  })

  it('omits optional lines when they are empty', () => {
    render(<HighlightsCard highlights={base} />)
    expect(screen.queryByText('Dia de maior consumo')).toBeNull()
    expect(screen.queryByText('Sabor raro')).toBeNull()
    expect(screen.queryByText('Estreia no período')).toBeNull()
    expect(screen.queryByText('Internacional')).toBeNull()
  })

  it('renders optional lines when present', () => {
    const full: PeriodHighlights = {
      ...base,
      top_day: { day: '2026-03-06', count: 4 },
      rare: [{ id: 2, name: 'Rehab Tea', color: null }],
      debut: [{ id: 3, name: 'Ultra Gold', color: '#FFD700' }],
      international: [{ id: 4, name: 'Ultra Paradise', color: '#00FF99' }],
    }
    render(<HighlightsCard highlights={full} />)
    expect(screen.getByText('Dia de maior consumo')).toBeTruthy()
    expect(screen.getByText(/06\/03 \(4\)/)).toBeTruthy()
    expect(screen.getByText('Sabor raro')).toBeTruthy()
    expect(screen.getByText('Rehab Tea')).toBeTruthy()
    expect(screen.getByText('Estreia no período')).toBeTruthy()
    expect(screen.getByText('Ultra Gold')).toBeTruthy()
    expect(screen.getByText('Internacional')).toBeTruthy()
    expect(screen.getByText('Ultra Paradise')).toBeTruthy()
  })

  it('shows a dash when there is no favorite (empty period)', () => {
    render(
      <HighlightsCard
        highlights={{ ...base, total_count: 0, favorite: null, caffeine_mg: 0 }}
      />,
    )
    expect(screen.getByText('—')).toBeTruthy()
  })
})
