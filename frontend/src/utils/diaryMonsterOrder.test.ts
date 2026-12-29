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
    photo_data: null,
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

// ---------------------------------------------------------------------------
// topMonstersForQuickLog
// ---------------------------------------------------------------------------

import {
  consumptionCountInWindow,
  topMonstersForQuickLog,
} from './diaryMonsterOrder'

describe('topMonstersForQuickLog', () => {
  // Relógio de referência fixo para as janelas de 30 dias.
  const NOW = new Date('2025-05-30T12:00:00.000Z')

  it('retorna as mais consumidas nos últimos 30 dias, em ordem decrescente', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const c = makeMonster({ id: 3, name: 'Cosmo' })
    const logs = [
      // Bolt: 3 no período; Ares: 2; Cosmo: 1.
      makeLog({ id: 1, monster_id: 2, consumed_at: '2025-05-20T12:00:00.000Z' }),
      makeLog({ id: 2, monster_id: 2, consumed_at: '2025-05-21T12:00:00.000Z' }),
      makeLog({ id: 3, monster_id: 2, consumed_at: '2025-05-22T12:00:00.000Z' }),
      makeLog({ id: 4, monster_id: 1, consumed_at: '2025-05-25T12:00:00.000Z' }),
      makeLog({ id: 5, monster_id: 1, consumed_at: '2025-05-26T12:00:00.000Z' }),
      makeLog({ id: 6, monster_id: 3, consumed_at: '2025-05-27T12:00:00.000Z' }),
    ]

    const top = topMonstersForQuickLog([a, b, c], logs, 3, 30, NOW)

    expect(top.map((m) => m.id)).toEqual([2, 1, 3])
  })

  it('ignora logs fora da janela de 30 dias na contagem recente', () => {
    const logs = [
      // Antigo (> 30 dias): não conta no período.
      makeLog({ id: 1, monster_id: 1, consumed_at: '2025-01-01T12:00:00.000Z' }),
    ]

    const counts = consumptionCountInWindow(logs, 30, NOW)

    expect(counts.get(1)).toBeUndefined()
  })

  it('completa com o histórico quando o período tem menos de 3 (sem repetir)', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const c = makeMonster({ id: 3, name: 'Cosmo' })
    const logs = [
      // Só Ares no período (30d).
      makeLog({ id: 1, monster_id: 1, consumed_at: '2025-05-25T12:00:00.000Z' }),
      // Bolt e Cosmo só no histórico antigo; Bolt com mais consumo que Cosmo.
      makeLog({ id: 2, monster_id: 2, consumed_at: '2025-01-01T12:00:00.000Z' }),
      makeLog({ id: 3, monster_id: 2, consumed_at: '2025-01-02T12:00:00.000Z' }),
      makeLog({ id: 4, monster_id: 3, consumed_at: '2025-01-03T12:00:00.000Z' }),
    ]

    const top = topMonstersForQuickLog([a, b, c], logs, 3, 30, NOW)

    // Ares vem do período (primeiro); depois o histórico preenche: Bolt, Cosmo.
    expect(top.map((m) => m.id)).toEqual([1, 2, 3])
  })

  it('retorna menos de 3 quando não há latas consumidas suficientes', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const logs = [
      makeLog({ id: 1, monster_id: 1, consumed_at: '2025-05-25T12:00:00.000Z' }),
    ]

    const top = topMonstersForQuickLog([a, b], logs, 3, 30, NOW)

    // Só Ares tem log; Bolt nunca entra (latas sem log não aparecem).
    expect(top.map((m) => m.id)).toEqual([1])
  })

  it('retorna vazio quando não há nenhum log', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })

    expect(topMonstersForQuickLog([a], [], 3, 30, NOW)).toEqual([])
  })

  it('não repete uma lata que já consta do período quando preenche com histórico', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const logs = [
      // Ares no período e também antigo; Bolt só antigo.
      makeLog({ id: 1, monster_id: 1, consumed_at: '2025-05-25T12:00:00.000Z' }),
      makeLog({ id: 2, monster_id: 1, consumed_at: '2025-01-01T12:00:00.000Z' }),
      makeLog({ id: 3, monster_id: 2, consumed_at: '2025-01-02T12:00:00.000Z' }),
    ]

    const top = topMonstersForQuickLog([a, b], logs, 3, 30, NOW)

    expect(top.map((m) => m.id)).toEqual([1, 2])
  })

  it('respeita o limite solicitado', () => {
    const a = makeMonster({ id: 1, name: 'Ares' })
    const b = makeMonster({ id: 2, name: 'Bolt' })
    const c = makeMonster({ id: 3, name: 'Cosmo' })
    const logs = [
      makeLog({ id: 1, monster_id: 1, consumed_at: '2025-05-25T12:00:00.000Z' }),
      makeLog({ id: 2, monster_id: 2, consumed_at: '2025-05-26T12:00:00.000Z' }),
      makeLog({ id: 3, monster_id: 3, consumed_at: '2025-05-27T12:00:00.000Z' }),
    ]

    const top = topMonstersForQuickLog([a, b, c], logs, 2, 30, NOW)

    expect(top).toHaveLength(2)
  })
})
