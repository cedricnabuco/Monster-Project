import { useRef, useState } from 'react'
import { fileToResizedDataUrl } from '../utils/imageResize'

// Maior lado da imagem processada (px) e qualidade do JPEG, conforme o design.
const MAX_EDGE = 1024
const QUALITY = 0.7

interface PhotoInputProps {
  // Data URL da foto atual, ou null quando não há foto selecionada.
  value: string | null
  // Emite a nova data URL ao selecionar uma imagem, ou null ao remover.
  onChange: (dataUrl: string | null) => void
}

// Controle reutilizável para anexar uma foto a um registro de consumo.
// Componente controlado: o dono mantém a data URL em `value` e recebe as
// mudanças por `onChange`. Usado na criação e na edição inline.
export default function PhotoInput({ value, onChange }: PhotoInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setError(null)
    setProcessing(true)
    try {
      const dataUrl = await fileToResizedDataUrl(file, MAX_EDGE, QUALITY)
      onChange(dataUrl)
    } catch {
      // Imagem não decodificável (1.9): avisa e não anexa data URL.
      setError('Não foi possível ler a imagem. Tente outro arquivo.')
      // Limpa o input para permitir escolher o mesmo arquivo novamente.
      if (inputRef.current) inputRef.current.value = ''
    } finally {
      setProcessing(false)
    }
  }

  function handleRemove() {
    setError(null)
    onChange(null)
    // Limpa o input para que a prévia suma e o mesmo arquivo possa ser
    // reescolhido depois.
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="label" htmlFor="photo">Foto (opcional)</label>
      <input
        ref={inputRef}
        id="photo"
        type="file"
        accept="image/*"
        capture="environment"
        className="input"
        onChange={handleFileChange}
        disabled={processing}
      />

      {processing && (
        <p className="text-sm text-monster-muted">Processando imagem…</p>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      {value && (
        <div className="flex flex-col items-start gap-2">
          <img
            src={value}
            alt="Prévia da foto selecionada"
            className="max-h-48 rounded-lg border border-monster-border object-contain"
          />
          <button type="button" className="btn-ghost" onClick={handleRemove}>
            Remover
          </button>
        </div>
      )}
    </div>
  )
}
