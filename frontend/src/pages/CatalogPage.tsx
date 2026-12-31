import { useEffect, useMemo, useState } from 'react'
import { listLogs, listMonsters } from '../api/client'
import CatalogControls from '../components/CatalogControls'
import CatalogFilterBar from '../components/CatalogFilterBar'
import MonsterCard from '../components/MonsterCard'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import { usePersistentState } from '../hooks/usePersistentState'
import type { ConsumptionLog, Monster } from '../types'
import {
  distinctLines,
  filterMonsters,
  type CatalogFilterCriteria,
} from '../utils/catalogFilter'
import {
  countLogsByMonster,
  groupByLine,
  sortMonsters,
  type CatalogSortKey,
} from '../utils/catalogSort'

export default function CatalogPage() {
  const [monsters, setMonsters] = useState<Monster[]>([])
  const [logs, setLogs] = useState<ConsumptionLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Estado de UI persistido em sessionStorage: sobrevive à remontagem da
  // página (Layout key={pathname}) ao voltar do detalhe de uma lata.
  const [criteria, setCriteria] = usePersistentState<CatalogFilterCriteria>(
    'catalog:criteria',
    { mode: 'national' },
  )
  const [sortKey, setSortKey] = usePersistentState<CatalogSortKey>(
    'catalog:sortKey',
    'stars',
  )
  const [grouped, setGrouped] = usePersistentState('catalog:grouped', false)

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
    // Logs alimentam "mais consumido"; falha não bloqueia o catálogo.
    try {
      setLogs(await listLogs())
    } catch (err) {
      console.error('Falha ao carregar os logs do catálogo:', err)
      setLogs([])
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const lines = useMemo(() => distinctLines(monsters), [monsters])
  const counts = useMemo(() => countLogsByMonster(logs), [logs])

  // Pipeline: filtra → ordena → (opcional) agrupa.
  const sorted = useMemo(() => {
    const filtered = filterMonsters(monsters, criteria)
    return sortMonsters(filtered, sortKey, counts)
  }, [monsters, criteria, sortKey, counts])

  const groups = useMemo(
    () => (grouped ? groupByLine(sorted) : null),
    [grouped, sorted],
  )

  const international = criteria.mode === 'international'

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Catálogo</h2>
        {!loading && !error && monsters.length > 0 && (
          <button
            type="button"
            className={
              international
                ? 'btn bg-monster-accent text-black'
                : 'btn border border-monster-border text-monster-text'
            }
            aria-pressed={international}
            onClick={() =>
              setCriteria((c) => ({
                ...c,
                mode: c.mode === 'international' ? 'national' : 'international',
              }))
            }
          >
            Modo internacional
          </button>
        )}
      </div>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : monsters.length === 0 ? (
        <EmptyState message="Nenhum Monster cadastrado ainda." />
      ) : (
        <>
          <CatalogFilterBar
            criteria={criteria}
            onChange={setCriteria}
            lines={lines}
          />
          <CatalogControls
            sortKey={sortKey}
            groupByLine={grouped}
            onChange={({ sortKey: nextSort, groupByLine: nextGroup }) => {
              setSortKey(nextSort)
              setGrouped(nextGroup)
            }}
          />

          {sorted.length === 0 ? (
            <EmptyState message="Nenhum Monster encontrado com esses filtros." />
          ) : groups ? (
            <div className="flex flex-col gap-5">
              {groups.map((group) => (
                <div key={group.line || '__no-line__'} className="flex flex-col gap-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-monster-muted">
                    {group.line || 'Sem linha'}
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    {group.monsters.map((m) => (
                      <MonsterCard key={m.id} monster={m} reveal from="/" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {sorted.map((m) => (
                <MonsterCard key={m.id} monster={m} reveal from="/" />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}
