import { createContext, useContext } from 'react'

// Expõe a ação de "bloquear" (botão Sair) para telas internas sem prop-drilling
// pelas rotas. Fornecido pelo App; consumido pela StatsPage.
export const LockContext = createContext<() => void>(() => {})

export function useLock(): () => void {
  return useContext(LockContext)
}
