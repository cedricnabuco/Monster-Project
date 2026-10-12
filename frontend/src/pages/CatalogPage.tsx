import { useEffect, useState } from 'react'
import { listMonsters } from '../api/client'
import MonsterCard from '../components/MonsterCard'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import type { Monster } from '../types'

export default function CatalogPage() {
  const [monsters, setMonsters] = useState<Monster[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">Catálogo</h2>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : monsters.length === 0 ? (
        <EmptyState message="Nenhum Monster cadastrado ainda." />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {monsters.map((m) => (
            <MonsterCard key={m.id} monster={m} />
          ))}
        </div>
      )}
    </section>
  )
}
