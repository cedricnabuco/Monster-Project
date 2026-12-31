import { afterEach, describe, expect, it, vi } from 'vitest'
import { isUnlocked, lock, REMEMBER_MS, unlock } from './authGate'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('authGate', () => {
  it('sem marcador → bloqueado', () => {
    expect(isUnlocked()).toBe(false)
  })

  it('marcar e ler → desbloqueado', () => {
    unlock()
    expect(isUnlocked()).toBe(true)
  })

  it('respeita a janela de 30 dias (dentro → desbloqueado, depois → bloqueado)', () => {
    const t0 = 1_000_000_000_000
    unlock(t0)
    // Um dia antes de expirar: ainda desbloqueado.
    expect(isUnlocked(t0 + REMEMBER_MS - 24 * 60 * 60 * 1000)).toBe(true)
    // Um instante após expirar: bloqueado.
    expect(isUnlocked(t0 + REMEMBER_MS + 1)).toBe(false)
  })

  it('marcador expirado (gravado no passado) → bloqueado', () => {
    const t0 = 1_000_000_000_000
    unlock(t0 - REMEMBER_MS - 1) // expiração já no passado em relação a t0
    expect(isUnlocked(t0)).toBe(false)
  })

  it('lock() remove o marcador → bloqueado', () => {
    unlock()
    expect(isUnlocked()).toBe(true)
    lock()
    expect(isUnlocked()).toBe(false)
  })

  it('valor corrompido no storage → bloqueado', () => {
    localStorage.setItem('monster.auth.unlocked', 'não é número')
    expect(isUnlocked()).toBe(false)
  })

  it('storage lançando exceção → não quebra, retorna bloqueado', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage indisponível')
    })
    expect(isUnlocked()).toBe(false)
  })
})
