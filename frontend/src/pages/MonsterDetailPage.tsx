import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { getMonster, updateMonster, upsertReview } from '../api/client'
import StarRating from '../components/StarRating'
import { ErrorState, Loading } from '../components/StateViews'
import type { Monster, MonsterUpdate } from '../types'

// Ícone de lápis (o mesmo desenho usado nos cards de consumo do diário),
// herdando a cor via currentColor.
function PencilIcon({ className }: { className?: string }) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable={false}
      className={className}
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

export default function MonsterDetailPage() {
  const { id } = useParams<{ id: string }>()
  const monsterId = Number(id)

  // Origem da navegação (vinda do state do Link do catálogo/ranking). O botão
  // voltar retorna à tela correta; sem state (ex.: link direto/refresh) cai no
  // catálogo.
  const location = useLocation()
  const backTo =
    (location.state as { from?: string } | null)?.from ?? '/'
  const backLabel =
    backTo === '/ranking' ? '← Voltar ao ranking' : '← Voltar ao catálogo'

  const [monster, setMonster] = useState<Monster | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingReview, setSavingReview] = useState(false)
  const [note, setNote] = useState('')
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState<MonsterUpdate>({})
  const [savingEdit, setSavingEdit] = useState(false)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const data = await getMonster(monsterId)
      setMonster(data)
      setNote(data.review?.note ?? '')
    } catch (err) {
      console.error('Falha ao carregar o Monster:', err)
      setError('Não foi possível carregar este Monster.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!Number.isNaN(monsterId)) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monsterId])

  async function saveReview(patch: { tried?: boolean; stars?: number | null; note?: string | null }) {
    if (!monster) return
    const review = monster.review
    setSavingReview(true)
    try {
      const updated = await upsertReview(monster.id, {
        tried: patch.tried ?? review?.tried ?? true,
        stars: patch.stars ?? review?.stars ?? null,
        note: patch.note ?? review?.note ?? null,
      })
      setMonster({ ...monster, review: updated })
    } catch (err) {
      console.error('Falha ao salvar a avaliação:', err)
      setError('Não foi possível salvar a avaliação.')
    } finally {
      setSavingReview(false)
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!monster) return
    setSavingEdit(true)
    try {
      const updated = await updateMonster(monster.id, editForm)
      setMonster({ ...updated, review: monster.review })
      setEditing(false)
    } catch (err) {
      console.error('Falha ao atualizar os dados da lata:', err)
      setError('Não foi possível atualizar os dados da lata.')
    } finally {
      setSavingEdit(false)
    }
  }

  function startEdit() {
    if (!monster) return
    setEditForm({
      name: monster.name,
      line: monster.line,
      color: monster.color,
      flavor: monster.flavor,
      caffeine_mg: monster.caffeine_mg,
      volume_ml: monster.volume_ml,
      calories: monster.calories,
      sugar_g: monster.sugar_g,
      country: monster.country,
    })
    setEditing(true)
  }

  if (loading) return <Loading />
  if (error && !monster) return <ErrorState message={error} />
  if (!monster) return <ErrorState message="Monster não encontrado." />

  const review = monster.review
  const tried = review?.tried ?? false

  return (
    <section className="flex flex-col gap-4">
      <Link to={backTo} className="text-sm text-monster-muted hover:text-monster-accent">
        {backLabel}
      </Link>

      <div className="card relative flex gap-4">
        {monster.photo_url ? (
          <img
            src={monster.photo_url}
            alt={monster.name}
            className="h-24 w-24 flex-none rounded-lg bg-black/20 object-contain p-1"
          />
        ) : (
          <div
            className="h-24 w-24 flex-none rounded-lg border border-monster-border"
            style={{ backgroundColor: monster.color || '#171717' }}
            aria-hidden
          />
        )}
        <div className="min-w-0">
          <h2 className="text-xl font-bold">{monster.name}</h2>
          <p className="text-sm text-monster-muted">
            {monster.line} · {monster.flavor} · {monster.country}
          </p>
          <dl className="mt-3 flex flex-wrap gap-4 text-sm">
            <div>
              <dt className="text-monster-muted">Cafeína</dt>
              <dd className="font-semibold text-monster-accent">{monster.caffeine_mg} mg</dd>
            </div>
            <div>
              <dt className="text-monster-muted">Volume</dt>
              <dd className="font-semibold">{monster.volume_ml} mL</dd>
            </div>
            <div>
              <dt className="text-monster-muted">Calorias</dt>
              <dd className="font-semibold">{monster.calories}</dd>
            </div>
            <div>
              <dt className="text-monster-muted">Açúcar</dt>
              <dd className="font-semibold">{monster.sugar_g} g</dd>
            </div>
          </dl>
        </div>

        <button
          type="button"
          className="absolute bottom-3 right-3 rounded-full border border-monster-border p-2 text-monster-muted hover:border-monster-accent hover:text-monster-accent"
          aria-label="Editar dados da lata"
          title="Editar dados da lata"
          onClick={startEdit}
        >
          <PencilIcon />
        </button>
      </div>

      {editing && (
        <form onSubmit={saveEdit} className="card grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Nome</label>
            <input
              className="input"
              value={editForm.name ?? ''}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Linha</label>
            <input
              className="input"
              value={editForm.line ?? ''}
              onChange={(e) => setEditForm((f) => ({ ...f, line: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Sabor</label>
            <input
              className="input"
              value={editForm.flavor ?? ''}
              onChange={(e) => setEditForm((f) => ({ ...f, flavor: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Cafeína (mg)</label>
            <input
              type="number"
              className="input"
              value={editForm.caffeine_mg ?? 0}
              onChange={(e) => setEditForm((f) => ({ ...f, caffeine_mg: Number(e.target.value) }))}
            />
          </div>
          <div>
            <label className="label">Volume (mL)</label>
            <input
              type="number"
              className="input"
              value={editForm.volume_ml ?? 0}
              onChange={(e) => setEditForm((f) => ({ ...f, volume_ml: Number(e.target.value) }))}
            />
          </div>
          <div>
            <label className="label">Calorias</label>
            <input
              type="number"
              className="input"
              value={editForm.calories ?? 0}
              onChange={(e) => setEditForm((f) => ({ ...f, calories: Number(e.target.value) }))}
            />
          </div>
          <div>
            <label className="label">Açúcar (g)</label>
            <input
              type="number"
              step="0.1"
              className="input"
              value={editForm.sugar_g ?? 0}
              onChange={(e) => setEditForm((f) => ({ ...f, sugar_g: Number(e.target.value) }))}
            />
          </div>
          <div>
            <label className="label">País</label>
            <input
              className="input"
              value={editForm.country ?? ''}
              onChange={(e) => setEditForm((f) => ({ ...f, country: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={savingEdit}>
              {savingEdit ? 'Salvando…' : 'Salvar dados'}
            </button>
          </div>
        </form>
      )}

      <div className="card flex flex-col gap-4">
        <h3 className="font-semibold">Minha avaliação</h3>

        <div>
          <span className="label">Estrelas</span>
          <StarRating
            value={review?.stars ?? null}
            size="md"
            onChange={(stars) => void saveReview({ tried: true, stars })}
          />
        </div>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            className="h-4 w-4 accent-monster-accent"
            checked={tried}
            onChange={(e) => void saveReview({ tried: e.target.checked })}
          />
          <span>Já experimentei</span>
        </label>

        <div>
          <label className="label" htmlFor="note">Nota pessoal</label>
          <textarea
            id="note"
            className="input min-h-24"
            placeholder="O que você achou?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            type="button"
            className="btn-primary mt-2"
            disabled={savingReview}
            onClick={() => void saveReview({ tried: true, note })}
          >
            {savingReview ? 'Salvando…' : 'Salvar nota'}
          </button>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    </section>
  )
}
