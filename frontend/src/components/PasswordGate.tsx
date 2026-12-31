import { useState } from 'react'
import { unlock } from '../utils/authGate'

// Senha configurada via ambiente (ver frontend/.env.example). Fica embutida no
// bundle — cadeado visual, não proteção real. Se não estiver configurada
// (vazia/ausente), o gate NÃO trava, para não bloquear o dev acidentalmente.
const APP_PASSWORD = (import.meta.env.VITE_APP_PASSWORD ?? '') as string

interface PasswordGateProps {
  // Chamado quando a senha confere (após gravar o "lembrar por 30 dias").
  onUnlock: () => void
}

// Tela de senha única na frente do app. Centralizada, com input de senha, botão
// "Entrar" e mensagem de erro. Submete por Enter (form).
export default function PasswordGate({ onUnlock }: PasswordGateProps) {
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (value === APP_PASSWORD) {
      unlock()
      onUnlock()
    } else {
      setError(true)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-monster-bg p-4">
      <form
        onSubmit={handleSubmit}
        className="card w-full max-w-sm"
        aria-label="Acesso ao app"
      >
        <h1 className="text-center text-xl font-bold text-monster-accent">Monster</h1>
        <p className="mt-1 text-center text-sm text-monster-muted">Digite a senha</p>

        <input
          type="password"
          className="input mt-4"
          value={value}
          autoFocus
          aria-label="Senha"
          placeholder="Senha"
          onChange={(e) => {
            setValue(e.target.value)
            if (error) setError(false)
          }}
        />

        {error && (
          <p role="alert" className="mt-2 text-sm text-red-400">
            Senha incorreta
          </p>
        )}

        <button type="submit" className="btn-primary mt-4 w-full">
          Entrar
        </button>
      </form>
    </div>
  )
}
