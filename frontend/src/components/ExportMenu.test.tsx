import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import ExportMenu from './ExportMenu'

afterEach(() => {
  cleanup()
})

function renderMenu(
  overrides: {
    onExportJson?: () => void
    onExportCsv?: () => void
    exportingJson?: boolean
    exportingCsv?: boolean
  } = {},
) {
  const onExportJson = overrides.onExportJson ?? vi.fn()
  const onExportCsv = overrides.onExportCsv ?? vi.fn()
  const utils = render(
    <ExportMenu
      onExportJson={onExportJson}
      onExportCsv={onExportCsv}
      exportingJson={overrides.exportingJson ?? false}
      exportingCsv={overrides.exportingCsv ?? false}
    />,
  )
  return { ...utils, onExportJson, onExportCsv }
}

describe('ExportMenu', () => {
  it('mostra um único botão "Exportar" com o menu fechado por padrão', () => {
    const { getByRole, queryByRole } = renderMenu()

    const toggle = getByRole('button', { name: /exportar/i })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(queryByRole('menu')).toBeNull()
  })

  it('abre o menu ao clicar no botão e mostra JSON e CSV', () => {
    const { getByRole } = renderMenu()

    const toggle = getByRole('button', { name: /exportar/i })
    fireEvent.click(toggle)

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(getByRole('menu')).toBeTruthy()
    expect(getByRole('menuitem', { name: 'JSON' })).toBeTruthy()
    expect(getByRole('menuitem', { name: 'CSV' })).toBeTruthy()
  })

  it('clicar em "JSON" chama onExportJson e fecha o menu', () => {
    const { getByRole, queryByRole, onExportJson } = renderMenu()

    fireEvent.click(getByRole('button', { name: /exportar/i }))
    fireEvent.click(getByRole('menuitem', { name: 'JSON' }))

    expect(onExportJson).toHaveBeenCalledTimes(1)
    expect(queryByRole('menu')).toBeNull()
  })

  it('clicar em "CSV" chama onExportCsv e fecha o menu', () => {
    const { getByRole, queryByRole, onExportCsv } = renderMenu()

    fireEvent.click(getByRole('button', { name: /exportar/i }))
    fireEvent.click(getByRole('menuitem', { name: 'CSV' }))

    expect(onExportCsv).toHaveBeenCalledTimes(1)
    expect(queryByRole('menu')).toBeNull()
  })

  it('fecha no Escape e devolve o foco ao botão', () => {
    const { getByRole, queryByRole } = renderMenu()

    const toggle = getByRole('button', { name: /exportar/i })
    fireEvent.click(toggle)
    expect(getByRole('menu')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(queryByRole('menu')).toBeNull()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle)
  })

  it('fecha ao clicar fora', () => {
    const { getByRole, queryByRole } = renderMenu()

    fireEvent.click(getByRole('button', { name: /exportar/i }))
    expect(getByRole('menu')).toBeTruthy()

    fireEvent.mouseDown(document.body)

    expect(queryByRole('menu')).toBeNull()
  })

  it('mostra "Exportando…" e desabilita o item JSON enquanto exporta', () => {
    const { getByRole } = renderMenu({ exportingJson: true })

    fireEvent.click(getByRole('button', { name: /exportar/i }))

    const jsonItem = getByRole('menuitem', { name: 'Exportando…' })
    expect((jsonItem as HTMLButtonElement).disabled).toBe(true)
    // O CSV continua acionável normalmente.
    expect((getByRole('menuitem', { name: 'CSV' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
  })

  it('mostra "Exportando…" e desabilita o item CSV enquanto exporta', () => {
    const { getByRole } = renderMenu({ exportingCsv: true })

    fireEvent.click(getByRole('button', { name: /exportar/i }))

    const csvItem = getByRole('menuitem', { name: 'Exportando…' })
    expect((csvItem as HTMLButtonElement).disabled).toBe(true)
    expect(
      (getByRole('menuitem', { name: 'JSON' }) as HTMLButtonElement).disabled,
    ).toBe(false)
  })
})
