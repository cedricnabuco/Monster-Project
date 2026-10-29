import { describe, expect, it } from 'vitest'
import type { ConsumptionLog, Monster } from '../types'
import {
  lastConsumedByMonster,
  sortMonstersByRecent,
} from './diaryMonsterOrder'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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
    created_at: '2025-05-01T12:00:00.000Z',
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// sortMonstersByRecent
// ---------------------------------------------------------------------------

describe('sortMonstersByRecent', () => {
  it('ordena por consumo mais recente primeiro', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const c = makeMonster({ id: 3, name: 'Zero' })
    const logs = [
      makeLog({ id: 10, monster_id: 1, consumed_at: '2025-05-01T12:00:00.000Z' }),
      makeLog({ id: 11, monster_id: 2, consumed_at: '2025-05-03T12:00:00.000Z' }),
      makeLog({ id: 12, monster_id: 3, consumed_at: '2025-05-02T12:00:00.000Z' }),
    ]

    const sorted = sortMonstersByRecent([a, b, c], logs)

    expect(sorted.map((m) => m.id)).toEqual([2, 3, 1])
  })

  it('monsters sem log vão ao final preservando a ordem alfabética de entrada', () => {
    const ares = makeMonster({ id: 1, name: 'Ares' })
    const zero = makeMonster({ id: 2, name: 'Zero' })

    // Entrada já alfabética (ordem do backend), sem nenhum log.
    const sorted = sortMonstersByRecent([ares, zero], [])

    expect(sorted.map((m) => m.name)).toEqual(['Ares', 'Zero'])
  })

  it('coloca monsters com log antes dos sem log, e os sem log mantêm a ordem de entrada', () => {
    const ares = makeMonster({ id: 1, name: 'Ares' })
    const bolt = makeMonster({ id: 2, name: 'Bolt' })
    const zero = makeMonster({ id: 3, name: 'Zero' })
    const logs = [
      makeLog({ id: 10, monster_id: 2, consumed_at: '2025-05-03T12:00:00.000Z' }),
    ]

    const sorted = sortMonstersByRecent([ares, bolt, zero], logs)

    // Bolt tem log → primeiro; Ares e Zero sem log → ordem de entrada.
    expect(sorted.map((m) => m.id)).toEqual([2, 1, 3])
  })

  it('lista de logs vazia retorna os monsters na ordem original sem quebrar', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })

    const sorted = sortMonstersByRecent([a, b], [])

    expect(sorted.map((m) => m.id)).toEqual([1, 2])
  })

  it('múltiplos logs do mesmo monster usam o consumed_at mais recente', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const logs = [
      // Ares: log antigo e log recente (mais recente que o de Bolt).
      makeLog({ id: 10, monster_id: 1, consumed_at: '2025-05-01T12:00:00.000Z' }),
      makeLog({ id: 11, monster_id: 1, consumed_at: '2025-05-05T12:00:00.000Z' }),
      makeLog({ id: 12, monster_id: 2, consumed_at: '2025-05-03T12:00:00.000Z' }),
    ]

    const sorted = sortMonstersByRecent([a, b], logs)

    expect(sorted.map((m) => m.id)).toEqual([1, 2])
  })

  it('não muta os arrays de entrada', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const monsters = [a, b]
    const monstersCopy = [...monsters]
    const logs = [
      makeLog({ id: 10, monster_id: 2, consumed_at: '2025-05-03T12:00:00.000Z' }),
    ]
    const logsCopy = [...logs]

    sortMonstersByRecent(monsters, logs)

    expect(monsters).toEqual(monstersCopy)
    expect(logs).toEqual(logsCopy)
  })
})

// ---------------------------------------------------------------------------
// lastConsumedByMonster
// ---------------------------------------------------------------------------

describe('lastConsumedByMonster', () => {
  it('mapeia cada monster para o consumed_at máximo', () => {
    const logs = [
      makeLog({ id: 10, monster_id: 1, consumed_at: '2025-05-01T12:00:00.000Z' }),
      makeLog({ id: 11, monster_id: 1, consumed_at: '2025-05-05T12:00:00.000Z' }),
      makeLog({ id: 12, monster_id: 2, consumed_at: '2025-05-03T12:00:00.000Z' }),
    ]

    const map = lastConsumedByMonster(logs)

    expect(map.get(1)).toBe(Date.parse('2025-05-05T12:00:00.000Z'))
    expect(map.get(2)).toBe(Date.parse('2025-05-03T12:00:00.000Z'))
  })

  it('lista vazia retorna um mapa vazio', () => {
    expect(lastConsumedByMonster([]).size).toBe(0)
  })
})
