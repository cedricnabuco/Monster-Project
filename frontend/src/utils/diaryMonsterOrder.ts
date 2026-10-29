import type { ConsumptionLog, Monster } from '../types'

// Mapeia cada `monster_id` para o instante (ms) do seu consumo mais recente,
// considerando todos os logs recebidos. Logs com `consumed_at` inválido são
// ignorados. Função pura: não muta a entrada.
export function lastConsumedByMonster(
  logs: ConsumptionLog[],
): Map<number, number> {
  const map = new Map<number, number>()
  for (const log of logs) {
    const ts = Date.parse(log.consumed_at)
    if (Number.isNaN(ts)) continue
    const current = map.get(log.monster_id)
    if (current === undefined || ts > current) {
      map.set(log.monster_id, ts)
    }
  }
  return map
}

// Retorna uma NOVA lista de monsters ordenada por "consumo mais recente
// primeiro": monsters com log aparecem antes, em ordem decrescente pelo último
// `consumed_at`; monsters sem nenhum log vão ao final preservando a ordem
// original do array `monsters` (que o backend entrega alfabética por `name`).
// Ordenação estável. Função pura: não muta os arrays recebidos.
export function sortMonstersByRecent(
  monsters: Monster[],
  logs: ConsumptionLog[],
): Monster[] {
  const lastConsumed = lastConsumedByMonster(logs)
  return monsters
    .map((monster, index) => ({ monster, index }))
    .sort((a, b) => {
      const tsA = lastConsumed.get(a.monster.id)
      const tsB = lastConsumed.get(b.monster.id)
      const hasA = tsA !== undefined
      const hasB = tsB !== undefined

      // Ambos com log: mais recente primeiro.
      if (hasA && hasB) {
        if (tsB !== tsA) return tsB - tsA
        return a.index - b.index
      }
      // Só um tem log: quem tem log vem antes.
      if (hasA) return -1
      if (hasB) return 1
      // Nenhum tem log: preserva a ordem original (estável).
      return a.index - b.index
    })
    .map((entry) => entry.monster)
}
