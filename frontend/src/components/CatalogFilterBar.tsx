import { useEffect, useId, useRef, useState } from 'react'
import type { CatalogFilterCriteria } from '../utils/catalogFilter'

interface CatalogFilterBarProps {
  criteria: CatalogFilterCriteria
  onChange: (criteria: CatalogFilterCriteria) => void
  // Linhas distintas presentes no catálogo carregado.
  lines: string[]
}

// Notas possíveis no filtro "nota mínima" (escala 1–7 do StarRating).
const STAR_OPTIONS = [1, 2, 3, 4, 5, 6, 7]

// Ícone inline (herda a cor via `currentColor`), seguindo a convenção do
// DiaryPage. Um chevron para baixo que gira 180° quando o painel abre.
const iconProps = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

// Converte o valor de um input numérico em number | null (vazio = null).
function toNumberOrNull(value: string): number | null {
  if (value.trim() === '') return null
  const n = Number(value)
  return Number.isNaN(n) ? null : n
}

// Barra de busca/filtros controlada, exibida acima da grade do catálogo.
// A barra de busca fica sempre visível e discreta; digitar nela filtra ao vivo
// sem abrir nada. Ao lado dela, um botão chevron revela/oculta um painel
// ancorado logo abaixo com os demais filtros (linha, cafeína, nota mínima e
// "só não experimentados"). O painel fecha ao clicar fora ou ao pressionar
// Escape (devolvendo o foco ao botão), espelhando o padrão do MonsterSelect.
// A lógica de filtragem em si não muda — só a forma de revelar os controles.
export default function CatalogFilterBar({
  criteria,
  onChange,
  lines,
}: CatalogFilterBarProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  function update(patch: Partial<CatalogFilterCriteria>) {
    onChange({ ...criteria, ...patch })
  }

  // Fecha no Escape (devolvendo o foco ao botão de filtros) e ao clicar fora,
  // espelhando o MonsterSelect. Listeners ativos apenas enquanto aberto.
  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onClickOutside)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onClickOutside)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <div className="card flex flex-col gap-2">
        <label className="label" htmlFor="catalog-search">
          Buscar
        </label>
        <div className="flex items-center gap-2">
          <input
            id="catalog-search"
            className="input flex-1"
            type="search"
            placeholder="Nome, linha ou sabor…"
            value={criteria.search ?? ''}
            onChange={(e) => update({ search: e.target.value })}
          />
          <button
            ref={toggleRef}
            type="button"
            className="btn-ghost shrink-0 px-2"
            aria-label="Filtros"
            aria-haspopup="true"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
          >
            <ChevronIcon
              className={`transition-transform duration-200 ease-out ${open ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Filtros"
          className="card absolute z-20 mt-1 flex w-full flex-col gap-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="catalog-line">
                Linha
              </label>
              <select
                id="catalog-line"
                className="input"
                value={criteria.line ?? ''}
                onChange={(e) =>
                  update({ line: e.target.value === '' ? null : e.target.value })
                }
              >
                <option value="">Todas as linhas</option>
                {lines.map((line) => (
                  <option key={line} value={line}>
                    {line}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="catalog-min-stars">
                Nota mínima
              </label>
              <select
                id="catalog-min-stars"
                className="input"
                value={criteria.minStars ?? ''}
                onChange={(e) =>
                  update({ minStars: toNumberOrNull(e.target.value) })
                }
              >
                <option value="">Qualquer nota</option>
                {STAR_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}★ ou mais
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="catalog-caffeine-min">
                Cafeína mín. (mg)
              </label>
              <input
                id="catalog-caffeine-min"
                className="input"
                type="number"
                min={0}
                placeholder="Sem mínimo"
                value={criteria.caffeineMin ?? ''}
                onChange={(e) =>
                  update({ caffeineMin: toNumberOrNull(e.target.value) })
                }
              />
            </div>

            <div>
              <label className="label" htmlFor="catalog-caffeine-max">
                Cafeína máx. (mg)
              </label>
              <input
                id="catalog-caffeine-max"
                className="input"
                type="number"
                min={0}
                placeholder="Sem máximo"
                value={criteria.caffeineMax ?? ''}
                onChange={(e) =>
                  update({ caffeineMax: toNumberOrNull(e.target.value) })
                }
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-monster-text transition-colors hover:text-monster-accent">
            <input
              type="checkbox"
              className="h-4 w-4 accent-monster-accent transition-colors"
              checked={criteria.onlyUntried ?? false}
              onChange={(e) => update({ onlyUntried: e.target.checked })}
            />
            Só não experimentados
          </label>
        </div>
      )}
    </div>
  )
}
