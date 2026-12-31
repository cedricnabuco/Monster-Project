import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import type { ConsumptionLog, Monster } from '../types'

// Round-trip da correção de fuso (bug "+3h adiantado" no diário).
//
// Com a correção do backend, a API passa a enviar datetimes COM marcador UTC
// (ex.: "2026-10-30T16:17:00Z"). Estes testes provam que, dado esse valor:
//   (a) a exibição no diário mostra o horário/dia LOCAL corretos (13:17, 30/10
//       em UTC-3), sem adiantar 3h nem pular pro dia seguinte;
//   (b) abrir a edição e salvar SEM mudar o horário NÃO envia consumed_at no
//       PATCH (sem drift); mudar o horário envia o instante UTC correto.
//   (c) os helpers de leitura (toLocalInputValue, toLocalDayKey) convertem o
//       valor Z pro fuso local corretamente.
//
// Ambiente: Vitest com TZ=America/Sao_Paulo (UTC-3) via cross-env/setup.ts.

vi.mock('../api/client', () => ({
  listMonsters: vi.fn(),
  listLogs: vi.fn(),
  getRanking: vi.fn(),
  createLog: vi.fn(),
  updateLog: vi.fn(),
  deleteLog: vi.fn(),
}))

import { getRanking, listLogs, listMonsters, updateLog } from '../api/client'
import DiaryPage, { toLocalDayKey } from './DiaryPage'
import { toLocalInputValue } from '../components/LogEntryForm'

const mockListMonsters = vi.mocked(listMonsters)
const mockListLogs = vi.mocked(listLogs)
const mockGetRanking = vi.mocked(getRanking)
const mockUpdateLog = vi.mocked(updateLog)

// Instante real: 16:17 UTC = 13:17 local em UTC-3, dia local 30/10/2026.
const UTC_INSTANT = '2026-10-30T16:17:00Z'

const monster: Monster = {
  id: 1,
  name: 'Ultra Peachy Keen',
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
  created_at: '2026-01-01T00:00:00Z',
  review: null,
}

const log: ConsumptionLog = {
  id: 18,
  monster_id: 1,
  consumed_at: UTC_INSTANT,
  situation: null,
  volume_ml: null,
  photo_data: null,
  created_at: UTC_INSTANT,
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

beforeEach(() => {
  mockListMonsters.mockResolvedValue([monster])
  mockListLogs.mockResolvedValue([log])
  mockGetRanking.mockResolvedValue([monster])
})

afterEach(() => {
  vi.clearAllMocks()
  cleanup()
})

describe('DiaryPage round-trip de fuso — helpers de leitura', () => {
  it('toLocalInputValue converte 16:17 UTC para 13:17 local', () => {
    expect(toLocalInputValue(new Date(UTC_INSTANT))).toBe('2026-10-30T13:17')
  })

  it('toLocalDayKey agrupa 16:17 UTC no dia local 30/10', () => {
    expect(toLocalDayKey(UTC_INSTANT)).toBe('2026-10-30')
  })
})

describe('DiaryPage round-trip de fuso — exibição', () => {
  it('mostra o horário local 13:17 e o cabeçalho do dia 30/10 (sem adiantar 3h)', async () => {
    const { getByText, queryByText } = render(<DiaryPage />)
    await flushPromises()

    expect(getByText('13:17')).toBeTruthy()
    // Não deve exibir o horário adiantado (19:17) do bug original.
    expect(queryByText('19:17')).toBeNull()
    // Cabeçalho do dia local: 30 de outubro de 2026.
    expect(getByText(/30 de outubro de 2026/i)).toBeTruthy()
  })
})

describe('DiaryPage round-trip de fuso — edição sem drift', () => {
  it('salvar sem alterar o horário NÃO envia consumed_at no PATCH', async () => {
    mockUpdateLog.mockResolvedValue({ ...log })

    const { getByLabelText, getByText } = render(<DiaryPage />)
    await flushPromises()

    // Abre o modal (clique no card) e entra em edição.
    fireEvent.click(getByLabelText('Ver consumo de Ultra Peachy Keen'))
    fireEvent.click(getByLabelText('Editar consumo'))

    // Salva sem tocar em nenhum campo.
    fireEvent.click(getByText('Salvar'))
    await flushPromises()

    expect(mockUpdateLog).toHaveBeenCalledTimes(1)
    const [, payload] = mockUpdateLog.mock.calls[0]
    // Sem drift: consumed_at não faz parte do payload (nada mudou).
    expect(payload).not.toHaveProperty('consumed_at')
  })

  it('mudar o horário para 14:00 local envia o instante UTC correto (17:00Z)', async () => {
    mockUpdateLog.mockResolvedValue({ ...log })

    const { getByLabelText, getByText, container } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByLabelText('Ver consumo de Ultra Peachy Keen'))
    fireEvent.click(getByLabelText('Editar consumo'))

    const whenInput = container.querySelector(
      'input[type="datetime-local"]',
    ) as HTMLInputElement
    // O valor inicial deve ser o horário local (13:17), não 16:17 nem 19:17.
    expect(whenInput.value).toBe('2026-10-30T13:17')

    fireEvent.change(whenInput, { target: { value: '2026-10-30T14:00' } })
    fireEvent.click(getByText('Salvar'))
    await flushPromises()

    expect(mockUpdateLog).toHaveBeenCalledTimes(1)
    const [, payload] = mockUpdateLog.mock.calls[0]
    // 14:00 local em UTC-3 = 17:00 UTC.
    expect(payload.consumed_at).toBe('2026-10-30T17:00:00.000Z')
  })
})
