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

// Janela padrão dos atalhos de registro rápido: 30 dias.
export const RECENT_WINDOW_DAYS = 30

// Conta quantos logs cada `monster_id` tem dentro de uma janela de `windowDays`
// dias terminando em `now` (default: agora). Logs com `consumed_at` inválido ou
// fora da janela são ignorados. Função pura: não muta a entrada.
export function consumptionCountInWindow(
  logs: ConsumptionLog[],
  windowDays = RECENT_WINDOW_DAYS,
  now: Date = new Date(),
): Map<number, number> {
  const cutoff = now.getTime() - windowDays * 24 * 60 * 60 * 1000
  const map = new Map<number, number>()
  for (const log of logs) {
    const ts = Date.parse(log.consumed_at)
    if (Number.isNaN(ts)) continue
    if (ts < cutoff || ts > now.getTime()) continue
    map.set(log.monster_id, (map.get(log.monster_id) ?? 0) + 1)
  }
  return map
}

// Conta total de logs por `monster_id` em todo o histórico recebido. Função
// pura: não muta a entrada.
function consumptionCountAll(logs: ConsumptionLog[]): Map<number, number> {
  const map = new Map<number, number>()
  for (const log of logs) {
    if (Number.isNaN(Date.parse(log.consumed_at))) continue
    map.set(log.monster_id, (map.get(log.monster_id) ?? 0) + 1)
  }
  return map
}

// Retorna até `limit` latas para os atalhos de registro rápido: as mais
// consumidas na janela recente (`windowDays`), em ordem decrescente de
// contagem. Quando a janela não preenche `limit`, completa com as mais
// consumidas de TODO o histórico (sem repetir as já escolhidas). Monsters sem
// nenhum log nunca entram. Desempate estável pela ordem do array `monsters`
// (que o backend entrega alfabética por `name`). Função pura: não muta a
// entrada.
export function topMonstersForQuickLog(
  monsters: Monster[],
  logs: ConsumptionLog[],
  limit = 3,
  windowDays = RECENT_WINDOW_DAYS,
  now: Date = new Date(),
): Monster[] {
  const order = new Map<number, number>()
  monsters.forEach((m, i) => order.set(m.id, i))

  const byId = new Map<number, Monster>()
  monsters.forEach((m) => byId.set(m.id, m))

  // Ordena os ids presentes num mapa de contagem: maior contagem primeiro,
  // desempatando pela ordem original de `monsters`. Ids sem monster conhecido
  // (ex.: lata apagada) são descartados.
  function rank(counts: Map<number, number>): number[] {
    return [...counts.entries()]
      .filter(([id, count]) => count > 0 && byId.has(id))
      .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1]
        return (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0)
      })
      .map(([id]) => id)
  }

  const recentRanked = rank(consumptionCountInWindow(logs, windowDays, now))
  const allRanked = rank(consumptionCountAll(logs))

  const picked: number[] = []
  const seen = new Set<number>()
  for (const id of [...recentRanked, ...allRanked]) {
    if (picked.length >= limit) break
    if (seen.has(id)) continue
    seen.add(id)
    picked.push(id)
  }

  return picked.map((id) => byId.get(id)!).filter(Boolean)
}
