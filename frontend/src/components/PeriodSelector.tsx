import { useEffect, useId, useRef, useState } from 'react'
import type { StatPeriod } from '../types'

// Global time-window selector for the stats screen (Onda 4). A dropdown that,
// when closed, shows the current period's label; opening it reveals every
// period. Mirrors MonsterSelect's accessible listbox pattern (keyboard nav,
// closes on Escape / outside click).
const OPTIONS: { value: StatPeriod; label: string }[] = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
  { value: '90d', label: '90 dias' },
  { value: '180d', label: '180 dias' },
  { value: 'year', label: 'Ano' },
  { value: 'all', label: 'Sempre' },
]

function labelFor(period: StatPeriod): string {
  return OPTIONS.find((o) => o.value === period)?.label ?? period
}

interface PeriodSelectorProps {
  value: StatPeriod
  onChange: (period: StatPeriod) => void
  disabled?: boolean
}

export default function PeriodSelector({
  value,
  onChange,
  disabled = false,
}: PeriodSelectorProps) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listboxId = useId()

  // Alterna o dropdown pelo clique/toque no disparador. Ao fechar, tira o foco
  // do botão (blur) para que o contorno verde de `:focus` (do `.input`) suma
  // junto — no celular, tocar no botão para fechar deixava o foco preso e a
  // borda verde persistia até tocar fora.
  function toggleOpen() {
    if (disabled) return
    setOpen((o) => {
      if (o) triggerRef.current?.blur()
      return !o
    })
  }

  // Ao abrir, posiciona o item ativo sobre o período selecionado.
  useEffect(() => {
    if (!open) return
    const i = OPTIONS.findIndex((o) => o.value === value)
    setActiveIndex(i >= 0 ? i : 0)
  }, [open, value])

  // Fecha no Escape e ao clicar fora, espelhando o MonsterSelect.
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
    const opt = OPTIONS[index]
    if (!opt) return
    onChange(opt.value)
    setOpen(false)
  }

  function onTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return
    if (!open) {
      if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp'
      ) {
        e.preventDefault()
        setOpen(true)
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, OPTIONS.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      selectAt(activeIndex)
    }
  }

  return (
    <div ref={rootRef} className="relative w-44">
      <button
        ref={triggerRef}
        type="button"
        className="input flex items-center justify-between gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Período das estatísticas"
        disabled={disabled}
        onClick={toggleOpen}
        onKeyDown={onTriggerKeyDown}
      >
        <span className="truncate">{labelFor(value)}</span>
        <svg
          className={`h-4 w-4 flex-none text-monster-muted transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ul
          role="listbox"
          id={listboxId}
          aria-label="Período das estatísticas"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-monster-border bg-monster-surface-2 py-1 shadow-xl"
        >
          {OPTIONS.map((opt, index) => {
            const isSelected = opt.value === value
            const isActive = index === activeIndex
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`flex w-full items-center px-3 py-2 text-left text-sm ${
                    isActive
                      ? 'bg-monster-surface text-monster-accent'
                      : 'text-monster-text'
                  }`}
                  onClick={() => selectAt(index)}
                  onMouseEnter={() => setActiveIndex(index)}
                >
                  <span className="truncate">{opt.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
