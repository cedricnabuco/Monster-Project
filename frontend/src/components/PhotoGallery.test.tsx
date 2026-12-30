import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import type { GalleryPhoto } from '../types'

// Mocka a camada de API para controlar dados/estados da galeria sem rede.
vi.mock('../api/client', () => ({
  getGalleryPhotos: vi.fn(),
}))

import { getGalleryPhotos } from '../api/client'
import PhotoGallery from './PhotoGallery'

const mockGetGalleryPhotos = vi.mocked(getGalleryPhotos)

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePhoto(overrides: Partial<GalleryPhoto> = {}): GalleryPhoto {
  return {
    id: 1,
    consumed_at: '2026-03-10T14:30:00Z',
    monster_name: 'Mango Loco',
    color: '#ff9900',
    situation: 'Pós-treino',
    photo_data: 'data:image/jpeg;base64,FOTO1',
    ...overrides,
  }
}

// Flush das promessas pendentes do efeito que busca as fotos ao abrir.
async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

async function renderGallery() {
  const onClose = vi.fn()
  const result = render(<PhotoGallery open onClose={onClose} />)
  await flushPromises()
  return { ...result, onClose }
}

beforeEach(() => {
  mockGetGalleryPhotos.mockReset()
})

afterEach(() => {
  cleanup()
})

// ---------------------------------------------------------------------------
// Grade com fotos (5.3)
// ---------------------------------------------------------------------------

describe('PhotoGallery - grade com fotos', () => {
  // Validates: Requirements 5.3
  it('renderiza a grade em 2 colunas com uma miniatura por foto', async () => {
    const photos = [
      makePhoto({ id: 1, monster_name: 'Mango Loco' }),
      makePhoto({ id: 2, monster_name: 'Pipeline Punch' }),
      makePhoto({ id: 3, monster_name: 'Ultra Paradise' }),
    ]
    mockGetGalleryPhotos.mockResolvedValue(photos)

    const { container } = await renderGallery()

    const grid = container.querySelector('ul.grid')
    expect(grid).not.toBeNull()
    expect(grid?.className).toContain('grid-cols-2')

    const imgs = container.querySelectorAll('img')
    expect(imgs).toHaveLength(3)
    expect(imgs[0].getAttribute('src')).toBe('data:image/jpeg;base64,FOTO1')
  })
})

// ---------------------------------------------------------------------------
// Estado vazio (5.4)
// ---------------------------------------------------------------------------

describe('PhotoGallery - estado vazio', () => {
  // Validates: Requirements 5.4
  it('mostra a mensagem de vazio quando não há fotos', async () => {
    mockGetGalleryPhotos.mockResolvedValue([])

    const { getByText, container } = await renderGallery()

    expect(getByText('Nenhuma foto ainda.')).toBeTruthy()
    expect(container.querySelector('ul.grid')).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Estado de erro (5.4)
// ---------------------------------------------------------------------------

describe('PhotoGallery - estado de erro', () => {
  // Validates: Requirements 5.4
  it('mostra o ErrorState quando a busca rejeita', async () => {
    mockGetGalleryPhotos.mockRejectedValue(new Error('falha de rede'))

    const { getByText, container } = await renderGallery()

    expect(getByText('Não foi possível carregar as fotos.')).toBeTruthy()
    expect(container.querySelector('ul.grid')).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Estado de carregamento (opcional)
// ---------------------------------------------------------------------------

describe('PhotoGallery - carregamento', () => {
  it('mostra o estado de carregamento enquanto a busca está pendente', () => {
    // Promessa que nunca resolve: a galeria fica presa no loading.
    mockGetGalleryPhotos.mockReturnValue(new Promise<GalleryPhoto[]>(() => {}))

    const { getByText } = render(<PhotoGallery open onClose={() => {}} />)

    expect(getByText('Carregando fotos…')).toBeTruthy()
  })
})

// ---------------------------------------------------------------------------
// Lightbox: abrir com metadados (6.1)
// ---------------------------------------------------------------------------

describe('PhotoGallery - abrir lightbox', () => {
  // Validates: Requirements 6.1
  it('clicar numa miniatura abre o lightbox com os metadados do registro', async () => {
    const photos = [
      makePhoto({
        id: 7,
        monster_name: 'Pipeline Punch',
        situation: 'No trabalho',
        photo_data: 'data:image/jpeg;base64,FOTO7',
      }),
    ]
    mockGetGalleryPhotos.mockResolvedValue(photos)

    const { container, getByRole } = await renderGallery()

    const thumb = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Ver foto de Pipeline Punch"]',
    )
    expect(thumb).not.toBeNull()
    fireEvent.click(thumb!)

    // Há dois dialogs (o Modal da galeria e o lightbox); selecionamos o do
    // lightbox pelo nome acessível.
    const dialog = getByRole('dialog', { name: 'Foto de Pipeline Punch' })
    // Nome da lata, situação e imagem ampliada nos metadados.
    expect(dialog.textContent).toContain('Pipeline Punch')
    expect(dialog.textContent).toContain('No trabalho')
    const bigImg = dialog.querySelector('img')
    expect(bigImg?.getAttribute('src')).toBe('data:image/jpeg;base64,FOTO7')
    // Data/hora formatada em pt-BR (TZ America/Sao_Paulo no script de teste).
    expect(dialog.textContent).toContain('10/03/2026')
  })

  // Validates: Requirements 6.3
  it('omite a situação no lightbox quando ela é nula', async () => {
    const photos = [makePhoto({ id: 9, situation: null })]
    mockGetGalleryPhotos.mockResolvedValue(photos)

    const { container, getByRole } = await renderGallery()

    fireEvent.click(
      container.querySelector('button[aria-label="Ver foto de Mango Loco"]')!,
    )

    const dialog = getByRole('dialog', { name: 'Foto de Mango Loco' })
    expect(dialog.textContent).toContain('Mango Loco')
    expect(dialog.textContent).not.toContain('Pós-treino')
  })
})

// ---------------------------------------------------------------------------
// Lightbox: fechar (6.4)
// ---------------------------------------------------------------------------

describe('PhotoGallery - fechar lightbox', () => {
  function lightboxLabels(): (string | null)[] {
    return Array.from(document.querySelectorAll('[role="dialog"]')).map((el) =>
      el.getAttribute('aria-label'),
    )
  }

  async function openLightbox() {
    mockGetGalleryPhotos.mockResolvedValue([makePhoto()])
    const result = await renderGallery()
    fireEvent.click(
      result.container.querySelector(
        'button[aria-label="Ver foto de Mango Loco"]',
      )!,
    )
    // Confirma que o lightbox abriu.
    expect(lightboxLabels()).toContain('Foto de Mango Loco')
    return result
  }

  // Validates: Requirements 6.4
  it('pressionar Escape fecha o lightbox', async () => {
    await openLightbox()

    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => {
      // Resta só o dialog do Modal da galeria; o do lightbox some.
      expect(lightboxLabels()).not.toContain('Foto de Mango Loco')
    })
  })

  // Validates: Requirements 6.4
  it('clicar fora da foto (overlay) fecha o lightbox', async () => {
    await openLightbox()

    const dialog = document.querySelector(
      '[role="dialog"][aria-label="Foto de Mango Loco"]',
    )
    // O overlay é o elemento pai do painel do lightbox; clicar nele fecha.
    const overlay = dialog!.parentElement!
    fireEvent.click(overlay)

    await waitFor(() => {
      expect(lightboxLabels()).not.toContain('Foto de Mango Loco')
    })
  })
})
