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

const mockListMonsters = vi.mocked(listMonsters)
const mockListLogs = vi.mocked(listLogs)
const mockGetRanking = vi.mocked(getRanking)
const mockCreateLog = vi.mocked(createLog)

const NOW = '2025-05-06T15:00:00.000Z'

const sourceMonster: Monster = {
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

const sourceLog: ConsumptionLog = {
  id: 1,
  monster_id: 1,
  consumed_at: '2025-05-01T12:00:00.000Z',
  situation: 'na academia',
  volume_ml: 500,
  photo_data: null,
  created_at: '2025-05-01T12:00:00.000Z',
}

// Flush das promessas pendentes (load() e createLog) com o relógio congelado.
async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(NOW))
  mockListMonsters.mockResolvedValue([sourceMonster])
  mockListLogs.mockResolvedValue([sourceLog])
  mockGetRanking.mockResolvedValue([sourceMonster])
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  cleanup()
})

describe('DiaryPage — "Tomei de novo"', () => {
  it('reusa situação e volume do registro-fonte e usa o horário atual', async () => {
    mockCreateLog.mockResolvedValue({
      ...sourceLog,
      id: 2,
      consumed_at: NOW,
      created_at: NOW,
    })

    const { getByLabelText } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByLabelText('Tomar de novo'))
    await flushPromises()

    expect(mockCreateLog).toHaveBeenCalledTimes(1)
    expect(mockCreateLog).toHaveBeenCalledWith({
      monster_id: 1,
      situation: 'na academia',
      volume_ml: 500,
      consumed_at: NOW,
      photo_data: null,
    })
  })

  it('desabilita o botão enquanto a requisição está em andamento', async () => {
    let resolveCreate: (log: ConsumptionLog) => void = () => {}
    mockCreateLog.mockImplementation(
      () =>
        new Promise<ConsumptionLog>((resolve) => {
          resolveCreate = resolve
        }),
    )

    const { getByLabelText } = render(<DiaryPage />)
    await flushPromises()

    const repeatButton = getByLabelText('Tomar de novo') as HTMLButtonElement
    fireEvent.click(repeatButton)
    await flushPromises()

    // Enquanto a promise de createLog não resolve, o botão fica desabilitado.
    expect(repeatButton.disabled).toBe(true)

    await act(async () => {
      resolveCreate({ ...sourceLog, id: 2, consumed_at: NOW, created_at: NOW })
      await Promise.resolve()
    })
  })
})
