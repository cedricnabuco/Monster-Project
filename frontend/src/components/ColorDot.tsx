// Bolinha de cor da lata. Reaproveita o padrão de RankingPage/MonsterDetailPage:
// usa `monster.color` (hex) e cai num cinza-neutro (#171717) com borda quando a
// cor é null, sem quebrar. Extraído do MonsterSelect para ser reusado também
// pelo card de destaques das estatísticas (Onda 4).
export function ColorDot({ color }: { color: string | null }) {
  return (
    <span
      className="h-3 w-3 flex-none rounded-full border border-monster-border"
      style={{ backgroundColor: color || '#171717' }}
      aria-hidden
    />
  )
}
