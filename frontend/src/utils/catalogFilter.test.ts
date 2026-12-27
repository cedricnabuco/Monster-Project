import { describe, expect, it } from 'vitest'
import type { Monster, Review } from '../types'
import { distinctLines, filterMonsters } from './catalogFilter'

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

// ---------------------------------------------------------------------------
// Busca textual
// ---------------------------------------------------------------------------

describe('filterMonsters — busca textual', () => {
  it('casa pelo nome (case-insensitive)', () => {
    const mango = makeMonster({ id: 1, name: 'Mango Loco' })
    const zero = makeMonster({ id: 2, name: 'Zero Ultra' })

    const result = filterMonsters([mango, zero], { search: 'mango' })

    expect(result.map((m) => m.id)).toEqual([1])
  })

  it('casa pela linha', () => {
    const a = makeMonster({ id: 1, name: 'Lata A', line: 'Ultra' })
    const b = makeMonster({ id: 2, name: 'Lata B', line: 'Java' })

    const result = filterMonsters([a, b], { search: 'ultra' })

    expect(result.map((m) => m.id)).toEqual([1])
  })

  it('casa pelo sabor', () => {
    const a = makeMonster({ id: 1, name: 'Lata A', flavor: 'Manga' })
    const b = makeMonster({ id: 2, name: 'Lata B', flavor: 'Uva' })

    const result = filterMonsters([a, b], { search: 'manga' })

    expect(result.map((m) => m.id)).toEqual([1])
  })

  it('busca vazia é no-op (retorna todos)', () => {
    const a = makeMonster({ id: 1 })
    const b = makeMonster({ id: 2 })

    expect(filterMonsters([a, b], { search: '   ' })).toHaveLength(2)
  })
})

// ---------------------------------------------------------------------------
// Linha
// ---------------------------------------------------------------------------

describe('filterMonsters — linha', () => {
  it('casa linha exata', () => {
    const a = makeMonster({ id: 1, line: 'Ultra' })
    const b = makeMonster({ id: 2, line: 'Java' })

    const result = filterMonsters([a, b], { line: 'Ultra' })

    expect(result.map((m) => m.id)).toEqual([1])
  })
})

// ---------------------------------------------------------------------------
// Cafeína
// ---------------------------------------------------------------------------

describe('filterMonsters — cafeína', () => {
  const low = makeMonster({ id: 1, caffeine_mg: 80 })
  const mid = makeMonster({ id: 2, caffeine_mg: 150 })
  const high = makeMonster({ id: 3, caffeine_mg: 300 })
  const none = makeMonster({ id: 4, caffeine_mg: null })

  it('aplica apenas o mínimo', () => {
    const result = filterMonsters([low, mid, high, none], { caffeineMin: 150 })
    expect(result.map((m) => m.id)).toEqual([2, 3])
  })

  it('aplica apenas o máximo', () => {
    const result = filterMonsters([low, mid, high, none], { caffeineMax: 150 })
    expect(result.map((m) => m.id)).toEqual([1, 2])
  })

  it('aplica a faixa min/max', () => {
    const result = filterMonsters([low, mid, high, none], {
      caffeineMin: 100,
      caffeineMax: 200,
    })
    expect(result.map((m) => m.id)).toEqual([2])
  })
})

// ---------------------------------------------------------------------------
// Nota
// ---------------------------------------------------------------------------

describe('filterMonsters — nota', () => {
  it('mantém stars >= minStars e exclui sem nota', () => {
    const rated5 = makeMonster({ id: 1, review: makeReview({ stars: 5 }) })
    const rated3 = makeMonster({ id: 2, review: makeReview({ stars: 3 }) })
    const unrated = makeMonster({ id: 3, review: makeReview({ stars: null }) })
    const noReview = makeMonster({ id: 4, review: null })

    const result = filterMonsters([rated5, rated3, unrated, noReview], {
      minStars: 5,
    })

    expect(result.map((m) => m.id)).toEqual([1])
  })
})

// ---------------------------------------------------------------------------
// onlyUntried
// ---------------------------------------------------------------------------

