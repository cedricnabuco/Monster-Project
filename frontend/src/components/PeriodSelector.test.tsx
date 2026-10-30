import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import PeriodSelector from './PeriodSelector'

afterEach(cleanup)

describe('PeriodSelector', () => {
  it('shows the current period label on the closed trigger', () => {
    render(<PeriodSelector value="90d" onChange={() => {}} />)
    const trigger = screen.getByRole('button', { name: 'Período das estatísticas' })
    expect(trigger.textContent).toContain('90 dias')
    // Closed by default: no listbox rendered.
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('opens the dropdown and lists all six periods', () => {
    render(<PeriodSelector value="month" onChange={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Período das estatísticas' }))
    expect(screen.getByRole('listbox')).toBeTruthy()
    for (const label of ['Semana', 'Mês', '90 dias', '180 dias', 'Ano', 'Sempre']) {
      expect(screen.getByRole('option', { name: label })).toBeTruthy()
    }
  })

  it('marks the current period as the selected option', () => {
    render(<PeriodSelector value="year" onChange={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Período das estatísticas' }))
    const year = screen.getByRole('option', { name: 'Ano' })
    expect(year.getAttribute('aria-selected')).toBe('true')
    const week = screen.getByRole('option', { name: 'Semana' })
    expect(week.getAttribute('aria-selected')).toBe('false')
  })

  it('calls onChange with the chosen period and closes', () => {
    const onChange = vi.fn()
    render(<PeriodSelector value="month" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Período das estatísticas' }))
    // The clickable target is the button inside the option <li>.
    const yearOption = screen.getByRole('option', { name: 'Ano' })
    fireEvent.click(yearOption.querySelector('button') as HTMLButtonElement)
    expect(onChange).toHaveBeenCalledWith('year')
    expect(screen.queryByRole('listbox')).toBeNull()
  })
})
