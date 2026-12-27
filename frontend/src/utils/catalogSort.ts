import type { ConsumptionLog, Monster } from '../types'

export type CatalogSortKey = 'stars' | 'name' | 'caffeine' | 'mostConsumed'

// Um grupo do catálogo agrupado por linha. `line` é "" (string vazia) quando os
// monsters não têm linha; a UI pode rotular como "Sem linha".
export interface CatalogGroup {
  line: string
  monsters: Monster[]
}

// Conta quantos logs cada monster tem, retornando um Map<monster_id, count>.
// Função pura: não muta a entrada.
export function countLogsByMonster(
  logs: ConsumptionLog[],
): Map<number, number> {
  const counts = new Map<number, number>()
  for (const log of logs) {
    counts.set(log.monster_id, (counts.get(log.monster_id) ?? 0) + 1)
  }
  return counts
}

// Desempate estável: nome (pt-BR) e, em último caso, id.
function tieBreak(a: Monster, b: Monster): number {
  const byName = a.name.localeCompare(b.name, 'pt-BR')
  if (byName !== 0) return byName
  return a.id - b.id
}

// Ordena os monsters conforme a chave escolhida. Retorna uma NOVA lista;
// não muta a entrada.
// - stars: maior nota primeiro; sem nota (null) por último.
// - name: ordem alfabética (pt-BR) crescente.
// - caffeine: mais cafeína primeiro; sem cafeína (null) por último.
// - mostConsumed: mais consumido primeiro (a partir de `counts`); sem logs = 0.
export function sortMonsters(
  monsters: Monster[],
  key: CatalogSortKey,
  counts: Map<number, number> = new Map(),
): Monster[] {
  const sorted = [...monsters]

  switch (key) {
    case 'name':
      sorted.sort(tieBreak)
      break
    case 'stars':
      sorted.sort((a, b) => {
        const sa = a.review?.stars
        const sb = b.review?.stars
        if (sa == null && sb == null) return tieBreak(a, b)
        if (sa == null) return 1
        if (sb == null) return -1
        if (sb !== sa) return sb - sa
        return tieBreak(a, b)
      })
      break
    case 'caffeine':
      sorted.sort((a, b) => {
        const ca = a.caffeine_mg
        const cb = b.caffeine_mg
        if (ca == null && cb == null) return tieBreak(a, b)
        if (ca == null) return 1
        if (cb == null) return -1
        if (cb !== ca) return cb - ca
        return tieBreak(a, b)
      })
      break
    case 'mostConsumed':
      sorted.sort((a, b) => {
        const na = counts.get(a.id) ?? 0
        const nb = counts.get(b.id) ?? 0
        if (nb !== na) return nb - na
        return tieBreak(a, b)
      })
      break
  }

  return sorted
}

// Agrupa os monsters por linha, preservando a ordem em que aparecem na lista
// recebida (que já pode vir ordenada). Monsters sem linha caem no grupo "".
// Os grupos são retornados na ordem do primeiro monster de cada linha.
// Função pura: não muta a entrada.
export function groupByLine(monsters: Monster[]): CatalogGroup[] {
  const groups = new Map<string, Monster[]>()
  const order: string[] = []
  for (const monster of monsters) {
    const line = monster.line ?? ''
    let bucket = groups.get(line)
    if (!bucket) {
      bucket = []
      groups.set(line, bucket)
      order.push(line)
    }
    bucket.push(monster)
  }
  return order.map((line) => ({ line, monsters: groups.get(line)! }))
}
