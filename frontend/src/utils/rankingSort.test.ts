import { describe, expect, it } from 'vitest'
import type { ConsumptionLog, Monster, Review } from '../types'
import { rankMonsters } from './rankingSort'

// ---------------------------------------------------------------------------
// Helpers (mesmo estilo de catalogSort.test.ts)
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
// rankMonsters — por nota ('rating')
// ---------------------------------------------------------------------------

describe('rankMonsters — por nota', () => {
  it('ordena por nota desc e exclui latas sem nota', () => {
    const s5 = makeMonster({ id: 1, name: 'A', review: makeReview({ stars: 5 }) })
    const s7 = makeMonster({ id: 2, name: 'B', review: makeReview({ stars: 7 }) })
    const none = makeMonster({ id: 3, name: 'C', review: null })

    const result = rankMonsters([s5, s7, none], [], 'rating')

    // s7(7), s5(5); none sem nota é excluída do ranking por nota.
    expect(result.map((m) => m.id)).toEqual([2, 1])
  })

  it('inclui uma lata internacional e a posiciona pela nota', () => {
    const nacional = makeMonster({
      id: 1,
      name: 'Nacional',
      country: 'Brasil',
      review: makeReview({ stars: 4 }),
    })
    const intl = makeMonster({
      id: 2,
      name: 'Internacional',
      country: 'USA',
      review: makeReview({ stars: 6 }),
    })

    const result = rankMonsters([nacional, intl], [], 'rating')

    // A internacional (nota 6) vence a nacional (nota 4).
    expect(result.map((m) => m.id)).toEqual([2, 1])
  })

  it('desempata de forma estável por nome e id', () => {
    const a = makeMonster({ id: 2, name: 'Alpha', review: makeReview({ stars: 5 }) })
    const b = makeMonster({ id: 1, name: 'Alpha', review: makeReview({ stars: 5 }) })

    const result = rankMonsters([a, b], [], 'rating')

    // Mesma nota e nome: desempate por id crescente.
    expect(result.map((m) => m.id)).toEqual([1, 2])
  })
})

// ---------------------------------------------------------------------------
// rankMonsters — por consumo ('consumption')
// ---------------------------------------------------------------------------

describe('rankMonsters — por consumo', () => {
  it('ordena por consumo desc a partir dos logs e exclui latas sem consumo', () => {
    const a = makeMonster({ id: 1, name: 'A' })
    const b = makeMonster({ id: 2, name: 'B' })
    const semLog = makeMonster({ id: 3, name: 'C' })
    const logs = [
      makeLog({ id: 1, monster_id: 1 }),
      makeLog({ id: 2, monster_id: 1 }),
      makeLog({ id: 3, monster_id: 2 }),
      makeLog({ id: 4, monster_id: 2 }),
      makeLog({ id: 5, monster_id: 2 }),
    ]

    const result = rankMonsters([a, b, semLog], logs, 'consumption')

    // b(3 logs), a(2 logs); semLog(0) é excluída do ranking por consumo.
    expect(result.map((m) => m.id)).toEqual([2, 1])
  })

  it('inclui uma lata internacional e a posiciona pelo consumo', () => {
    const nacional = makeMonster({ id: 1, name: 'Nacional', country: 'Brasil' })
    const intl = makeMonster({ id: 2, name: 'Internacional', country: 'USA' })
    const logs = [
      makeLog({ id: 1, monster_id: 1 }),
      makeLog({ id: 2, monster_id: 2 }),
      makeLog({ id: 3, monster_id: 2 }),
    ]

    const result = rankMonsters([nacional, intl], logs, 'consumption')

    // A internacional (2 logs) vence a nacional (1 log).
    expect(result.map((m) => m.id)).toEqual([2, 1])
  })
})

// ---------------------------------------------------------------------------
// rankMonsters — elegibilidade cruzada e imutabilidade
// ---------------------------------------------------------------------------

describe('rankMonsters — elegibilidade e imutabilidade', () => {
  it('uma lata com nota mas sem log não aparece no modo consumo', () => {
    const comNota = makeMonster({ id: 1, name: 'A', review: makeReview({ stars: 7 }) })

    const result = rankMonsters([comNota], [], 'consumption')

    expect(result).toEqual([])
  })

  it('uma lata com log mas sem nota não aparece no modo nota', () => {
    const comLog = makeMonster({ id: 1, name: 'A', review: null })
    const logs = [makeLog({ id: 1, monster_id: 1 })]

    const result = rankMonsters([comLog], logs, 'rating')

    expect(result).toEqual([])
  })

  it('não muta as listas de entrada', () => {
    const a = makeMonster({ id: 1, name: 'B', review: makeReview({ stars: 3 }) })
    const b = makeMonster({ id: 2, name: 'A', review: makeReview({ stars: 5 }) })
    const monsters = [a, b]
    const monstersCopy = [...monsters]
    const logs = [makeLog({ id: 1, monster_id: 1 })]
    const logsCopy = [...logs]

    rankMonsters(monsters, logs, 'rating')

    expect(monsters).toEqual(monstersCopy)
    expect(logs).toEqual(logsCopy)
  })
})
