import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// O Layout carrega o streak atual no mount; mockamos a API para um valor fixo.
vi.mock('../api/client', () => ({
  getStreaks: vi.fn().mockResolvedValue({ current_streak: 0, longest_streak: 0 }),
}))

import Layout from './Layout'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

// Sonda que expõe a rota atual no DOM, para assertar a navegação por swipe.
function LocationProbe() {
  const location = useLocation()
  return <div data-testid="pathname">{location.pathname}</div>
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Layout>
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </Layout>
    </MemoryRouter>,
  )
}

/** Dispara um swipe horizontal no <main>. direction 'left' avança, 'right' volta. */
function swipeMain(main: Element, direction: 'left' | 'right') {
  const from = direction === 'left' ? 260 : 60
  const to = direction === 'left' ? 60 : 260
  fireEvent.pointerDown(main, { pointerType: 'touch', clientX: from, clientY: 100 })
  const up = new window.PointerEvent('pointerup', {
    bubbles: true,
    clientX: to,
    clientY: 102,
    pointerType: 'touch',
  } as PointerEventInit)
  Object.defineProperty(up, 'timeStamp', { value: 120, configurable: true })
  main.dispatchEvent(up)
}

function getMain(container: HTMLElement): HTMLElement {
  const main = container.querySelector('main')
  if (!main) throw new Error('main não encontrado')
  return main
}

describe('Layout — navegação por swipe entre abas', () => {
  it('swipe para a esquerda em / vai para /ranking', async () => {
    const { container, getByTestId } = renderAt('/')
    swipeMain(getMain(container), 'left')
    await waitFor(() => expect(getByTestId('pathname').textContent).toBe('/ranking'))
  })

  it('swipe para a esquerda percorre a ordem das abas (/ranking -> /diary)', async () => {
    const { container, getByTestId } = renderAt('/ranking')
    swipeMain(getMain(container), 'left')
    await waitFor(() => expect(getByTestId('pathname').textContent).toBe('/diary'))
  })

  it('swipe para a direita volta uma aba (/diary -> /ranking)', async () => {
    const { container, getByTestId } = renderAt('/diary')
    swipeMain(getMain(container), 'right')
    await waitFor(() => expect(getByTestId('pathname').textContent).toBe('/ranking'))
  })

  it('swipe para a direita na primeira aba (/) não navega (clamp)', async () => {
    const { container, getByTestId } = renderAt('/')
    swipeMain(getMain(container), 'right')
    // Sem mudança de rota.
    await new Promise((r) => setTimeout(r, 20))
    expect(getByTestId('pathname').textContent).toBe('/')
  })

  it('swipe para a esquerda na última aba (/stats) não navega (clamp)', async () => {
    const { container, getByTestId } = renderAt('/stats')
    swipeMain(getMain(container), 'left')
    await new Promise((r) => setTimeout(r, 20))
    expect(getByTestId('pathname').textContent).toBe('/stats')
  })

  it('swipe numa rota fora da barra (/monsters/1) não navega', async () => {
    const { container, getByTestId } = renderAt('/monsters/1')
    swipeMain(getMain(container), 'left')
    await new Promise((r) => setTimeout(r, 20))
    expect(getByTestId('pathname').textContent).toBe('/monsters/1')
  })
})
