import type { CatalogSortKey } from '../utils/catalogSort'

interface CatalogControlsProps {
  sortKey: CatalogSortKey
  groupByLine: boolean
  onChange: (next: { sortKey: CatalogSortKey; groupByLine: boolean }) => void
}

const SORT_OPTIONS: { value: CatalogSortKey; label: string }[] = [
  { value: 'stars', label: 'Nota' },
  { value: 'name', label: 'Nome' },
  { value: 'caffeine', label: 'Cafeína' },
  { value: 'mostConsumed', label: 'Mais consumido' },
]

// Controles de ordenação + agrupamento, exibidos acima da grade do catálogo.
// Componente controlado: emite { sortKey, groupByLine } pra cima.
export default function CatalogControls({
  sortKey,
  groupByLine,
  onChange,
}: CatalogControlsProps) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div>
        <label className="label" htmlFor="catalog-sort">
          Ordenar por
        </label>
        <select
          id="catalog-sort"
          className="input"
          value={sortKey}
          onChange={(e) =>
            onChange({ sortKey: e.target.value as CatalogSortKey, groupByLine })
          }
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <label className="flex items-center gap-2 pb-2 text-sm text-monster-text">
        <input
          type="checkbox"
          className="h-4 w-4 accent-monster-accent"
          checked={groupByLine}
          onChange={(e) =>
            onChange({ sortKey, groupByLine: e.target.checked })
          }
        />
        Agrupar por linha
      </label>
    </div>
  )
}
