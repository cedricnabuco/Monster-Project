import { describe, expect, it } from 'vitest'
import type { ConsumptionLog, Monster, Review } from '../types'
import {
  countLogsByMonster,
  groupByLine,
  sortMonsters,
} from './catalogSort'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// sortMonsters
// ---------------------------------------------------------------------------

describe('sortMonsters', () => {
  it('ordena por nota desc, com sem-nota por último', () => {
    const s5 = makeMonster({ id: 1, name: 'A', review: makeReview({ stars: 5 }) })
    const s7 = makeMonster({ id: 2, name: 'B', review: makeReview({ stars: 7 }) })
    const none = makeMonster({ id: 3, name: 'C', review: null })

    const result = sortMonsters([s5, s7, none], 'stars')

    expect(result.map((m) => m.id)).toEqual([2, 1, 3])
  })

  it('ordena por nome asc', () => {
    const c = makeMonster({ id: 1, name: 'Charlie' })
    const a = makeMonster({ id: 2, name: 'Alpha' })
    const b = makeMonster({ id: 3, name: 'Bravo' })

    const result = sortMonsters([c, a, b], 'name')

    expect(result.map((m) => m.name)).toEqual(['Alpha', 'Bravo', 'Charlie'])
  })

  it('ordena por cafeína desc, com sem-cafeína por último', () => {
    const c80 = makeMonster({ id: 1, name: 'A', caffeine_mg: 80 })
    const c300 = makeMonster({ id: 2, name: 'B', caffeine_mg: 300 })
    const none = makeMonster({ id: 3, name: 'C', caffeine_mg: null })

    const result = sortMonsters([c80, c300, none], 'caffeine')

    expect(result.map((m) => m.id)).toEqual([2, 1, 3])
  })

  it('ordena por mais consumido desc usando o Map de contagens', () => {
    const a = makeMonster({ id: 1, name: 'A' })
    const b = makeMonster({ id: 2, name: 'B' })
    const c = makeMonster({ id: 3, name: 'C' })
    const counts = new Map<number, number>([
      [1, 2],
      [2, 5],
      // c sem entrada => 0
    ])

    const result = sortMonsters([a, b, c], 'mostConsumed', counts)

    expect(result.map((m) => m.id)).toEqual([2, 1, 3])
  })

  it('desempata de forma estável por nome e id', () => {
    const a = makeMonster({ id: 2, name: 'Alpha', caffeine_mg: 100 })
    const b = makeMonster({ id: 1, name: 'Alpha', caffeine_mg: 100 })

    const result = sortMonsters([a, b], 'caffeine')

    // Mesmo nome e cafeína: desempate por id crescente.
    expect(result.map((m) => m.id)).toEqual([1, 2])
  })

  it('não muta a lista de entrada', () => {
    const a = makeMonster({ id: 1, name: 'B' })
    const b = makeMonster({ id: 2, name: 'A' })
    const monsters = [a, b]
    const copy = [...monsters]

    sortMonsters(monsters, 'name')

    expect(monsters).toEqual(copy)
  })
})

// ---------------------------------------------------------------------------
// groupByLine
// ---------------------------------------------------------------------------

describe('groupByLine', () => {
  it('cria um grupo por linha distinta e um balde "" para sem linha', () => {
    const ultra = makeMonster({ id: 1, name: 'A', line: 'Ultra' })
    const java = makeMonster({ id: 2, name: 'B', line: 'Java' })
    const ultra2 = makeMonster({ id: 3, name: 'C', line: 'Ultra' })
    const semLinha = makeMonster({ id: 4, name: 'D', line: null })

    const groups = groupByLine([ultra, java, ultra2, semLinha])

    expect(groups.map((g) => g.line)).toEqual(['Ultra', 'Java', ''])
    expect(groups[0].monsters.map((m) => m.id)).toEqual([1, 3])
    expect(groups[1].monsters.map((m) => m.id)).toEqual([2])
    expect(groups[2].monsters.map((m) => m.id)).toEqual([4])
  })

  it('não muta a lista de entrada', () => {
    const a = makeMonster({ id: 1, line: 'Ultra' })
    const monsters = [a]
    const copy = [...monsters]

    groupByLine(monsters)

    expect(monsters).toEqual(copy)
  })
})

// ---------------------------------------------------------------------------
// countLogsByMonster
// ---------------------------------------------------------------------------

describe('countLogsByMonster', () => {
  it('agrega a contagem por monster_id', () => {
    const logs = [
      makeLog({ id: 1, monster_id: 1 }),
      makeLog({ id: 2, monster_id: 1 }),
      makeLog({ id: 3, monster_id: 2 }),
    ]

    const counts = countLogsByMonster(logs)

    expect(counts.get(1)).toBe(2)
    expect(counts.get(2)).toBe(1)
    expect(counts.get(3)).toBeUndefined()
  })

  it('lista vazia retorna mapa vazio', () => {
    expect(countLogsByMonster([]).size).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// DEMO: mais consumido + agrupar por linha
// ---------------------------------------------------------------------------

describe('DEMO — mais consumido + agrupar por linha', () => {
  it('ordena por consumo e agrupa, com o mais consumido no topo da sua linha', () => {
    const ultraA = makeMonster({ id: 1, name: 'Ultra A', line: 'Ultra' })
    const ultraB = makeMonster({ id: 2, name: 'Ultra B', line: 'Ultra' })
    const javaA = makeMonster({ id: 3, name: 'Java A', line: 'Java' })
    const counts = new Map<number, number>([
      [1, 3],
      [2, 9],
      [3, 5],
    ])

    const sorted = sortMonsters([ultraA, ultraB, javaA], 'mostConsumed', counts)
    // Ordem global por consumo: B(9), A-java(5), A-ultra(3)
    expect(sorted.map((m) => m.id)).toEqual([2, 3, 1])

    const groups = groupByLine(sorted)
    expect(groups.map((g) => g.line)).toEqual(['Ultra', 'Java'])
    // Dentro de Ultra, o mais consumido (id 2) vem antes do id 1.
    expect(groups[0].monsters.map((m) => m.id)).toEqual([2, 1])
    expect(groups[1].monsters.map((m) => m.id)).toEqual([3])
  })
})
