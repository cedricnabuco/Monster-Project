import type { Monster } from '../types'

// Critérios de filtragem do catálogo. Todos combinam com AND; campos
// vazios/undefined/null são no-ops (não filtram nada).
export interface CatalogFilterCriteria {
  // Busca textual (case-insensitive): casa com nome OU linha OU sabor.
  search?: string
  // Linha exata; null/undefined = qualquer.
  line?: string | null
  // Faixa de cafeína (mg) inclusiva.
  caffeineMin?: number | null
  caffeineMax?: number | null
  // Nota mínima: mantém monsters com review.stars >= minStars.
  minStars?: number | null
  // true => mantém apenas monsters cujo review.tried é falso/ausente.
  onlyUntried?: boolean
  // Modo do catálogo: 'national' mantém só latas com country === 'Brasil';
  // 'international' mantém só latas com country !== 'Brasil' (null conta como
  // internacional). Ausente/undefined = no-op (não filtra por país).
  mode?: 'national' | 'international'
}

function normalize(value: string): string {
  return value.trim().toLowerCase()
}

// Aplica os critérios combinados com AND sobre a lista de monsters.
// Função pura: retorna uma NOVA lista e não muta a entrada.
export function filterMonsters(
  monsters: Monster[],
  criteria: CatalogFilterCriteria = {},
): Monster[] {
  const search = criteria.search ? normalize(criteria.search) : ''
  const line = criteria.line ?? null
  const { caffeineMin, caffeineMax, minStars, onlyUntried, mode } = criteria

  return monsters.filter((monster) => {
    // Busca textual: nome OU linha OU sabor.
    if (search) {
      const haystack = [monster.name, monster.line, monster.flavor]
        .filter((part): part is string => Boolean(part))
        .map(normalize)
      if (!haystack.some((part) => part.includes(search))) return false
    }

    // Linha: comparação exata.
    if (line != null && monster.line !== line) return false

    // Cafeína: faixa min/max inclusiva. Sem valor de cafeína falha qualquer limite.
    if (caffeineMin != null) {
      if (monster.caffeine_mg == null || monster.caffeine_mg < caffeineMin) {
        return false
      }
    }
    if (caffeineMax != null) {
      if (monster.caffeine_mg == null || monster.caffeine_mg > caffeineMax) {
        return false
      }
    }

    // Nota: review.stars >= minStars. Sem nota (null/ausente) falha qualquer minStars.
    if (minStars != null) {
      const stars = monster.review?.stars
      if (stars == null || stars < minStars) return false
    }

    // Só não experimentados: mantém quando tried é falso/ausente.
    if (onlyUntried) {
      if (monster.review?.tried) return false
    }

    // Modo nacional/internacional, derivado de country.
    // Nacional = 'Brasil'; internacional = qualquer outro valor (inclui null).
    if (mode === 'national' && monster.country !== 'Brasil') return false
    if (mode === 'international' && monster.country === 'Brasil') return false

    return true
  })
}

// Linhas distintas presentes no catálogo, sem nulls e sem duplicatas,
// ordenadas alfabeticamente (pt-BR).
export function distinctLines(monsters: Monster[]): string[] {
  const seen = new Set<string>()
  const lines: string[] = []
  for (const monster of monsters) {
    if (!monster.line) continue
    if (seen.has(monster.line)) continue
    seen.add(monster.line)
    lines.push(monster.line)
  }
  return lines.sort((a, b) => a.localeCompare(b, 'pt-BR'))
}
