// Acelera o progresso de scroll (0→1) para uma barra completar ANTES de a linha
// chegar ao meio da tela, ficando cheia/pronta por mais tempo enquanto se rola.
// Satura em 1 quando o progresso real atinge SATURATE_AT. Ainda reverte ao
// rolar de volta. Compartilhado pelas barras de conquista (GamificationCard) e
// pelos gráficos de barra (StatsPage) para terem a MESMA sensação.
const SATURATE_AT = 0.62

export function boostProgress(p: number): number {
  return Math.min(1, p / SATURATE_AT)
}
