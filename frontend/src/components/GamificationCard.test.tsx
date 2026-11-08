import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { BadgeOut } from '../types'
import GamificationCard from './GamificationCard'

afterEach(cleanup)

function badge(overrides: Partial<BadgeOut>): BadgeOut {
  return {
    id: 'x',
    title: 'Badge',
    description: 'desc',
    category: 'colecao',
    current: 0,
    target: 1,
    unlocked: false,
    unlocked_at: null,
    ...overrides,
  }
}

const badges: BadgeOut[] = [
  badge({
    id: 'collection-first-sip',
    title: 'Primeiro Gole',
    category: 'colecao',
    current: 1,
    target: 1,
    unlocked: true,
  }),
  badge({
    id: 'habit-logger',
    title: 'Diário Ativo',
    category: 'habito',
    current: 3,
    target: 25,
    unlocked: false,
  }),
  badge({
    id: 'curation-critic',
    title: 'Crítico',
    category: 'curadoria',
    current: 0,
    target: 10,
    unlocked: false,
  }),
]

describe('GamificationCard', () => {
  it('renders the title and per-category group subtitles', () => {
    render(<GamificationCard badges={badges} />)
    expect(screen.getByText('Metas e conquistas')).toBeTruthy()
    expect(screen.getByText('Coleção')).toBeTruthy()
    expect(screen.getByText('Hábito')).toBeTruthy()
    expect(screen.getByText('Curadoria')).toBeTruthy()
  })

  it('shows current/target progress text for each badge', () => {
    render(<GamificationCard badges={badges} />)
    expect(screen.getByText('Primeiro Gole')).toBeTruthy()
    expect(screen.getByText('1/1')).toBeTruthy()
    expect(screen.getByText('3/25')).toBeTruthy()
    expect(screen.getByText('0/10')).toBeTruthy()
  })

  it('dims locked badges and keeps unlocked ones highlighted', () => {
    render(<GamificationCard badges={badges} />)
    const unlocked = screen.getByText('Primeiro Gole').closest('div.opacity-50')
    expect(unlocked).toBeNull()

    const locked = screen.getByText('Diário Ativo').closest('div.opacity-50')
    expect(locked).not.toBeNull()
  })

  it('omits empty category groups', () => {
    render(
      <GamificationCard
        badges={[badge({ id: 'only', category: 'colecao', title: 'Só Coleção' })]}
      />,
    )
    expect(screen.getByText('Coleção')).toBeTruthy()
    expect(screen.queryByText('Hábito')).toBeNull()
    expect(screen.queryByText('Curadoria')).toBeNull()
  })

  it('renders the unlock date (dd/MM/AAAA) from a full ISO unlocked_at', () => {
    render(
      <GamificationCard
        badges={[
          badge({
            id: 'dated',
            title: 'Com Data',
            unlocked: true,
            // The backend sends a full ISO UTC instant; only the day shows.
            unlocked_at: '2026-03-06T12:34:56+00:00',
          }),
        ]}
      />,
    )
    expect(screen.getByText('06/03/2026')).toBeTruthy()
  })

  it('omits the unlock date for a locked badge (unlocked_at null)', () => {
    render(
      <GamificationCard
        badges={[
          badge({
            id: 'locked',
            title: 'Sem Data',
            current: 0,
            target: 10,
            unlocked: false,
            unlocked_at: null,
          }),
        ]}
      />,
    )
    // Progress text is present but no dd/MM/AAAA date is rendered.
    expect(screen.getByText('0/10')).toBeTruthy()
    expect(screen.queryByText(/\d{2}\/\d{2}\/\d{4}/)).toBeNull()
  })
})
