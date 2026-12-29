import { useEffect, useMemo, useState } from 'react'
import {
  createLog,
  deleteLog,
  getRanking,
  listLogs,
  listMonsters,
  updateLog,
} from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import LogEntryForm, { toLocalInputValue } from '../components/LogEntryForm'
import Modal from '../components/Modal'
import MonsterSelect from '../components/MonsterSelect'
import PhotoInput from '../components/PhotoInput'
import RevealOnScroll from '../components/RevealOnScroll'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import type {
  ConsumptionLog,
  ConsumptionLogCreate,
  ConsumptionLogUpdate,
  Monster,
} from '../types'
import {
  sortMonstersByRecent,
  topMonstersForQuickLog,
} from '../utils/diaryMonsterOrder'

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

// Ícones inline (herdam a cor via `currentColor`) para as ações de cada registro.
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

function RestartIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  )
}

function PencilIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  )
}

export default function DiaryPage() {
  const [monsters, setMonsters] = useState<Monster[]>([])
  const [logs, setLogs] = useState<ConsumptionLog[]>([])
  const [ranking, setRanking] = useState<Monster[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Modal de registro ("Registrar consumo").
  const [registerOpen, setRegisterOpen] = useState(false)
  // Atalho de 1 toque em andamento (id da lata), para spinner + anti-duplo-clique.
  const [quickLoggingId, setQuickLoggingId] = useState<number | null>(null)

  // Per-log edit/delete state.
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editMonsterId, setEditMonsterId] = useState<number | ''>('')
  const [editSituation, setEditSituation] = useState('')
  const [editVolumeMl, setEditVolumeMl] = useState('')
  const [editConsumedAt, setEditConsumedAt] = useState('')
  const [editPhotoData, setEditPhotoData] = useState<string | null>(null)
  const [editError, setEditError] = useState<string | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  // Log sendo recriado via "Tomei de novo" (evita duplo clique).
  const [repeatingId, setRepeatingId] = useState<number | null>(null)

  // Monsters ordenados por consumo mais recente primeiro (sem log ao final em
  // ordem alfabética do backend). Reusado nos seletores de criação e edição.
  const orderedMonsters = useMemo(
    () => sortMonstersByRecent(monsters, logs),
    [monsters, logs],
  )

  // As 3 latas mais consumidas (últimos 30 dias, com fallback pro histórico)
  // para os atalhos de 1 toque no topo da modal de registro.
  const quickMonsters = useMemo(
    () => topMonstersForQuickLog(monsters, logs),
    [monsters, logs],
  )

  const monsterName = useMemo(() => {
    const map = new Map<number, string>()
    monsters.forEach((m) => map.set(m.id, m.name))
    return map
  }, [monsters])

  // Cor (hex) de cada lata, para colorir o título do registro.
  const monsterColor = useMemo(() => {
    const map = new Map<number, string | null>()
    monsters.forEach((m) => map.set(m.id, m.color))
    return map
  }, [monsters])

  // Posição de cada lata no ranking (1 = top 1). A ordem vem de getRanking()
  // (experimentadas, por estrelas desc; não avaliadas ficam de fora).
  const rankByMonster = useMemo(() => {
    const map = new Map<number, number>()
    ranking.forEach((m, i) => map.set(m.id, i + 1))
    return map
  }, [ranking])

  // Each monster's default can volume, for computing a log's effective volume.
  const monsterVolume = useMemo(() => {
    const map = new Map<number, number | null>()
    monsters.forEach((m) => map.set(m.id, m.volume_ml))
    return map
  }, [monsters])

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const [ms, ls, rk] = await Promise.all([
        listMonsters(),
        listLogs(),
        getRanking(),
      ])
      setMonsters(ms)
      setLogs(ls)
      setRanking(rk)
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

  // Registro pelo formulário completo da modal. Lança em erro para o form
  // reverter o estado "Registrando…"; aqui fechamos a modal no sucesso.
  async function handleCreate(payload: ConsumptionLogCreate) {
    try {
      const created = await createLog(payload)
      setLogs((prev) => [created, ...prev])
      setError(null)
      setRegisterOpen(false)
    } catch (err) {
      console.error('Falha ao registrar o consumo:', err)
      setError('Não foi possível registrar o consumo.')
      throw err
    }
  }

  // Atalho de 1 toque: cadastra a lata "agora", cru (sem situação/volume).
  // Aguarda o 201, insere no topo e fecha a modal. Em erro, mantém a modal e
  // mostra a mensagem padrão da página.
  async function handleQuickLog(monster: Monster) {
    if (quickLoggingId !== null) return
    setQuickLoggingId(monster.id)
    try {
      const created = await createLog({
        monster_id: monster.id,
        situation: null,
        volume_ml: null,
        consumed_at: new Date().toISOString(),
        photo_data: null,
      })
      setLogs((prev) => [created, ...prev])
      setError(null)
      setRegisterOpen(false)
    } catch (err) {
      console.error('Falha ao registrar o consumo:', err)
      setError('Não foi possível registrar o consumo.')
    } finally {
      setQuickLoggingId(null)
    }
  }

  function startEdit(log: ConsumptionLog) {
    setEditingId(log.id)
    setEditMonsterId(log.monster_id)
    setEditSituation(log.situation ?? '')
    setEditVolumeMl(log.volume_ml?.toString() ?? '')
    setEditConsumedAt(toLocalInputValue(new Date(log.consumed_at)))
    setEditPhotoData(log.photo_data)
    setEditError(null)
  }

  function cancelEdit() {
    setEditingId(null)
    setEditError(null)
  }

  async function handleEditSubmit(e: React.FormEvent, log: ConsumptionLog) {
    e.preventDefault()
    if (editMonsterId === '') {
      setEditError('Selecione um Monster.')
      return
    }
    if (!editConsumedAt || Number.isNaN(new Date(editConsumedAt).getTime())) {
      setEditError('Informe uma data e hora válidas.')
      return
    }

    // Send only the fields that actually changed.
    const payload: ConsumptionLogUpdate = {}
    if (Number(editMonsterId) !== log.monster_id) {
      payload.monster_id = Number(editMonsterId)
    }
    const trimmedSituation = editSituation.trim() || null
    if (trimmedSituation !== (log.situation ?? null)) {
      payload.situation = trimmedSituation
    }
    const newVolumeMl = editVolumeMl.trim() === '' ? null : Number(editVolumeMl)
    if (newVolumeMl !== (log.volume_ml ?? null)) {
      payload.volume_ml = newVolumeMl
    }
    const newConsumedAt = new Date(editConsumedAt).toISOString()
    if (newConsumedAt !== new Date(log.consumed_at).toISOString()) {
      payload.consumed_at = newConsumedAt
    }
    // Só envia photo_data quando mudou: nova foto ou remoção (null) de uma foto
    // que existia antes.
    if (editPhotoData !== (log.photo_data ?? null)) {
      payload.photo_data = editPhotoData
    }

    setSavingEdit(true)
    try {
      const updated = await updateLog(log.id, payload)
      setLogs((prev) => prev.map((l) => (l.id === log.id ? updated : l)))
      setEditingId(null)
      setEditError(null)
    } catch (err) {
      console.error('Falha ao atualizar o consumo:', err)
      setError('Não foi possível atualizar o consumo.')
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleConfirmDelete() {
    if (deletingId == null) return
    const id = deletingId
    setDeletingId(null)
    try {
      await deleteLog(id)
      setLogs((prev) => prev.filter((l) => l.id !== id))
    } catch (err) {
      console.error('Falha ao apagar o consumo:', err)
      setError('Não foi possível apagar o consumo.')
    }
  }

  // "Tomei de novo": cria um novo log reusando monster/situação/volume do
  // registro-fonte, com consumed_at = agora (mesmo formato ISO do handleSubmit).
  async function handleRepeat(log: ConsumptionLog) {
    setRepeatingId(log.id)
    try {
      const created = await createLog({
        monster_id: log.monster_id,
        situation: log.situation,
        volume_ml: log.volume_ml,
        consumed_at: new Date().toISOString(),
        photo_data: null,
      })
      setLogs((prev) => [created, ...prev])
    } catch (err) {
      console.error('Falha ao registrar o consumo:', err)
      setError('Não foi possível registrar o consumo.')
    } finally {
      setRepeatingId(null)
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
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Diário</h2>
        <button
          type="button"
          className="btn-primary"
          disabled={monsters.length === 0}
          onClick={() => setRegisterOpen(true)}
        >
          Registrar consumo
        </button>
      </div>
      {monsters.length === 0 && (
        <p className="text-sm text-monster-muted">
          Cadastre um Monster no catálogo antes de registrar.
        </p>
      )}

      <Modal
        open={registerOpen}
        title="Registrar consumo"
        onClose={() => setRegisterOpen(false)}
      >
        {quickMonsters.length > 0 && (
          <div className="mb-4 flex flex-col gap-2">
            <p className="text-sm text-monster-muted">
              Mais consumidas — 1 toque registra agora:
            </p>
            <div className="flex flex-wrap gap-2">
              {quickMonsters.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="flex items-center gap-2 rounded-full border border-monster-border px-3 py-1.5 text-sm hover:border-monster-accent hover:text-monster-accent disabled:opacity-60"
                  disabled={quickLoggingId !== null}
                  onClick={() => void handleQuickLog(m)}
                >
                  {quickLoggingId === m.id ? (
                    <span
                      className="h-3 w-3 flex-none animate-spin rounded-full border-2 border-monster-border border-t-monster-accent"
                      aria-hidden
                    />
                  ) : (
                    <span
                      className="h-3 w-3 flex-none rounded-full border border-monster-border"
                      style={{ backgroundColor: m.color || '#171717' }}
                      aria-hidden
                    />
                  )}
                  <span className="truncate">{m.name}</span>
                </button>
              ))}
            </div>
            <div className="mt-1 border-t border-monster-border" />
          </div>
        )}
        <LogEntryForm monsters={orderedMonsters} onSubmit={handleCreate} />
      </Modal>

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
              <h3
                className="text-sm font-semibold capitalize text-monster-accent"
                style={{
                  // Cor da lata só quando TODOS os registros do dia são da mesma
                  // lata com cor definida; dias com cores diferentes (ou sem cor)
                  // mantêm o accent padrão.
                  color: (() => {
                    const colors = items.map((l) => monsterColor.get(l.monster_id) ?? null)
                    const [first] = colors
                    return first != null && colors.every((c) => c === first)
                      ? first
                      : undefined
                  })(),
                }}
              >
                {formatDay(day)}
              </h3>
              {items.map((log) =>
                editingId === log.id ? (
                  <form
                    key={log.id}
                    onSubmit={(e) => void handleEditSubmit(e, log)}
                    className="card flex flex-col gap-3"
                  >
                    <div>
                      <label className="label">Qual Monster?</label>
                      <MonsterSelect
                        monsters={orderedMonsters}
                        value={editMonsterId}
                        onChange={(id) => setEditMonsterId(id)}
                        aria-label="Qual Monster?"
                      />
                    </div>
                    <div>
                      <label className="label">Situação</label>
                      <input
                        className="input"
                        value={editSituation}
                        onChange={(e) => setEditSituation(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label">Volume (mL)</label>
                      <input
                        type="number"
                        min={0}
                        className="input"
                        placeholder="Opcional — usa o volume padrão da lata"
                        value={editVolumeMl}
                        onChange={(e) => setEditVolumeMl(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label">Quando</label>
                      <input
                        type="datetime-local"
                        className="input"
                        value={editConsumedAt}
                        onChange={(e) => setEditConsumedAt(e.target.value)}
                      />
                    </div>
                    <PhotoInput value={editPhotoData} onChange={setEditPhotoData} />
                    {editError && <p className="text-sm text-red-400">{editError}</p>}
                    <div className="flex justify-end gap-2">
                      <button type="button" className="btn-ghost" onClick={cancelEdit}>
                        Cancelar
                      </button>
                      <button type="submit" className="btn-primary" disabled={savingEdit}>
                        {savingEdit ? 'Salvando…' : 'Salvar'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <RevealOnScroll
                    key={log.id}
                    className="card flex items-center justify-between gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {(() => {
                        // Posição da lata no ranking (#1 = top 1). Latas ainda não
                        // avaliadas ficam fora do ranking e não exibem posição.
                        const rank = rankByMonster.get(log.monster_id)
                        return rank != null ? (
                          <span
                            className="flex-none text-sm font-bold text-monster-accent"
                            title={`#${rank} no ranking`}
                          >
                            #{rank}
                          </span>
                        ) : null
                      })()}
                      <div className="min-w-0">
                        <p
                          className="font-medium"
                          style={{ color: monsterColor.get(log.monster_id) ?? undefined }}
                        >
                          {monsterName.get(log.monster_id) ?? `Monster #${log.monster_id}`}
                        </p>
                        {log.situation && (
                          <p className="text-sm text-monster-muted">{log.situation}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-none flex-col items-end gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="rounded-full border border-monster-border p-2 text-monster-muted hover:border-monster-accent hover:text-monster-accent"
                          aria-label="Tomar de novo"
                          title="Tomei de novo"
                          disabled={repeatingId === log.id}
                          onClick={() => void handleRepeat(log)}
                        >
                          <RestartIcon
                            className={repeatingId === log.id ? 'animate-spin' : undefined}
                          />
                        </button>
                        <button
                          type="button"
                          className="rounded-full border border-monster-border p-2 text-monster-muted hover:border-monster-accent hover:text-monster-accent"
                          aria-label="Editar consumo"
                          title="Editar"
                          onClick={() => startEdit(log)}
                        >
                          <PencilIcon />
                        </button>
                        <button
                          type="button"
                          className="rounded-full border border-red-400/60 p-2 text-red-400 hover:border-red-300 hover:text-red-300"
                          aria-label="Apagar consumo"
                          title="Apagar"
                          onClick={() => setDeletingId(log.id)}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-monster-muted">
                        {(() => {
                          // Effective volume: the log override wins, otherwise the
                          // monster's default can volume.
                          const effective = log.volume_ml ?? monsterVolume.get(log.monster_id) ?? null
                          return effective != null ? <span>{effective} mL</span> : null
                        })()}
                        <span>{formatTime(log.consumed_at)}</span>
                      </div>
                    </div>
                  </RevealOnScroll>
                ),
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deletingId !== null}
        title="Apagar consumo?"
        body="Este registro de consumo será removido do diário. Esta ação não pode ser desfeita."
        confirmLabel="Apagar"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingId(null)}
      />
    </section>
  )
}
