import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { usePersistentState } from './usePersistentState'

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

describe('usePersistentState', () => {
  it('usa o valor inicial quando a chave não existe', () => {
    const { result } = renderHook(() =>
      usePersistentState('k:ausente', { mode: 'national' }),
    )
    expect(result.current[0]).toEqual({ mode: 'national' })
  })

  it('persiste o valor em sessionStorage ao atualizar', () => {
    const { result } = renderHook(() => usePersistentState('k:sort', 'stars'))

    act(() => result.current[1]('name'))

    expect(result.current[0]).toBe('name')
    expect(JSON.parse(sessionStorage.getItem('k:sort')!)).toBe('name')
  })

  it('reidrata a partir do valor salvo numa nova montagem', () => {
    sessionStorage.setItem('k:mode', JSON.stringify('international'))
    const { result } = renderHook(() => usePersistentState('k:mode', 'national'))
    expect(result.current[0]).toBe('international')
  })

  it('cai no inicial quando o JSON armazenado é inválido', () => {
    sessionStorage.setItem('k:corrompido', '{não é json')
    const { result } = renderHook(() =>
      usePersistentState('k:corrompido', 'fallback'),
    )
    expect(result.current[0]).toBe('fallback')
  })

  it('aceita updater funcional como o useState', () => {
    const { result } = renderHook(() => usePersistentState('k:count', 1))
    act(() => result.current[1]((n) => n + 1))
    expect(result.current[0]).toBe(2)
    expect(JSON.parse(sessionStorage.getItem('k:count')!)).toBe(2)
  })
})
