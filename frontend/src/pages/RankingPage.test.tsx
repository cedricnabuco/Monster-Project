import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ConsumptionLog, Monster, Review } from '../types'

// Mock da camada de API usada pela RankingPage.
vi.mock('../api/client', () => ({
  listMonsters: vi.fn(),
  listLogs: vi.fn(),
}))

import { listLogs, listMonsters } from '../api/client'
import RankingPage from './RankingPage'

const mockListMonsters = vi.mocked(listMonsters)
const mockListLogs = vi.mocked(listLogs)

function makeReview(overrides: Partial<Review> = {}): Review {
  return {
    id: 1,
    monster_id: 1,
    tried: true,
    stars: null,
    note: null,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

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

function makeLog(overrides: Partial<ConsumptionLog> = {}): ConsumptionLog {
  return {
    id: 1,
    monster_id: 1,
    consumed_at: '2025-05-01T12:00:00.000Z',
    situation: null,
    volume_ml: null,
    photo_data: null,
    created_at: '2025-05-01T12:00:00.000Z',
    ...overrides,
  }
}

// Nota alta, pouco consumo.
const notaAlta = makeMonster({
  id: 1,
  name: 'Nota Alta',
  country: 'Brasil',
  review: makeReview({ id: 1, monster_id: 1, stars: 7 }),
})
// Nota baixa, muito consumo.
const muitoConsumo = makeMonster({
  id: 2,
  name: 'Muito Consumo',
  country: 'Brasil',
  review: makeReview({ id: 2, monster_id: 2, stars: 2 }),
})
// Nacional, nota média, consumo médio (ocupa o meio das ordens).
const nacionalMedio = makeMonster({
  id: 3,
  name: 'Nacional Médio',
  country: 'Brasil',
  review: makeReview({ id: 3, monster_id: 3, stars: 5 }),
})
// Internacional (nota 6): ausente no modo nacional, presente no internacional.
const internacional = makeMonster({
  id: 4,
  name: 'Internacional Punch',
  country: 'USA',
  review: makeReview({ id: 4, monster_id: 4, stars: 6 }),
})
// 2ª internacional (country null conta como internacional), nota 8 — a mais
// alta das internacionais, para checar a ordenação por nota no modo internacional.
const internacionalTopo = makeMonster({
  id: 5,
  name: 'Internacional Topo',
  country: null,
  review: makeReview({ id: 5, monster_id: 5, stars: 8 }),
})

const logs: ConsumptionLog[] = [
  // id 1 (Nota Alta): 1 log
  makeLog({ id: 1, monster_id: 1 }),
  // id 2 (Muito Consumo): 3 logs
  makeLog({ id: 2, monster_id: 2 }),
  makeLog({ id: 3, monster_id: 2 }),
  makeLog({ id: 4, monster_id: 2 }),
  // id 3 (Nacional Médio): 2 logs
  makeLog({ id: 5, monster_id: 3 }),
  makeLog({ id: 6, monster_id: 3 }),
  // id 4 (Internacional): 4 logs — no modo nacional é excluído.
  makeLog({ id: 7, monster_id: 4 }),
  makeLog({ id: 8, monster_id: 4 }),
  makeLog({ id: 9, monster_id: 4 }),
  makeLog({ id: 10, monster_id: 4 }),
]

async function flushPromises() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

function renderPage() {
  return render(
    <MemoryRouter>
      <RankingPage />
    </MemoryRouter>,
  )
}

// Lê a ordem dos nomes renderizados no DOM, filtrando para os nomes de teste.
function renderedOrder(container: HTMLElement): string[] {
  const names = [
    'Nota Alta',
    'Muito Consumo',
    'Nacional Médio',
    'Internacional Punch',
    'Internacional Topo',
  ]
  return Array.from(container.querySelectorAll('p'))
    .map((el) => el.textContent?.trim() ?? '')
    .filter((text) => names.includes(text))
}

beforeEach(() => {
  mockListMonsters.mockResolvedValue([
    notaAlta,
    muitoConsumo,
    nacionalMedio,
    internacional,
    internacionalTopo,
  ])
  mockListLogs.mockResolvedValue(logs)
})

afterEach(() => {
  vi.clearAllMocks()
  cleanup()
  // O estado de UI agora persiste em sessionStorage; limpa para isolar os
  // testes (senão o modo/critério vaza entre casos).
  sessionStorage.clear()
})

describe('RankingPage — alternância de critério', () => {
  it('no default (Por nota) ordena o pódio pelas estrelas', async () => {
    const { container, getByRole } = renderPage()
    await flushPromises()

    const porNota = getByRole('button', { name: 'Nota' })
    expect(porNota.getAttribute('aria-pressed')).toBe('true')

    // Só nacionais. Estrelas: Nota Alta(7) > Nacional Médio(5) > Muito Consumo(2).
    // A internacional (nota 6) é excluída, mesmo tendo nota maior que o 2º.
    expect(renderedOrder(container)).toEqual([
      'Nota Alta',
      'Nacional Médio',
      'Muito Consumo',
    ])
  })

  it('ao clicar em Por consumo reordena pelo consumo', async () => {
    const { container, getByRole } = renderPage()
    await flushPromises()

    const porConsumo = getByRole('button', { name: 'Consumo' })
    expect(porConsumo.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(porConsumo)
    await flushPromises()

    expect(porConsumo.getAttribute('aria-pressed')).toBe('true')

    // Só nacionais. Consumo: Muito Consumo(3) > Nacional Médio(2) > Nota Alta(1).
    // A internacional (4 logs) seria a 1ª, mas é excluída do ranking normal.
    expect(renderedOrder(container)).toEqual([
      'Muito Consumo',
      'Nacional Médio',
      'Nota Alta',
    ])
  })

  it('no modo nacional não mostra latas internacionais em nenhum critério', async () => {
    const { queryByText, getByRole } = renderPage()
    await flushPromises()

    // Por nota: a internacional não aparece, apesar da nota alta.
    expect(queryByText('Internacional Punch')).toBeNull()
    expect(queryByText('Internacional Topo')).toBeNull()

    fireEvent.click(getByRole('button', { name: 'Consumo' }))
    await flushPromises()

    // Por consumo: idem, apesar de ser a mais consumida.
    expect(queryByText('Internacional Punch')).toBeNull()
    expect(queryByText('Internacional Topo')).toBeNull()
  })
})

describe('RankingPage — botão Internacional', () => {
  it('ao clicar em Internacional mostra apenas as latas internacionais', async () => {
    const { container, getByRole, queryByText } = renderPage()
    await flushPromises()

    // O ícone é aria-hidden, então o botão é acessível apenas pelo texto.
    const botaoInternacional = getByRole('button', { name: 'Internacional' })
    expect(botaoInternacional.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(botaoInternacional)
    await flushPromises()

    expect(botaoInternacional.getAttribute('aria-pressed')).toBe('true')

    // Só internacionais; nacionais somem. Ordem por nota: Topo(8) > Punch(6).
    expect(renderedOrder(container)).toEqual([
      'Internacional Topo',
      'Internacional Punch',
    ])
    expect(queryByText('Nota Alta')).toBeNull()
    expect(queryByText('Muito Consumo')).toBeNull()
    expect(queryByText('Nacional Médio')).toBeNull()
  })

  it('no modo internacional o seletor de critério some e a ordem é por nota', async () => {
    const { container, getByRole, queryByRole } = renderPage()
    await flushPromises()

    fireEvent.click(getByRole('button', { name: 'Internacional' }))
    await flushPromises()

    // O grupo "Nota"/"Consumo" não existe no modo internacional.
    expect(queryByRole('button', { name: 'Nota' })).toBeNull()
    expect(queryByRole('button', { name: 'Consumo' })).toBeNull()

    // Ordenação por nota (desc).
    expect(renderedOrder(container)).toEqual([
      'Internacional Topo',
      'Internacional Punch',
    ])
  })

  it('ao voltar para nacional o seletor de critério reaparece', async () => {
    const { getByRole, queryByRole } = renderPage()
    await flushPromises()

    const botaoInternacional = getByRole('button', { name: 'Internacional' })
    fireEvent.click(botaoInternacional)
    await flushPromises()
    expect(queryByRole('button', { name: 'Nota' })).toBeNull()

    // Clica de novo para voltar ao nacional.
    fireEvent.click(botaoInternacional)
    await flushPromises()

    expect(botaoInternacional.getAttribute('aria-pressed')).toBe('false')
    expect(queryByRole('button', { name: 'Nota' })).not.toBeNull()
    expect(queryByRole('button', { name: 'Consumo' })).not.toBeNull()
  })
})

describe('RankingPage — persistência do estado (sessionStorage)', () => {
  it('restaura modo internacional e critério ao remontar', async () => {
    const first = renderPage()
    await flushPromises()

    // Escolhe "Consumo" (nacional) e depois liga "Internacional".
    fireEvent.click(first.getByRole('button', { name: 'Consumo' }))
    await flushPromises()
    fireEvent.click(first.getByRole('button', { name: 'Internacional' }))
    await flushPromises()
    first.unmount()

    // Remonta: o modo internacional deve voltar ativo (trava em "Por nota",
    // então o seletor de critério não aparece), com só internacionais.
    const second = renderPage()
    await flushPromises()

    const botao = second.getByRole('button', { name: 'Internacional' })
    expect(botao.getAttribute('aria-pressed')).toBe('true')
    expect(second.queryByRole('button', { name: 'Nota' })).toBeNull()
    expect(second.queryByText('Nota Alta')).toBeNull()
    expect(second.getByText('Internacional Topo')).toBeTruthy()

    // Ao desligar o internacional, o critério 'consumption' preservado reaparece
    // selecionado.
    fireEvent.click(botao)
    await flushPromises()
    expect(
      second.getByRole('button', { name: 'Consumo' }).getAttribute('aria-pressed'),
    ).toBe('true')
  })
})
