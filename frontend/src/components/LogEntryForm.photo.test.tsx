import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import type { ConsumptionLogCreate, Monster } from '../types'
import LogEntryForm from './LogEntryForm'

// Mocka o processamento de imagem para controlar a data URL resultante sem
// tocar em canvas/createImageBitmap (indisponíveis/instáveis no jsdom), igual
// ao padrão do PhotoInput.test.tsx.
const fileToResizedDataUrl = vi.fn()
vi.mock('../utils/imageResize', () => ({
  fileToResizedDataUrl: (...args: unknown[]) => fileToResizedDataUrl(...args),
}))

const FIXED_DATA_URL = 'data:image/jpeg;base64,FIXED_RESIZED'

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
})

afterEach(() => {
  cleanup()
})

describe('LogEntryForm — foto no payload de criação', () => {
  // Validates: Requirements 1.7
  it('submeter COM foto envia a data URL em photo_data', async () => {
    fileToResizedDataUrl.mockResolvedValue(FIXED_DATA_URL)
    const onSubmit = vi.fn<(payload: ConsumptionLogCreate) => Promise<void>>(() =>
      Promise.resolve(),
    )

    const { container, getByText } = render(
      <LogEntryForm monsters={[mango]} onSubmit={onSubmit} />,
    )

    // Seleciona uma imagem; o PhotoInput resolve com a data URL fixa.
    selectFile(getFileInput(container), new File(['x'], 'foto.jpg', { type: 'image/jpeg' }))
    await waitFor(() => {
      // A prévia aparece quando o photoData é aplicado no estado do form.
      expect(container.querySelector('img')).not.toBeNull()
    })

    fireEvent.click(getByText('Confirmar'))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })
    const payload = onSubmit.mock.calls[0][0]
    expect(payload.photo_data).toBe(FIXED_DATA_URL)
    expect(payload.monster_id).toBe(1)
  })

  // Validates: Requirements 1.8
  it('submeter SEM foto envia photo_data: null', async () => {
    const onSubmit = vi.fn<(payload: ConsumptionLogCreate) => Promise<void>>(() =>
      Promise.resolve(),
    )

    const { getByText } = render(
      <LogEntryForm monsters={[mango]} onSubmit={onSubmit} />,
    )

    fireEvent.click(getByText('Confirmar'))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })
    const payload = onSubmit.mock.calls[0][0]
    expect(payload.photo_data).toBeNull()
    // Processamento de imagem nunca foi chamado (nenhum arquivo escolhido).
    expect(fileToResizedDataUrl).not.toHaveBeenCalled()
  })
})
