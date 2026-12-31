import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import type { ConsumptionLog, Monster } from '../types'

// Cobre o fluxo novo do diário: o card é clicável e abre um MODAL de detalhe
// (visualização só leitura). Dali se entra em edição ou se apaga o registro.
// O botão "Tomar de novo" fica no card e NÃO abre o modal.

vi.mock('../api/client', () => ({
  listMonsters: vi.fn(),
  listLogs: vi.fn(),
  getRanking: vi.fn(),
  createLog: vi.fn(),
  updateLog: vi.fn(),
  deleteLog: vi.fn(),
}))

import {
  createLog,
  deleteLog,
  getRanking,
  listLogs,
  listMonsters,
} from '../api/client'
import DiaryPage from './DiaryPage'

const mockListMonsters = vi.mocked(listMonsters)
const mockListLogs = vi.mocked(listLogs)
const mockGetRanking = vi.mocked(getRanking)
const mockCreateLog = vi.mocked(createLog)
const mockDeleteLog = vi.mocked(deleteLog)

const PHOTO = 'data:image/jpeg;base64,FOTO'

const monster: Monster = {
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

const log: ConsumptionLog = {
  id: 7,
  monster_id: 1,
  consumed_at: '2025-05-28T12:00:00.000Z',
  situation: 'na academia',
  volume_ml: 500,
  photo_data: PHOTO,
  created_at: '2025-05-28T12:00:00.000Z',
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

describe('DiaryPage — modal de detalhe/edição do card', () => {
  it('clicar no card abre o modal de visualização com dados e foto', async () => {
    const { getByLabelText, getByRole, getByText, queryByLabelText } = render(
      <DiaryPage />,
    )
    await flushPromises()

    // Antes do clique, o modal (botões Editar/Apagar) não está presente.
    expect(queryByLabelText('Editar consumo')).toBeNull()

    fireEvent.click(getByLabelText('Ver consumo de Mango Loco'))

    // Modo visualização: dados em só leitura + foto + botões Editar/Apagar.
    // O texto da situação aparece também no card atrás, então restringimos a
    // asserção ao conteúdo do dialog.
    const dialog = getByRole('dialog')
    expect(dialog).toBeTruthy()
    expect(dialog.textContent).toContain('na academia')
    expect(dialog.textContent).toContain('500 mL')
    const img = dialog.querySelector<HTMLImageElement>('img')
    expect(img?.getAttribute('src')).toBe(PHOTO)
    expect(getByLabelText('Editar consumo')).toBeTruthy()
    expect(getByText('Apagar')).toBeTruthy()
  })

  it('o botão "Tomar de novo" não abre o modal (fica no card)', async () => {
    mockCreateLog.mockResolvedValue({ ...log, id: 8 })

    const { getByLabelText, queryByRole } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByLabelText('Tomar de novo'))
    await flushPromises()

    // "Tomar de novo" cria um log, mas NÃO abre o modal de detalhe.
    expect(mockCreateLog).toHaveBeenCalledTimes(1)
    expect(queryByRole('dialog')).toBeNull()
  })

  it('abrir com Enter pelo teclado também abre o modal', async () => {
    const { getByLabelText, getByRole } = render(<DiaryPage />)
    await flushPromises()

    const card = getByLabelText('Ver consumo de Mango Loco')
    fireEvent.keyDown(card, { key: 'Enter' })

    expect(getByRole('dialog')).toBeTruthy()
  })

  it('Apagar pede confirmação, chama deleteLog e fecha o modal', async () => {
    mockDeleteLog.mockResolvedValue(undefined)

    const { getByLabelText, getByText, queryByRole } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByLabelText('Ver consumo de Mango Loco'))
    // Botão "Apagar" dentro do modal de visualização abre o ConfirmDialog.
    fireEvent.click(getByText('Apagar'))

    // Confirma a exclusão no ConfirmDialog (confirmLabel = "Apagar").
    const confirmDialog = getByText('Apagar consumo?').closest('[role="dialog"]')
    expect(confirmDialog).toBeTruthy()
    const confirmButton = Array.from(
      confirmDialog!.querySelectorAll('button'),
    ).find((b) => b.textContent === 'Apagar')!
    fireEvent.click(confirmButton)
    await flushPromises()

    expect(mockDeleteLog).toHaveBeenCalledTimes(1)
    expect(mockDeleteLog).toHaveBeenCalledWith(7)
    // Modal de detalhe some após apagar.
    expect(queryByRole('dialog')).toBeNull()
  })

  it('Cancelar na edição volta ao modo visualização sem chamar updateLog', async () => {
    const { updateLog } = await import('../api/client')
    const mockUpdateLog = vi.mocked(updateLog)

    const { getByLabelText, getByText, getByRole } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByLabelText('Ver consumo de Mango Loco'))
    fireEvent.click(getByLabelText('Editar consumo'))
    // Em edição aparece o form (campo "Qual Monster?").
    expect(getByLabelText('Qual Monster?')).toBeTruthy()

    fireEvent.click(getByText('Cancelar'))
    await flushPromises()

    // Voltou à visualização (modal aberto), sem persistir nada.
    expect(mockUpdateLog).not.toHaveBeenCalled()
    expect(getByRole('dialog')).toBeTruthy()
    expect(getByLabelText('Editar consumo')).toBeTruthy()
  })
})
