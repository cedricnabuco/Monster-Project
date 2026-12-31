import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'

// O componente lê VITE_APP_PASSWORD no load do módulo, então fixamos o env
// ANTES de importar e recarregamos os módulos a cada teste.
const SENHA = 'segredo123'

async function renderGate(onUnlock: () => void) {
  vi.stubEnv('VITE_APP_PASSWORD', SENHA)
  vi.resetModules()
  const { default: PasswordGate } = await import('./PasswordGate')
  return render(<PasswordGate onUnlock={onUnlock} />)
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('PasswordGate', () => {
  it('senha errada mostra erro e não chama onUnlock', async () => {
    const onUnlock = vi.fn()
    const { getByLabelText, getByRole } = await renderGate(onUnlock)

    fireEvent.change(getByLabelText('Senha'), { target: { value: 'errada' } })
    fireEvent.click(getByRole('button', { name: 'Entrar' }))

    expect(getByRole('alert').textContent).toContain('Senha incorreta')
    expect(onUnlock).not.toHaveBeenCalled()
  })

  it('senha certa chama onUnlock', async () => {
    const onUnlock = vi.fn()
    const { getByLabelText, getByRole } = await renderGate(onUnlock)

    fireEvent.change(getByLabelText('Senha'), { target: { value: SENHA } })
    fireEvent.click(getByRole('button', { name: 'Entrar' }))

    expect(onUnlock).toHaveBeenCalledTimes(1)
  })

  it('submete por Enter (submit do form)', async () => {
    const onUnlock = vi.fn()
    const { getByLabelText, getByRole } = await renderGate(onUnlock)

    fireEvent.change(getByLabelText('Senha'), { target: { value: SENHA } })
    fireEvent.submit(getByRole('form', { name: 'Acesso ao app' }))

    expect(onUnlock).toHaveBeenCalledTimes(1)
  })
})
