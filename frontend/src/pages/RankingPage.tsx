import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listLogs, listMonsters } from '../api/client'
import { useFlipReorder } from '../hooks/useFlipReorder'
import { usePersistentState } from '../hooks/usePersistentState'
import PodiumCard, { BRAND_ACCENT, ConsumptionBadge } from '../components/PodiumCard'
import StarRating from '../components/StarRating'
import { EmptyState, ErrorState, Loading } from '../components/StateViews'
import type { ConsumptionLog, Monster } from '../types'
import { filterMonsters } from '../utils/catalogFilter'
import { countLogsByMonster } from '../utils/catalogSort'
import { rankMonsters, type RankingCriterion } from '../utils/rankingSort'
import trofeuAzul from '../assets/nav-icons/trofeu-azul.png'

export default function RankingPage() {
  const [monsters, setMonsters] = useState<Monster[]>([])
  const [logs, setLogs] = useState<ConsumptionLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Critério de ordenação; default 'rating' preserva o comportamento histórico
  // do pódio (por estrelas). Alterna para 'consumption' pelo seletor no topo.
  // Persistido para sobreviver à remontagem ao voltar do detalhe.
  const [criterion, setCriterion] = usePersistentState<RankingCriterion>(
    'ranking:criterion',
    'rating',
  )
  // Modo nacional/internacional, espelhando o botão do catálogo. No modo
  // internacional o ranking trava em "Por nota"; o estado 'criterion' é
  // preservado para que a escolha do usuário volte ao alternar para nacional.
  const [mode, setMode] = usePersistentState<'national' | 'international'>(
    'ranking:mode',
    'national',
  )

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError(null)
      try {
        // Carrega catálogo + logs em paralelo (mesma fonte de verdade da
        // CatalogPage) para derivar os dois critérios no cliente.
        const [m, l] = await Promise.all([listMonsters(), listLogs()])
        setMonsters(m)
        setLogs(l)
      } catch (err) {
        console.error('Falha ao carregar o ranking:', err)
        setError('Não foi possível carregar o ranking.')
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const counts = useMemo(() => countLogsByMonster(logs), [logs])
  // No modo internacional o ranking trava em "Por nota"; o nacional usa o
  // critério escolhido pelo usuário.
  const effectiveCriterion: RankingCriterion =
    mode === 'international' ? 'rating' : criterion
  const international = mode === 'international'
  const ranked = useMemo(() => {
    // Filtra por país com a MESMA regra do catálogo (national = country ===
    // 'Brasil'; international = o resto, null conta como internacional).
    const filtrados = filterMonsters(monsters, { mode })
    return rankMonsters(filtrados, logs, effectiveCriterion)
  }, [monsters, logs, mode, effectiveCriterion])

  // No modo internacional nunca mostramos o selo de consumo.
  const byConsumption = effectiveCriterion === 'consumption'
  const podium = ranked.slice(0, 3)
  const rest = ranked.slice(3)

  // FLIP (item 2.3): quando o critério/modo muda e os itens trocam de posição,
  // eles deslizam para o novo lugar. Dois escopos independentes — o pódio (3
  // cards, ocupa a tela toda) e a lista abaixo —, cada um com suas keys na
  // ordem atual; cada elemento se registra via register(id).
  const podiumKeys = useMemo(() => podium.map((m) => String(m.id)), [podium])
  const registerPodiumFlip = useFlipReorder(podiumKeys)
  const restKeys = useMemo(() => rest.map((m) => String(m.id)), [rest])
  const registerFlip = useFlipReorder(restKeys)

  // Mensagem de vazio coerente com o modo/critério ativo.
  const emptyMessage = international
    ? 'Nenhum Monster internacional avaliado ainda.'
    : byConsumption
      ? 'Você ainda não registrou nenhum consumo.'
      : 'Você ainda não avaliou nenhum Monster.'

  return (
    <section className="flex flex-col gap-5">
      {!loading && !error && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Ranking</h2>
            <button
              type="button"
              className={
                international
                  ? 'btn gap-1.5 px-3 py-1.5 bg-monster-accent text-black'
                  : 'btn gap-1.5 px-3 py-1.5 border border-monster-border text-monster-text'
              }
              aria-pressed={international}
              onClick={() =>
                setMode((m) => (m === 'international' ? 'national' : 'international'))
              }
            >
              <img
                src={trofeuAzul}
                alt=""
                aria-hidden
                className="h-4 w-4 object-contain"
              />
              Internacional
            </button>
          </div>
          {!international && (
            <div className="flex gap-2" role="group" aria-label="Critério de ordenação">
              <button
                type="button"
                className={
                  !byConsumption
                    ? 'btn px-3 py-1.5 bg-monster-accent text-black'
                    : 'btn px-3 py-1.5 border border-monster-border text-monster-text'
                }
                aria-pressed={!byConsumption}
                onClick={() => setCriterion('rating')}
              >
                Nota
              </button>
              <button
                type="button"
                className={
                  byConsumption
                    ? 'btn px-3 py-1.5 bg-monster-accent text-black'
                    : 'btn px-3 py-1.5 border border-monster-border text-monster-text'
                }
                aria-pressed={byConsumption}
                onClick={() => setCriterion('consumption')}
              >
                Consumo
              </button>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : ranked.length === 0 ? (
        <EmptyState message={emptyMessage} />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {podium.map((m, index) => (
              // Wrapper com ref para o FLIP medir/animar a posição do card do
              // pódio quando a ordem muda.
              <div key={m.id} ref={registerPodiumFlip(String(m.id))}>
                <PodiumCard
                  monster={m}
                  rank={index + 1}
                  consumptionCount={byConsumption ? counts.get(m.id) ?? 0 : null}
                  from="/ranking"
                />
              </div>
            ))}
          </div>

          {rest.length > 0 && (
            <ol className="flex flex-col gap-2">
              {rest.map((m, index) => {
                // Same data-driven accent as the podium: the can's own hex
                // colour drives the name + stars, falling back to brand green
                // when the can has no curated colour.
                const hasColor = Boolean(m.color)
                const accent = m.color ?? BRAND_ACCENT
                return (
                  <li key={m.id} ref={registerFlip(String(m.id))}>
                    <Link
                      to={`/monsters/${m.id}`}
                      state={{ from: '/ranking' }}
                      className="card flex items-center gap-3 transition-colors hover:border-monster-accent hover:shadow-neon"
                    >
                      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-monster-border text-lg font-bold text-monster-accent">
                        {index + 4}
                      </span>
                      {m.photo_url ? (
                        <img
                          src={m.photo_url}
                          alt={m.name}
                          className="h-12 w-12 flex-none rounded-md bg-black/20 object-contain p-1"
                        />
                      ) : (
                        <span
                          className="h-12 w-12 flex-none rounded-md border border-monster-border"
                          style={{ backgroundColor: m.color || '#171717' }}
                          aria-hidden
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate font-semibold"
                          style={{ color: accent }}
                        >
                          {m.name}
                        </p>
                        <div className="flex items-center gap-2">
                          <StarRating
                            value={m.review?.stars ?? null}
                            size="sm"
                            fullStarClassName={hasColor ? 'star-glow-hex' : 'text-monster-accent star-glow'}
                            fullStarStyle={hasColor ? { color: accent } : undefined}
                          />
                          {byConsumption && (
                            <ConsumptionBadge count={counts.get(m.id) ?? 0} accent={accent} />
                          )}
                        </div>
                        {m.review?.note && (
                          <p className="mt-1 truncate text-xs text-monster-muted">
                            {m.review.note}
                          </p>
                        )}
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
