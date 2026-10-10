import { useEffect, useState } from 'react'
import { createMonster, deleteMonster, listMonsters } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import MonsterCard from '../components/MonsterCard'
import { EmptyState, ErrorState, InfoState, Loading } from '../components/StateViews'
import type { Monster, MonsterCreate } from '../types'

const EMPTY_FORM: MonsterCreate = {
  name: '',
  line: '',
  color: '#39FF14',
  flavor: '',
  caffeine_mg: 0,
  volume_ml: 473,
  calories: 0,
  sugar_g: 0,
  country: '',
  photo_url: '',
}

export default function CatalogPage() {
  const [monsters, setMonsters] = useState<Monster[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<MonsterCreate>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      setMonsters(await listMonsters())
    } catch (err) {
      console.error('Falha ao carregar o catálogo:', err)
      setError('Não foi possível carregar o catálogo. O backend está rodando?')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function update<K extends keyof MonsterCreate>(key: K, value: MonsterCreate[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setFormError(null)
    try {
      const payload: MonsterCreate = {
        ...form,
        photo_url: form.photo_url?.trim() ? form.photo_url.trim() : null,
      }
      const created = await createMonster(payload)
      setMonsters((prev) => [...prev, created])
      setForm(EMPTY_FORM)
      setShowForm(false)
    } catch (err) {
      console.error('Falha ao cadastrar Monster:', err)
      setFormError('Não foi possível cadastrar. Verifique os campos (nome único?).')
    } finally {
      setSubmitting(false)
    }
  }

  const deletingMonster =
    deletingId != null ? monsters.find((m) => m.id === deletingId) ?? null : null

  async function handleConfirmDelete() {
    if (deletingId == null) return
    const id = deletingId
    setDeletingId(null)
    setPendingId(id)
    setError(null)
    setSuccessMessage(null)
    try {
      await deleteMonster(id, { timeout: 10000 })
      setMonsters((prev) => prev.filter((m) => m.id !== id))
      setSuccessMessage('Monster apagado.')
    } catch (err) {
      console.error('Falha ao apagar o Monster:', err)
      setError('Não foi possível apagar o Monster. Tente novamente.')
    } finally {
      setPendingId(null)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Catálogo</h2>
        <button
          type="button"
          className="btn-primary"
          onClick={() => setShowForm((v) => !v)}
        >
          {showForm ? 'Fechar' : '+ Novo Monster'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">Nome</label>
              <input
                id="name"
                className="input"
                required
                value={form.name ?? ''}
                onChange={(e) => update('name', e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="line">Linha</label>
              <input
                id="line"
                className="input"
                value={form.line ?? ''}
                onChange={(e) => update('line', e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="flavor">Sabor</label>
              <input
                id="flavor"
                className="input"
                value={form.flavor ?? ''}
                onChange={(e) => update('flavor', e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="country">País</label>
              <input
                id="country"
                className="input"
                value={form.country ?? ''}
                onChange={(e) => update('country', e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="caffeine">Cafeína (mg)</label>
              <input
                id="caffeine"
                type="number"
                min={0}
                className="input"
                value={form.caffeine_mg ?? 0}
                onChange={(e) => update('caffeine_mg', Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="volume">Volume (mL)</label>
              <input
                id="volume"
                type="number"
                min={0}
                className="input"
                value={form.volume_ml ?? 0}
                onChange={(e) => update('volume_ml', Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="calories">Calorias</label>
              <input
                id="calories"
                type="number"
                min={0}
                className="input"
                value={form.calories ?? 0}
                onChange={(e) => update('calories', Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="sugar">Açúcar (g)</label>
              <input
                id="sugar"
                type="number"
                min={0}
                step="0.1"
                className="input"
                value={form.sugar_g ?? 0}
                onChange={(e) => update('sugar_g', Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="color">Cor</label>
              <input
                id="color"
                type="color"
                className="input h-10 p-1"
                value={form.color ?? '#39FF14'}
                onChange={(e) => update('color', e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="photo">Foto da lata (URL, opcional)</label>
              <input
                id="photo"
                className="input"
                placeholder="https://…"
                value={form.photo_url ?? ''}
                onChange={(e) => update('photo_url', e.target.value)}
              />
            </div>
          </div>

          {formError && <p className="text-sm text-red-400">{formError}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      )}

      {successMessage && <InfoState message={successMessage} />}

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : monsters.length === 0 ? (
        <EmptyState message="Nenhum Monster cadastrado ainda. Adicione o primeiro!" />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {monsters.map((m) => (
            <MonsterCard
              key={m.id}
              monster={m}
              onDelete={(mon) => {
                setSuccessMessage(null)
                setDeletingId(mon.id)
              }}
              deleting={pendingId === m.id}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deletingId !== null}
        title="Apagar Monster?"
        body={
          <>
            Apagar <strong>{deletingMonster?.name ?? 'este Monster'}</strong> também
            remove a sua avaliação e todos os registros de consumo. Esta ação não
            pode ser desfeita.
          </>
        }
        confirmLabel="Apagar"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingId(null)}
      />
    </section>
  )
}
