import { describe, it, expect, afterEach, vi, beforeEach } from 'vitest'
import { render, cleanup, fireEvent, waitFor } from '@testing-library/react'
import PhotoInput from './PhotoInput'

// Mocka o processamento de imagem para controlar resolução/rejeição sem tocar
// em canvas/createImageBitmap (indisponíveis/instáveis no jsdom).
const fileToResizedDataUrl = vi.fn()
vi.mock('../utils/imageResize', () => ({
  fileToResizedDataUrl: (...args: unknown[]) => fileToResizedDataUrl(...args),
}))

const FIXED_DATA_URL = 'data:image/jpeg;base64,FIXED_RESIZED'

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  fileToResizedDataUrl.mockReset()
})

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getInput(root: HTMLElement): HTMLInputElement {
  const input = root.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('input de arquivo não encontrado')
  return input
}

// Dispara a seleção de um arquivo no input de forma compatível com jsdom.
function selectFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [file],
  })
  fireEvent.change(input)
}

function makeFile(name = 'foto.jpg'): File {
  return new File(['conteudo'], name, { type: 'image/jpeg' })
}

// ---------------------------------------------------------------------------
// Atributos do input (1.5)
// ---------------------------------------------------------------------------

describe('PhotoInput - atributos do input', () => {
  // Validates: Requirements 1.5
  it('tem accept="image/*" e capture="environment"', () => {
    const { container } = render(
      <PhotoInput value={null} onChange={() => {}} />,
    )
    const input = getInput(container)

    expect(input.getAttribute('accept')).toBe('image/*')
    expect(input.getAttribute('capture')).toBe('environment')
  })
})

// ---------------------------------------------------------------------------
// Prévia da foto (1.2, 1.6)
// ---------------------------------------------------------------------------

describe('PhotoInput - prévia', () => {
  // Validates: Requirements 1.2
  it('renderiza a prévia <img> com o src da data URL quando value é fornecido', () => {
    const { container } = render(
      <PhotoInput value={FIXED_DATA_URL} onChange={() => {}} />,
    )
    const img = container.querySelector<HTMLImageElement>('img')

    expect(img).not.toBeNull()
    expect(img?.getAttribute('src')).toBe(FIXED_DATA_URL)
  })

  // Validates: Requirements 1.2
  it('não renderiza prévia quando value é null', () => {
    const { container } = render(
      <PhotoInput value={null} onChange={() => {}} />,
    )

    expect(container.querySelector('img')).toBeNull()
  })

  // Validates: Requirements 1.6
  it('clicar em "Remover" chama onChange(null)', () => {
    const onChange = vi.fn()
    const { getByText } = render(
      <PhotoInput value={FIXED_DATA_URL} onChange={onChange} />,
    )

    fireEvent.click(getByText('Remover'))

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(null)
  })
})

// ---------------------------------------------------------------------------
// Seleção de arquivo (1.2, 1.9)
// ---------------------------------------------------------------------------

describe('PhotoInput - seleção de arquivo', () => {
  // Validates: Requirements 1.2
  it('arquivo válido é processado e onChange recebe a data URL resultante', async () => {
    fileToResizedDataUrl.mockResolvedValue(FIXED_DATA_URL)
    const onChange = vi.fn()
    const { container } = render(
      <PhotoInput value={null} onChange={onChange} />,
    )

    selectFile(getInput(container), makeFile())

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(FIXED_DATA_URL)
    })
    expect(fileToResizedDataUrl).toHaveBeenCalledTimes(1)
  })

  // Validates: Requirements 1.9
  it('arquivo inválido exibe erro e não chama onChange com data URL', async () => {
    fileToResizedDataUrl.mockRejectedValue(new Error('imagem inválida'))
    const onChange = vi.fn()
    const { container, findByRole } = render(
      <PhotoInput value={null} onChange={onChange} />,
    )

    selectFile(getInput(container), makeFile('quebrada.jpg'))

    const alert = await findByRole('alert')
    expect(alert.textContent).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()
  })
})
