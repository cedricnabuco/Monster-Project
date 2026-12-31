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

// Mocka o processamento de imagem para controlar a data URL resultante sem
// tocar em canvas/createImageBitmap (padrão do PhotoInput.test.tsx).
const fileToResizedDataUrl = vi.fn()
vi.mock('../utils/imageResize', () => ({
  fileToResizedDataUrl: (...args: unknown[]) => fileToResizedDataUrl(...args),
}))

import { getRanking, listLogs, listMonsters, updateLog } from '../api/client'
import DiaryPage from './DiaryPage'

const mockListMonsters = vi.mocked(listMonsters)
const mockListLogs = vi.mocked(listLogs)
const mockGetRanking = vi.mocked(getRanking)
const mockUpdateLog = vi.mocked(updateLog)

const EXISTING_PHOTO = 'data:image/jpeg;base64,EXISTING'
const NEW_PHOTO = 'data:image/jpeg;base64,NEW_RESIZED'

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

// Registro-fonte já COM foto, para cobrir troca e remoção na edição inline.
const logWithPhoto: ConsumptionLog = {
  id: 1,
  monster_id: 1,
  consumed_at: '2025-05-28T12:00:00.000Z',
  situation: 'na academia',
  volume_ml: 500,
  photo_data: EXISTING_PHOTO,
  created_at: '2025-05-28T12:00:00.000Z',
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

function getFileInput(root: HTMLElement): HTMLInputElement {
  const input = root.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('input de arquivo não encontrado')
  return input
}

function selectFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [file],
  })
  fireEvent.change(input)
}

beforeEach(() => {
  fileToResizedDataUrl.mockReset()
  mockListMonsters.mockResolvedValue([monster])
  mockListLogs.mockResolvedValue([logWithPhoto])
  mockGetRanking.mockResolvedValue([monster])
})

afterEach(() => {
  vi.clearAllMocks()
  cleanup()
})

describe('DiaryPage — edição com foto (via modal)', () => {
  // Validates: Requirements 3.1, 3.3
  it('trocar a foto envia o novo photo_data no PATCH', async () => {
    fileToResizedDataUrl.mockResolvedValue(NEW_PHOTO)
    mockUpdateLog.mockResolvedValue({ ...logWithPhoto, photo_data: NEW_PHOTO })

    const { getByLabelText, getByText, container } = render(<DiaryPage />)
    await flushPromises()

    // Abre o modal (clicando no card) e entra em edição; a foto atual deve
    // estar na prévia do PhotoInput (3.1).
    fireEvent.click(getByLabelText('Ver consumo de Mango Loco'))
    fireEvent.click(getByLabelText('Editar consumo'))
    const preview = container.querySelector<HTMLImageElement>('img')
    expect(preview?.getAttribute('src')).toBe(EXISTING_PHOTO)

    // Seleciona uma nova imagem (PhotoInput resolve com a data URL nova).
    selectFile(getFileInput(container), new File(['x'], 'nova.jpg', { type: 'image/jpeg' }))
    await flushPromises()

    fireEvent.click(getByText('Salvar'))
    await flushPromises()

    expect(mockUpdateLog).toHaveBeenCalledTimes(1)
    const [id, payload] = mockUpdateLog.mock.calls[0]
    expect(id).toBe(1)
    expect(payload.photo_data).toBe(NEW_PHOTO)
  })

  // Validates: Requirements 3.4
  it('remover a foto envia photo_data: null no PATCH', async () => {
    mockUpdateLog.mockResolvedValue({ ...logWithPhoto, photo_data: null })

    const { getByLabelText, getByText } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByLabelText('Ver consumo de Mango Loco'))
    fireEvent.click(getByLabelText('Editar consumo'))

    // "Remover" descarta a foto atual (edição → photo_data null).
    fireEvent.click(getByText('Remover'))
    await flushPromises()

    fireEvent.click(getByText('Salvar'))
    await flushPromises()

    expect(mockUpdateLog).toHaveBeenCalledTimes(1)
    const [id, payload] = mockUpdateLog.mock.calls[0]
    expect(id).toBe(1)
    expect(payload).toHaveProperty('photo_data', null)
  })

  // Validates: Requirements 3.3 (sem mudança na foto → não envia photo_data)
  it('salvar sem tocar na foto NÃO envia photo_data no PATCH', async () => {
    mockUpdateLog.mockResolvedValue({ ...logWithPhoto })

    const { getByLabelText, getByText } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByLabelText('Ver consumo de Mango Loco'))
    fireEvent.click(getByLabelText('Editar consumo'))
    fireEvent.click(getByText('Salvar'))
    await flushPromises()

    expect(mockUpdateLog).toHaveBeenCalledTimes(1)
    const [, payload] = mockUpdateLog.mock.calls[0]
    expect(payload).not.toHaveProperty('photo_data')
  })
})

// O atalho de 1 toque (handleQuickLog) e o "Tomei de novo" (handleRepeat)
// nunca enviam foto. Estes casos reforçam o payload exato para um registro-fonte
// que POSSUI foto, garantindo que a foto não vaza para o novo registro (4.1,4.2).
describe('DiaryPage — fluxos rápidos não enviam foto', () => {
  // Validates: Requirements 4.2
  it('"Tomei de novo" de um registro com foto cria o novo com photo_data: null', async () => {
    const { createLog } = await import('../api/client')
    const mockCreateLog = vi.mocked(createLog)
    mockCreateLog.mockResolvedValue({
      ...logWithPhoto,
      id: 2,
      photo_data: null,
    })

    const { getByLabelText } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByLabelText('Tomar de novo'))
    await flushPromises()

    expect(mockCreateLog).toHaveBeenCalledTimes(1)
    const payload = mockCreateLog.mock.calls[0][0]
    expect(payload.photo_data).toBeNull()
    expect(payload.monster_id).toBe(1)
  })

  // Validates: Requirements 4.1
  it('atalho de 1 toque cria o registro com photo_data: null', async () => {
    const { createLog } = await import('../api/client')
    const mockCreateLog = vi.mocked(createLog)
    mockCreateLog.mockResolvedValue({
      ...logWithPhoto,
      id: 3,
      photo_data: null,
    })

    const { getByText, getAllByText } = render(<DiaryPage />)
    await flushPromises()

    fireEvent.click(getByText('Registrar consumo'))

    // O atalho da Mango Loco (não o trigger do seletor, que tem haspopup).
    const shortcut = getAllByText('Mango Loco')
      .map((el) => el.closest('button'))
      .find(
        (btn): btn is HTMLButtonElement =>
          btn != null && btn.getAttribute('aria-haspopup') !== 'listbox',
      )
    if (!shortcut) throw new Error('Atalho "Mango Loco" não encontrado')

    fireEvent.click(shortcut)
    await flushPromises()

    expect(mockCreateLog).toHaveBeenCalledTimes(1)
    const payload = mockCreateLog.mock.calls[0][0]
    expect(payload.photo_data).toBeNull()
  })
})
