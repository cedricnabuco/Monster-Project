import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import type { ConsumptionLog, Monster } from '../types'

// Mock da camada de API usada pela DiaryPage.
vi.mock('../api/client', () => ({
  listMonsters: vi.fn(),
  listLogs: vi.fn(),
  getRanking: vi.fn(),
  createLog: vi.fn(),
  updateLog: vi.fn(),
  deleteLog: vi.fn(),
}))

import { createLog, getRanking, listLogs, listMonsters } from '../api/client'
import DiaryPage from './DiaryPage'

// O nome "Mango Loco" aparece em dois lugares dentro da modal: no atalho de
// 1 toque e no trigger do MonsterSelect (que tem aria-haspopup="listbox"). Este
// helper retorna o botão do ATALHO (o que NÃO é o trigger do seletor).
function findShortcutButton(
  getAllByText: (text: string) => HTMLElement[],
  name: string,
): HTMLButtonElement {
  const match = getAllByText(name)
    .map((el) => el.closest('button'))
    .find(
      (btn): btn is HTMLButtonElement =>
        btn != null && btn.getAttribute('aria-haspopup') !== 'listbox',
    )
  if (!match) throw new Error(`Atalho "${name}" não encontrado`)
  return match
}

const mockListMonsters = vi.mocked(listMonsters)
const mockListLogs = vi.mocked(listLogs)
const mockGetRanking = vi.mocked(getRanking)
const mockCreateLog = vi.mocked(createLog)

const NOW = '2025-05-30T15:00:00.000Z'

const mango: Monster = {
  id: 1,
  name: 'Mango Loco',
  line: null,
  color: '#f5a623',
  flavor: null,
  caffeine_mg: null,
  volume_ml: 473,
  calories: null,
  sugar_g: null,
  country: null,
  photo_url: null,
  background_image: null,
  created_at: '2025-01-01T00:00:00.000Z',
  review: null,
}

const recentLog: ConsumptionLog = {
  id: 1,
  monster_id: 1,
  consumed_at: '2025-05-28T12:00:00.000Z',
  situation: 'na academia',
  volume_ml: 500,
  photo_data: null,
  created_at: '2025-05-28T12:00:00.000Z',
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(NOW))
  mockListMonsters.mockResolvedValue([mango])
  mockListLogs.mockResolvedValue([recentLog])
  mockGetRanking.mockResolvedValue([mango])
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  cleanup()
})

describe('DiaryPage — atalho de 1 toque (mais consumidas)', () => {
  it('registra a lata crua (agora, sem situação/volume) e fecha a modal', async () => {
    mockCreateLog.mockResolvedValue({
      id: 2,
      monster_id: 1,
      consumed_at: NOW,
      situation: null,
      volume_ml: null,
      photo_data: null,
      created_at: NOW,
    })

    const { getByText, getAllByText, queryByRole } = render(<DiaryPage />)
    await flushPromises()

    // Abre a modal.
    fireEvent.click(getByText('Registrar consumo'))
    expect(queryByRole('dialog')).not.toBeNull()

    // Clica no atalho da Mango Loco (aparece nos "mais consumidas").
    fireEvent.click(findShortcutButton(getAllByText, 'Mango Loco'))
    await flushPromises()

    expect(mockCreateLog).toHaveBeenCalledTimes(1)
    expect(mockCreateLog).toHaveBeenCalledWith({
      monster_id: 1,
      situation: null,
      volume_ml: null,
      consumed_at: NOW,
      photo_data: null,
    })
    // A modal fecha após o sucesso.
    expect(queryByRole('dialog')).toBeNull()
  })

  it('desabilita o atalho enquanto o POST está em andamento', async () => {
    let resolveCreate: (log: ConsumptionLog) => void = () => {}
    mockCreateLog.mockImplementation(
      () =>
        new Promise<ConsumptionLog>((resolve) => {
          resolveCreate = resolve
        }),
    )

    const { getByText, getAllByText } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByText('Registrar consumo'))

    const shortcut = findShortcutButton(getAllByText, 'Mango Loco')
    fireEvent.click(shortcut)
    await flushPromises()

    // Enquanto o createLog não resolve, o atalho fica desabilitado (spinner).
    expect(shortcut.disabled).toBe(true)

    await act(async () => {
      resolveCreate({
        id: 2,
        monster_id: 1,
        consumed_at: NOW,
        situation: null,
        volume_ml: null,
        photo_data: null,
        created_at: NOW,
      })
      await Promise.resolve()
    })
  })
})
