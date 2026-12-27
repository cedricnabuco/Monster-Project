import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Monster } from '../types'

// Mock da camada de API usada pela CatalogPage.
vi.mock('../api/client', () => ({
  listMonsters: vi.fn(),
  listLogs: vi.fn(),
}))

import { listLogs, listMonsters } from '../api/client'
import CatalogPage from './CatalogPage'

const mockListMonsters = vi.mocked(listMonsters)
const mockListLogs = vi.mocked(listLogs)

function makeMonster(overrides: Partial<Monster> = {}): Monster {
  return {
    id: 1,
    name: 'Monster Teste',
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
    ...overrides,
  }
}

const nacional = makeMonster({ id: 1, name: 'Mango Loco', country: 'Brasil' })
const internacional = makeMonster({
  id: 2,
  name: 'Pipeline Punch',
  country: 'USA',
})

// Flush das promessas pendentes do load() inicial.
async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

// MonsterCard usa <Link>, então a página precisa de um Router no teste.
function renderPage() {
  return render(
    <MemoryRouter>
      <CatalogPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  mockListMonsters.mockResolvedValue([nacional, internacional])
  mockListLogs.mockResolvedValue([])
})

afterEach(() => {
  vi.clearAllMocks()
  cleanup()
})

describe('CatalogPage — modo internacional (toggle)', () => {
  it('no modo normal mostra só latas nacionais', async () => {
    const { getByText, queryByText } = renderPage()
    await flushPromises()

    expect(getByText('Mango Loco')).toBeTruthy()
    expect(queryByText('Pipeline Punch')).toBeNull()
  })

  it('ao alternar o toggle mostra só latas internacionais e volta ao normal', async () => {
    const { getByRole, getByText, queryByText } = renderPage()
    await flushPromises()

    const toggle = getByRole('button', { name: 'Modo internacional' })
    expect(toggle.getAttribute('aria-pressed')).toBe('false')

    // Liga o modo internacional.
    fireEvent.click(toggle)
    await flushPromises()

    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(getByText('Pipeline Punch')).toBeTruthy()
    expect(queryByText('Mango Loco')).toBeNull()

    // Desliga: volta ao modo nacional.
    fireEvent.click(toggle)
    await flushPromises()

    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(getByText('Mango Loco')).toBeTruthy()
    expect(queryByText('Pipeline Punch')).toBeNull()
  })
})
