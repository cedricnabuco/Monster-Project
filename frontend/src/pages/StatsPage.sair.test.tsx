import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LockContext } from '../components/LockContext'

// Mock do client da API: a StatsPage dispara vários fetches no mount; aqui só
// nos importa o botão "Sair", então devolvemos dados vazios/neutros.
vi.mock('../api/client', () => ({
  getStatsSummary: vi.fn().mockResolvedValue({
    total_consumptions: 0,
    total_tried: 0,
    total_monsters: 0,
    favorite_monster_name: null,
    total_caffeine_mg: 0,
    total_volume_ml: 0,
  }),
  getByMonster: vi.fn().mockResolvedValue([]),
  getOverTime: vi.fn().mockResolvedValue([]),
  getCaffeine: vi.fn().mockResolvedValue([]),
  getHighlights: vi.fn().mockResolvedValue(null),
  getHeatmap: vi.fn().mockResolvedValue([]),
  getStreaks: vi.fn().mockResolvedValue({ current_streak: 0, best_streak: 0 }),
  getGamification: vi.fn().mockResolvedValue({ badges: [] }),
}))

import StatsPage from './StatsPage'

afterEach(() => {
  cleanup()
})

describe('StatsPage — botão Sair', () => {
  it('clicar em "Sair" dispara o lock do app (via LockContext)', async () => {
    const onLock = vi.fn()
    render(
      <LockContext.Provider value={onLock}>
        <StatsPage />
      </LockContext.Provider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Sair' }))

    expect(onLock).toHaveBeenCalledTimes(1)
  })
})
