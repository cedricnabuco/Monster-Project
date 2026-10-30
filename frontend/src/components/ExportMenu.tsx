import { useEffect, useId, useRef, useState } from 'react'

interface ExportMenuProps {
  onExportJson: () => void
  onExportCsv: () => void
  exportingJson: boolean
  exportingCsv: boolean
}

// Ícone inline (herda a cor via `currentColor`), seguindo a convenção do
// CatalogFilterBar/DiaryPage. Um chevron para baixo que gira 180° quando o
// menu abre.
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

// Botão único "Exportar" que abre um menu dropdown com os formatos
// disponíveis (JSON e CSV). Espelha o padrão de disclosure do
// CatalogFilterBar: fecha ao clicar fora e no Escape (devolvendo o foco ao
// botão), com `aria-haspopup`/`aria-expanded`/`aria-controls`. Toda a lógica
// de download continua nos handlers recebidos por prop — aqui só revelamos as
// opções. Cada item mostra "Exportando…" e fica desabilitado enquanto o
// respectivo export corre.
export default function ExportMenu({
  onExportJson,
  onExportCsv,
  exportingJson,
  exportingCsv,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  // Fecha no Escape (devolvendo o foco ao botão) e ao clicar fora, espelhando
  // o CatalogFilterBar. Listeners ativos apenas enquanto aberto.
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

  function handleJson() {
    onExportJson()
    setOpen(false)
  }

  function handleCsv() {
    onExportCsv()
    setOpen(false)
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={toggleRef}
        type="button"
        className="btn-ghost flex items-center gap-1"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        Exportar
        <ChevronIcon
          className={`transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Formatos de exportação"
          className="card absolute right-0 z-20 mt-1 flex min-w-[10rem] flex-col gap-1 p-2"
        >
          <button
            type="button"
            role="menuitem"
            className="btn-ghost justify-start text-left"
            disabled={exportingJson}
            onClick={handleJson}
          >
            {exportingJson ? 'Exportando…' : 'JSON'}
          </button>
          <button
            type="button"
            role="menuitem"
            className="btn-ghost justify-start text-left"
            disabled={exportingCsv}
            onClick={handleCsv}
          >
            {exportingCsv ? 'Exportando…' : 'CSV'}
          </button>
        </div>
      )}
    </div>
  )
}