describe('filterMonsters — onlyUntried', () => {
  const tried = makeMonster({ id: 1, review: makeReview({ tried: true }) })
  const untried = makeMonster({ id: 2, review: makeReview({ tried: false }) })
  const noReview = makeMonster({ id: 3, review: null })

  it('mantém apenas os não experimentados (tried false ou ausente)', () => {
    const result = filterMonsters([tried, untried, noReview], {
      onlyUntried: true,
    })
    expect(result.map((m) => m.id)).toEqual([2, 3])
  })

  it('onlyUntried false é no-op', () => {
    const result = filterMonsters([tried, untried, noReview], {
      onlyUntried: false,
    })
    expect(result).toHaveLength(3)
  })
})

// ---------------------------------------------------------------------------
// Modo nacional/internacional
// ---------------------------------------------------------------------------

describe('filterMonsters — modo nacional/internacional', () => {
  const brasil = makeMonster({ id: 1, name: 'Mango Loco', country: 'Brasil' })
  const usa = makeMonster({ id: 2, name: 'Pipeline Punch', country: 'USA' })
  const europa = makeMonster({ id: 3, name: 'Khaotic', country: 'Europa' })
  const semPais = makeMonster({ id: 4, name: 'Lata Sem País', country: null })

  it('mode national retorna apenas country === "Brasil"', () => {
    const result = filterMonsters([brasil, usa, europa, semPais], {
      mode: 'national',
    })
    expect(result.map((m) => m.id)).toEqual([1])
  })

  it('mode international retorna apenas country !== "Brasil" (null incluso)', () => {
    const result = filterMonsters([brasil, usa, europa, semPais], {
      mode: 'international',
    })
    expect(result.map((m) => m.id)).toEqual([2, 3, 4])
  })

  it('combina com outro critério via AND', () => {
    const result = filterMonsters([brasil, usa, europa, semPais], {
      mode: 'international',
      search: 'pipeline',
    })
    expect(result.map((m) => m.id)).toEqual([2])
  })

  it('mode ausente é no-op (retorna todos)', () => {
    const result = filterMonsters([brasil, usa, europa, semPais], {})
    expect(result.map((m) => m.id)).toEqual([1, 2, 3, 4])
  })
})

// ---------------------------------------------------------------------------
// AND + no-op + imutabilidade
// ---------------------------------------------------------------------------

describe('filterMonsters — combinação e invariantes', () => {
  it('critérios vazios retornam todos', () => {
    const a = makeMonster({ id: 1 })
    const b = makeMonster({ id: 2 })

    expect(filterMonsters([a, b], {})).toHaveLength(2)
    expect(filterMonsters([a, b])).toHaveLength(2)
  })

  it('DEMO: linha Ultra + nota >= 5 encolhe a lista', () => {
    const ultraTop = makeMonster({
      id: 1,
      name: 'Ultra Paradise',
      line: 'Ultra',
      review: makeReview({ stars: 6 }),
    })
    const ultraLow = makeMonster({
      id: 2,
      name: 'Ultra Fiesta',
      line: 'Ultra',
      review: makeReview({ stars: 3 }),
    })
    const ultraUnrated = makeMonster({
      id: 3,
      name: 'Ultra Watermelon',
      line: 'Ultra',
      review: makeReview({ stars: null }),
    })
    const javaTop = makeMonster({
      id: 4,
      name: 'Java Mean Bean',
      line: 'Java',
      review: makeReview({ stars: 7 }),
    })

    const result = filterMonsters([ultraTop, ultraLow, ultraUnrated, javaTop], {
      line: 'Ultra',
      minStars: 5,
    })

    expect(result.map((m) => m.id)).toEqual([1])
  })

  it('não muta a lista de entrada', () => {
    const a = makeMonster({ id: 1, name: 'Mango', line: 'Ultra' })
    const b = makeMonster({ id: 2, name: 'Zero', line: 'Java' })
    const monsters = [a, b]
    const copy = [...monsters]

    filterMonsters(monsters, { line: 'Ultra', search: 'mango' })

    expect(monsters).toEqual(copy)
  })
})

// ---------------------------------------------------------------------------
// distinctLines
// ---------------------------------------------------------------------------

describe('distinctLines', () => {
  it('deduplica, descarta null e ordena', () => {
    const list = [
      makeMonster({ id: 1, line: 'Ultra' }),
      makeMonster({ id: 2, line: 'Java' }),
      makeMonster({ id: 3, line: 'Ultra' }),
      makeMonster({ id: 4, line: null }),
    ]

    expect(distinctLines(list)).toEqual(['Java', 'Ultra'])
  })
})
