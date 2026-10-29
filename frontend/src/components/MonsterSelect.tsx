import { useEffect, useId, useRef, useState } from 'react'
import type { Monster } from '../types'

interface MonsterSelectProps {
  id?: string
  monsters: Monster[]
  value: number | ''
  onChange: (id: number) => void
  placeholder?: string
  'aria-label'?: string
  disabled?: boolean
}

// Bolinha de cor da lata. Reaproveita o padrão de RankingPage/MonsterDetailPage:
// usa `monster.color` (hex) e cai num cinza-neutro (#171717) com borda quando a
// cor é null, sem quebrar.
function ColorDot({ color }: { color: string | null }) {
  return (
    <span
      className="h-3 w-3 flex-none rounded-full border border-monster-border"
      style={{ backgroundColor: color || '#171717' }}
      aria-hidden
    />
  )
}

// Seletor acessível de Monster: um botão-trigger que abre um listbox com uma
// bolinha da cor da lata ao lado de cada nome. Substitui o <select> nativo, que
// não renderiza a bolinha de forma confiável. Navegável por teclado (setas,
// Enter/Espaço, Escape) e fecha ao clicar fora. A ordem das opções é
// exatamente a ordem do array `monsters` recebido.
export default function MonsterSelect({
  id,
  monsters,
  value,
  onChange,
  placeholder = 'Selecione…',
  'aria-label': ariaLabel,
  disabled = false,
}: MonsterSelectProps) {
  const [open, setOpen] = useState(false)
  // Índice do item ativo (destacado) enquanto a lista está aberta.
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const listboxId = useId()

  const selected = value === '' ? null : monsters.find((m) => m.id === value) ?? null

  // Ao abrir, posiciona o item ativo sobre o selecionado (ou o primeiro).
  useEffect(() => {
    if (!open) return
    const selectedIndex = monsters.findIndex((m) => m.id === value)
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
  }, [open, monsters, value])

  // Fecha no Escape e ao clicar fora, espelhando o ConfirmDialog.
  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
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

  function selectAt(index: number) {
    const monster = monsters[index]
    if (!monster) return
    onChange(monster.id)
    setOpen(false)
  }

  function onTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        setOpen(true)
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, monsters.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      selectAt(activeIndex)
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        id={id}
        className="input flex items-center gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onTriggerKeyDown}
      >
        {selected ? (
          <>
            <ColorDot color={selected.color} />
            <span className="truncate">{selected.name}</span>
          </>
        ) : (
          <span className="truncate text-monster-muted">{placeholder}</span>
        )}
      </button>

      {open && (
        <ul
          role="listbox"
          id={listboxId}
          aria-label={ariaLabel}
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-monster-border bg-monster-surface-2 py-1 shadow-xl"
        >
          {monsters.map((m, index) => {
            const isSelected = m.id === value
            const isActive = index === activeIndex
            return (
              <li key={m.id} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${
                    isActive ? 'bg-monster-surface text-monster-accent' : 'text-monster-text'
                  }`}
                  onClick={() => selectAt(index)}
                  onMouseEnter={() => setActiveIndex(index)}
                >
                  <ColorDot color={m.color} />
                  <span className="truncate">{m.name}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
