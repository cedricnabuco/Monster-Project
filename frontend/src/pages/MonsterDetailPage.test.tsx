import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { Monster } from '../types'

vi.mock('../api/client', () => ({
  getMonster: vi.fn(),
  updateMonster: vi.fn(),
  upsertReview: vi.fn(),
}))

import { getMonster } from '../api/client'
import MonsterDetailPage from './MonsterDetailPage'

const mockGetMonster = vi.mocked(getMonster)

const monster: Monster = {
  id: 1,
  name: 'Mango Loco',
  line: null,
  color: null,
  flavor: null,
  caffeine_mg: null,
  volume_ml: null,
  calories: null,
  sugar_g: null,
  country: null,
  photo_url: null,
  background_image: null,
  created_at: '2026-01-01T00:00:00Z',
  review: null,
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

// Renderiza o detalhe numa rota /monsters/1, com um state opcional de origem.
function renderDetail(state?: { from: string }) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/monsters/1', state }]}>
      <Routes>
        <Route path="/monsters/:id" element={<MonsterDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  mockGetMonster.mockResolvedValue(monster)
})

afterEach(() => {
  vi.clearAllMocks()
  cleanup()
})

describe('MonsterDetailPage — botão voltar dinâmico', () => {
  it('sem state de origem, volta ao catálogo (/)', async () => {
    const { getByText } = renderDetail()
    await flushPromises()

    const back = getByText('← Voltar ao catálogo') as HTMLAnchorElement
    expect(back).toBeTruthy()
    expect(back.getAttribute('href')).toBe('/')
  })

  it('com origem "/ranking", volta ao ranking', async () => {
    const { getByText } = renderDetail({ from: '/ranking' })
    await flushPromises()

    const back = getByText('← Voltar ao ranking') as HTMLAnchorElement
    expect(back).toBeTruthy()
    expect(back.getAttribute('href')).toBe('/ranking')
  })

  it('com origem "/", volta ao catálogo', async () => {
    const { getByText } = renderDetail({ from: '/' })
    await flushPromises()

    const back = getByText('← Voltar ao catálogo') as HTMLAnchorElement
    expect(back.getAttribute('href')).toBe('/')
  })
})
