import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// O gate lê o estado de "lembrado" via authGate.isUnlocked. Controlamos esse
// valor por teste. A senha configurada não importa aqui (o gate aparece ou não
// conforme o marcador).
vi.mock('./utils/authGate', () => ({
  isUnlocked: vi.fn(),
  unlock: vi.fn(),
  lock: vi.fn(),
}))

// Evita fetch real do Layout (getStreaks) e das páginas ao montar o app.
vi.mock('./api/client', () => ({
  getStreaks: vi.fn().mockResolvedValue({ current_streak: 0, best_streak: 0 }),
  listMonsters: vi.fn().mockResolvedValue([]),
  listLogs: vi.fn().mockResolvedValue([]),
}))

import App from './App'
import { isUnlocked } from './utils/authGate'

function renderApp() {
  return render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
})

describe('App (cadeado)', () => {
  it('sem marcador → mostra a tela de senha', () => {
    vi.mocked(isUnlocked).mockReturnValue(false)
    renderApp()
    expect(screen.getByText('Digite a senha')).toBeTruthy()
    // A navegação do app não deve estar presente atrás do gate.
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('com marcador válido → mostra o app (sem a tela de senha)', () => {
    vi.mocked(isUnlocked).mockReturnValue(true)
    renderApp()
    expect(screen.queryByText('Digite a senha')).toBeNull()
    // Navegação do app visível quando desbloqueado.
    expect(screen.getByRole('navigation')).toBeTruthy()
  })
})
