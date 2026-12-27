import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import CatalogFilterBar from './CatalogFilterBar'
import type { CatalogFilterCriteria } from '../utils/catalogFilter'

afterEach(() => {
  cleanup()
})

function renderBar(
  overrides: {
    criteria?: CatalogFilterCriteria
    onChange?: (c: CatalogFilterCriteria) => void
  } = {},
) {
  const onChange = overrides.onChange ?? vi.fn()
  const utils = render(
    <CatalogFilterBar
      criteria={overrides.criteria ?? {}}
      onChange={onChange}
      lines={['Zero Ultra']}
    />,
  )
  return { ...utils, onChange }
}

describe('CatalogFilterBar — disclosure', () => {
  it('mostra a barra + botão inicialmente; o painel de filtros fica oculto', () => {
    const { getByRole, queryByLabelText } = renderBar()

    const toggle = getByRole('button', { name: 'Filtros' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    // Um controle que só existe no painel não deve estar presente.
    expect(queryByLabelText('Linha')).toBeNull()
  })

  it('focar/clicar na barra de busca NÃO abre o painel', () => {
    const { getByRole, queryByLabelText } = renderBar()

    const search = getByRole('searchbox', { name: 'Buscar' })
    fireEvent.focus(search)
    fireEvent.click(search)

    expect(queryByLabelText('Linha')).toBeNull()
  })

  it('abre o painel ao clicar no chevron e marca aria-expanded no botão', () => {
    const { getByRole, getByLabelText } = renderBar()

    const toggle = getByRole('button', { name: 'Filtros' })
    fireEvent.click(toggle)

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(getByLabelText('Linha')).toBeTruthy()
    expect(getByLabelText('Só não experimentados')).toBeTruthy()
  })

  it('digitar na barra continua filtrando sem abrir o painel', () => {
    const { getByRole, queryByLabelText, onChange } = renderBar({
      criteria: { onlyUntried: true },
    })

    const search = getByRole('searchbox', { name: 'Buscar' })
    fireEvent.change(search, { target: { value: 'mango' } })

    expect(onChange).toHaveBeenCalledWith({ onlyUntried: true, search: 'mango' })
    expect(queryByLabelText('Linha')).toBeNull()
  })

  it('fecha no Escape, devolve aria-expanded=false e foco ao botão', () => {
    const { getByRole, queryByLabelText } = renderBar()

    const toggle = getByRole('button', { name: 'Filtros' })
    fireEvent.click(toggle)
    expect(queryByLabelText('Linha')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(queryByLabelText('Linha')).toBeNull()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle)
  })

  it('fecha ao clicar fora da barra/painel', () => {
    const { getByRole, queryByLabelText } = renderBar()

    const toggle = getByRole('button', { name: 'Filtros' })
    fireEvent.click(toggle)
    expect(queryByLabelText('Linha')).toBeTruthy()

    fireEvent.mouseDown(document.body)

    expect(queryByLabelText('Linha')).toBeNull()
  })

  it('NÃO fecha ao interagir com um controle dentro do painel', () => {
    const { getByRole, getByLabelText, queryByLabelText } = renderBar()

    const toggle = getByRole('button', { name: 'Filtros' })
    fireEvent.click(toggle)

    const lineSelect = getByLabelText('Linha')
    fireEvent.mouseDown(lineSelect)

    expect(queryByLabelText('Linha')).toBeTruthy()
  })

  it('os controles do painel continuam acionando onChange', () => {
    const { getByRole, getByLabelText, onChange } = renderBar()

    const toggle = getByRole('button', { name: 'Filtros' })
    fireEvent.click(toggle)

    fireEvent.change(getByLabelText('Linha'), { target: { value: 'Zero Ultra' } })
    expect(onChange).toHaveBeenCalledWith({ line: 'Zero Ultra' })

    fireEvent.click(getByLabelText('Só não experimentados'))
    expect(onChange).toHaveBeenCalledWith({ onlyUntried: true })
  })
})
