import { useState } from 'react'
import MonsterSelect from './MonsterSelect'
import PhotoInput from './PhotoInput'
import type { ConsumptionLogCreate, Monster } from '../types'

// Converte um Date para o valor de um <input type="datetime-local"> no fuso
// local (YYYY-MM-DDTHH:mm), descontando o offset. Mesma lógica que a DiaryPage
// usava inline; exportada para reuso/teste.
export function toLocalInputValue(date: Date): string {
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60_000)
  return local.toISOString().slice(0, 16)
}

interface LogEntryFormProps {
  // Latas já ordenadas (consumo mais recente primeiro) para o seletor.
  monsters: Monster[]
  // Dispara o POST /logs; resolve quando o registro foi criado. Lança em erro.
  onSubmit: (payload: ConsumptionLogCreate) => Promise<void>
}

// Formulário completo de registro de consumo (lata, situação, volume, quando).
// Dono do próprio estado de campos; reseta após um submit bem-sucedido. Mantém
// o mesmo payload de antes: situação/volume vazios viram null; consumed_at em
// ISO. A seleção da lata é o único campo obrigatório.
export default function LogEntryForm({ monsters, onSubmit }: LogEntryFormProps) {
  const [monsterId, setMonsterId] = useState<number | ''>(
    monsters.length > 0 ? monsters[0].id : '',
  )
  const [situation, setSituation] = useState('')
  const [volumeMl, setVolumeMl] = useState('')
  const [consumedAt, setConsumedAt] = useState(toLocalInputValue(new Date()))
  const [photoData, setPhotoData] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (monsterId === '') return
    setSubmitting(true)
    try {
      await onSubmit({
        monster_id: Number(monsterId),
        situation: situation.trim() || null,
        volume_ml: volumeMl.trim() === '' ? null : Number(volumeMl),
        consumed_at: new Date(consumedAt).toISOString(),
        photo_data: photoData,
      })
      // Reset: mantém a lata selecionada, limpa situação/volume/foto e volta o
      // "quando" para agora.
      setSituation('')
      setVolumeMl('')
      setConsumedAt(toLocalInputValue(new Date()))
      setPhotoData(null)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div>
        <label className="label" htmlFor="monster">Qual Monster?</label>
        <MonsterSelect
          id="monster"
          monsters={monsters}
          value={monsterId}
          onChange={(id) => setMonsterId(id)}
          aria-label="Qual Monster?"
        />
      </div>
      <div>
        <label className="label" htmlFor="situation">Situação</label>
        <input
          id="situation"
          className="input"
          placeholder="Ex.: na academia, estudando…"
          value={situation}
          onChange={(e) => setSituation(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="volume">Volume (mL)</label>
        <input
          id="volume"
          type="number"
          min={0}
          className="input"
          placeholder="Opcional — usa o volume padrão da lata"
          value={volumeMl}
          onChange={(e) => setVolumeMl(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="when">Quando</label>
        <input
          id="when"
          type="datetime-local"
          className="input"
          value={consumedAt}
          onChange={(e) => setConsumedAt(e.target.value)}
        />
      </div>
      <div>
        <PhotoInput value={photoData} onChange={setPhotoData} />
      </div>
      <button
        type="submit"
        className="btn-primary self-start"
        disabled={submitting || monsters.length === 0}
      >
        {submitting ? 'Registrando…' : 'Confirmar'}
      </button>
    </form>
  )
}
