import { useEffect, useMemo, useRef, useState } from 'react'
import {
  createLog,
  listLogs,
  listMonsters,
  resolvePhotoUrl,
  uploadLogPhoto,
} from '../api/client'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import type { ConsumptionLog, Monster } from '../types'

function toLocalInputValue(date: Date): string {
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60_000)
  return local.toISOString().slice(0, 16)
}

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function DiaryPage() {
  const [monsters, setMonsters] = useState<Monster[]>([])
  const [logs, setLogs] = useState<ConsumptionLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [monsterId, setMonsterId] = useState<number | ''>('')
  const [situation, setSituation] = useState('')
  const [consumedAt, setConsumedAt] = useState(toLocalInputValue(new Date()))
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    setPhoto(file)
    setPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return file ? URL.createObjectURL(file) : null
    })
  }

  function clearPhoto() {
    setPhoto(null)
    setPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const monsterName = useMemo(() => {
    const map = new Map<number, string>()
    monsters.forEach((m) => map.set(m.id, m.name))
    return map
  }, [monsters])

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [ms, ls] = await Promise.all([listMonsters(), listLogs()])
      setMonsters(ms)
      setLogs(ls)
      if (ms.length > 0 && monsterId === '') setMonsterId(ms[0].id)
    } catch {
      setError('Não foi possível carregar o diário.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (monsterId === '') return
    setSubmitting(true)
    try {
      let created = await createLog({
        monster_id: Number(monsterId),
        situation: situation.trim() || null,
        consumed_at: new Date(consumedAt).toISOString(),
      })
      if (photo) {
        // Upload the photo and use the updated log (with photo_url) returned.
        created = await uploadLogPhoto(created.id, photo)
      }
      setLogs((prev) => [created, ...prev])
      setSituation('')
      setConsumedAt(toLocalInputValue(new Date()))
      clearPhoto()
    } catch {
      setError('Não foi possível registrar o consumo.')
    } finally {
      setSubmitting(false)
    }
  }

  const grouped = useMemo(() => {
    const groups: Record<string, ConsumptionLog[]> = {}
    for (const log of logs) {
      const key = log.consumed_at.slice(0, 10)
      ;(groups[key] ??= []).push(log)
    }
    return Object.entries(groups).sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [logs])

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">Diário</h2>

      <form onSubmit={handleSubmit} className="card flex flex-col gap-3">
        <div>
          <label className="label" htmlFor="monster">Qual Monster?</label>
          <select
            id="monster"
            className="input"
            value={monsterId}
            onChange={(e) => setMonsterId(e.target.value ? Number(e.target.value) : '')}
            required
          >
            <option value="" disabled>
              Selecione…
            </option>
            {monsters.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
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
          <label className="label" htmlFor="photo">Foto (opcional)</label>
          <input
            id="photo"
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="input"
            onChange={handlePhotoChange}
          />
          {photoPreview && (
            <div className="mt-2 flex items-center gap-3">
              <img
                src={photoPreview}
                alt="Prévia da foto"
                className="h-20 w-20 rounded-lg object-cover"
              />
              <button
                type="button"
                className="text-sm text-monster-muted underline"
                onClick={clearPhoto}
              >
                Remover foto
              </button>
            </div>
          )}
        </div>
        <button
          type="submit"
          className="btn-primary self-start"
          disabled={submitting || monsters.length === 0}
        >
          {submitting ? 'Registrando…' : 'Registrar consumo'}
        </button>
        {monsters.length === 0 && (
          <p className="text-sm text-monster-muted">
            Cadastre um Monster no catálogo antes de registrar.
          </p>
        )}
      </form>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : logs.length === 0 ? (
        <EmptyState message="Nenhum consumo registrado ainda." />
      ) : (
        <div className="flex flex-col gap-4">
          {grouped.map(([day, items]) => (
            <div key={day} className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold capitalize text-monster-accent">
                {formatDay(day)}
              </h3>
              {items.map((log) => (
                <div key={log.id} className="card flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {log.photo_url && (
                      <img
                        src={resolvePhotoUrl(log.photo_url)}
                        alt="Foto do registro"
                        loading="lazy"
                        className="h-14 w-14 flex-shrink-0 rounded-lg object-cover"
                      />
                    )}
                    <div>
                      <p className="font-medium">
                        {monsterName.get(log.monster_id) ?? `Monster #${log.monster_id}`}
                      </p>
                      {log.situation && (
                        <p className="text-sm text-monster-muted">{log.situation}</p>
                      )}
                    </div>
                  </div>
                  <span className="text-sm text-monster-muted">
                    {formatTime(log.consumed_at)}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
