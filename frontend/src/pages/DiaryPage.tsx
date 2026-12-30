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

  // Modal de detalhe/edição por registro. `viewingId` guarda o log aberto no
  // modal; `editMode` alterna entre visualização (só leitura) e o formulário de
  // edição dentro do mesmo modal.
  const [viewingId, setViewingId] = useState<number | null>(null)
  const [editMode, setEditMode] = useState(false)

  // Per-log edit/delete state.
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

  // Abre o modal de detalhe de um registro em modo visualização (só leitura).
  function openView(log: ConsumptionLog) {
    setViewingId(log.id)
    setEditMode(false)
    setEditError(null)
  }

  // Fecha o modal e zera o estado de edição associado.
  function closeModal() {
    setViewingId(null)
    setEditMode(false)
    setEditError(null)
  }

  // Entra no modo edição dentro do modal, populando os campos com o log atual.
  function startEdit(log: ConsumptionLog) {
    setEditMonsterId(log.monster_id)
    setEditSituation(log.situation ?? '')
    setEditVolumeMl(log.volume_ml?.toString() ?? '')
    setEditConsumedAt(toLocalInputValue(new Date(log.consumed_at)))
    setEditPhotoData(log.photo_data)
    setEditError(null)
    setEditMode(true)
  }

  // Cancela a edição e volta ao modo visualização (mantém o modal aberto).
  function cancelEdit() {
    setEditMode(false)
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
      // Volta ao modo visualização mantendo o modal aberto; `viewingLog`
      // reflete o `logs` já atualizado.
      setEditMode(false)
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
      // Se o registro apagado era o aberto no modal, fecha o modal.
      if (viewingId === id) closeModal()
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

  // Log aberto no modal (derivado de `logs` para refletir atualizações).
  const viewingLog = useMemo(
    () => logs.find((l) => l.id === viewingId) ?? null,
    [logs, viewingId],
  )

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
              {items.map((log) => (
                <RevealOnScroll
                  key={log.id}
                  className="card flex items-center justify-between gap-3"
                >
                  {/* Região clicável: abre o modal de detalhe/edição. É um
                      alvo acessível (role=button + teclado); o botão "Tomar de
                      novo" fica FORA dela para não aninhar elementos
                      interativos. */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`Ver consumo de ${
                      monsterName.get(log.monster_id) ?? `Monster #${log.monster_id}`
                    }`}
                    onClick={() => openView(log)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        openView(log)
                      }
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-monster-accent"
                  >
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
              ))}
            </div>
          ))}
        </div>
      )}

      <Modal open={viewingId !== null} title="Consumo" onClose={closeModal}>
        {viewingLog &&
          (editMode ? (
            <form
              onSubmit={(e) => void handleEditSubmit(e, viewingLog)}
              className="flex flex-col gap-3"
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
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                {(() => {
                  const rank = rankByMonster.get(viewingLog.monster_id)
                  return rank != null ? (
                    <span
                      className="flex-none text-sm font-bold text-monster-accent"
                      title={`#${rank} no ranking`}
                    >
                      #{rank}
                    </span>
                  ) : null
                })()}
                <p
                  className="text-lg font-medium"
                  style={{ color: monsterColor.get(viewingLog.monster_id) ?? undefined }}
                >
                  {monsterName.get(viewingLog.monster_id) ??
                    `Monster #${viewingLog.monster_id}`}
                </p>
              </div>

              <dl className="flex flex-col gap-2 text-sm">
                {viewingLog.situation && (
                  <div>
                    <dt className="text-monster-muted">Situação</dt>
                    <dd className="text-monster-text">{viewingLog.situation}</dd>
                  </div>
                )}
                {(() => {
                  const effective =
                    viewingLog.volume_ml ??
                    monsterVolume.get(viewingLog.monster_id) ??
                    null
                  return effective != null ? (
                    <div>
                      <dt className="text-monster-muted">Volume</dt>
                      <dd className="text-monster-text">{effective} mL</dd>
                    </div>
                  ) : null
                })()}
                <div>
                  <dt className="text-monster-muted">Quando</dt>
                  <dd className="text-monster-text">
                    {formatDay(toLocalDayKey(viewingLog.consumed_at))} às{' '}
                    {formatTime(viewingLog.consumed_at)}
                  </dd>
                </div>
              </dl>

              {viewingLog.photo_data && (
                <img
                  src={viewingLog.photo_data}
                  alt="Foto do consumo"
                  className="max-h-64 w-full rounded-md object-contain"
                />
              )}

              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  className="btn-primary bg-red-600 hover:bg-red-500"
                  onClick={() => setDeletingId(viewingLog.id)}
                >
                  Apagar
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  aria-label="Editar consumo"
                  onClick={() => startEdit(viewingLog)}
                >
                  Editar
                </button>
              </div>
            </div>
          ))}
      </Modal>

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
