import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import MonsterSelect from './MonsterSelect'
import type { Monster } from '../types'

afterEach(() => {
  cleanup()
})

function makeMonster(overrides: Partial<Monster> = {}): Monster {
  return {
    id: 1,
    name: 'Monster Teste',
    line: null,
    color: null,
    flavor: null,
    caffeine_mg: null,
    volume_ml: null,
    calories: null,
    sugar_g: null,
    country: null,
    photo_url: null,
    background_image: null,
    created_at: '2026-01-01T00:00:00Z',
    review: null,
    ...overrides,
  }
}

describe('MonsterSelect', () => {
  it('renderiza a bolinha de cor e o nome do monster selecionado', () => {
    const mango = makeMonster({ id: 1, name: 'Mango Loco', color: '#f5a623' })
    const { getByText, container } = render(
      <MonsterSelect
        monsters={[mango]}
        value={1}
        onChange={() => {}}
        aria-label="Qual Monster?"
      />,
    )

    expect(getByText('Mango Loco')).toBeTruthy()
    const dot = container.querySelector('span[aria-hidden]') as HTMLElement
    expect(dot).not.toBeNull()
    expect(dot.style.backgroundColor).toBe('rgb(245, 166, 35)')
  })

  it('usa o fallback #171717 quando color é null, sem quebrar', () => {
    const noColor = makeMonster({ id: 1, name: 'Sem Cor', color: null })
    const { container } = render(
      <MonsterSelect monsters={[noColor]} value={1} onChange={() => {}} />,
    )

    const dot = container.querySelector('span[aria-hidden]') as HTMLElement
    expect(dot).not.toBeNull()
    expect(dot.style.backgroundColor).toBe('rgb(23, 23, 23)')
  })

  it('abre a lista e chama onChange com o id correto ao clicar numa opção', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const onChange = vi.fn()
    const { getByText, getByRole } = render(
      <MonsterSelect
        monsters={[a, b]}
        value={1}
        onChange={onChange}
        aria-label="Qual Monster?"
      />,
    )

    fireEvent.click(getByRole('button', { name: 'Qual Monster?' }))
    fireEvent.click(getByText('Bolt'))

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(2)
  })

  it('expõe role listbox/option e o aria-label no trigger (acessibilidade)', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const { getByRole, getAllByRole } = render(
      <MonsterSelect
        monsters={[a, b]}
        value={1}
        onChange={() => {}}
        aria-label="Qual Monster?"
      />,
    )

    const trigger = getByRole('button', { name: 'Qual Monster?' })
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')

    fireEvent.click(trigger)
    expect(getByRole('listbox')).toBeTruthy()
    expect(getAllByRole('option')).toHaveLength(2)
  })
})
