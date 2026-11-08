import type { ConsumptionLog, Monster } from '../types'
import { countLogsByMonster, sortMonsters } from './catalogSort'

// Critério de ordenação do ranking:
// - 'rating': por nota (estrelas) das reviews, maior primeiro.
// - 'consumption': por consumo (contagem de logs em ConsumptionLog), maior primeiro.
export type RankingCriterion = 'rating' | 'consumption'

// Ordena os monsters para o ranking conforme o critério, mantendo apenas as
// latas elegíveis no modo ativo (uma lata sem nota não faz sentido no ranking
// por nota; uma sem consumo não faz sentido no ranking por consumo). As latas
// internacionais entram naturalmente — não há tratamento especial por país.
//
// Delega a comparação à lógica pura já existente em `sortMonsters`
// (`./catalogSort`): 'stars' para nota e 'mostConsumed' para consumo, com o
// mesmo desempate estável (nome pt-BR, depois id). Função pura: não muta as
// entradas.
export function rankMonsters(
  monsters: Monster[],
  logs: ConsumptionLog[],
  criterion: RankingCriterion,
): Monster[] {
  const counts = countLogsByMonster(logs)

  if (criterion === 'consumption') {
    const eligible = monsters.filter((m) => (counts.get(m.id) ?? 0) > 0)
    return sortMonsters(eligible, 'mostConsumed', counts)
  }

  // criterion === 'rating'
  const eligible = monsters.filter((m) => m.review?.stars != null)
  return sortMonsters(eligible, 'stars')
}
