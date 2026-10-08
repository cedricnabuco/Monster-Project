import { useEffect, useMemo, useState } from 'react'
import { createLog, listLogs, listMonsters } from '../api/client'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import type { ConsumptionLog, Monster } from '../types'

function toLocalInputValue(date: Date): string {
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60_000)
  return local.toISOString().slice(0, 16)
}

export function toLocalDayKey(iso: string): string {
  const d = new Date(iso)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatDay(dayKey: string): string {
  const [year, month, day] = dayKey.split('-').map(Number)
  const localDate = new Date(year, month - 1, day)
  return localDate.toLocaleDateString('pt-BR', {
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
  const [submitting, setSubmitting] = useState(false)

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
    } catch (err) {
      console.error('Falha ao carregar o diário:', err)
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
      const created = await createLog({
        monster_id: Number(monsterId),
        situation: situation.trim() || null,
        consumed_at: new Date(consumedAt).toISOString(),
      })
      setLogs((prev) => [created, ...prev])
      setSituation('')
      setConsumedAt(toLocalInputValue(new Date()))
    } catch (err) {
      console.error('Falha ao registrar o consumo:', err)
      setError('Não foi possível registrar o consumo.')
    } finally {
      setSubmitting(false)
    }
  }

  const grouped = useMemo(() => {
    const groups: Record<string, ConsumptionLog[]> = {}
    for (const log of logs) {
      const key = toLocalDayKey(log.consumed_at)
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
              {items.map((log, index) => (
                <div key={log.id} className="card flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex-none text-sm font-bold text-monster-accent">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium">
                        {monsterName.get(log.monster_id) ?? `Monster #${log.monster_id}`}
                      </p>
                      {log.situation && (
                        <p className="text-sm text-monster-muted">{log.situation}</p>
                      )}
                    </div>
                  </div>
                  <span className="flex-none text-sm text-monster-muted">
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
