import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts'
import {
  getByMonster,
  getCaffeine,
  getGamification,
  getHeatmap,
  getHighlights,
  getOverTime,
  getStatsSummary,
  getStreaks,
} from '../api/client'
import ChartReveal from '../components/ChartReveal'
import { boostProgress } from '../utils/scrollReveal'
import GamificationCard from '../components/GamificationCard'
import HeatmapGrid from '../components/HeatmapGrid'
import HighlightsCard from '../components/HighlightsCard'
import { useLock } from '../components/LockContext'
import PeriodSelector from '../components/PeriodSelector'
import PhotoGallery from '../components/PhotoGallery'
import RevealOnScroll from '../components/RevealOnScroll'
import { ErrorState, Loading } from '../components/StateViews'
import type {
  BadgeOut,
  CaffeineByPeriod,
  ConsumptionByMonster,
  ConsumptionOverTimePoint,
  HeatmapCell,
  PeriodHighlights,
  StatPeriod,
  StatsSummary,
  StreakInfo,
} from '../types'

const ACCENT = '#39FF14'
const GRID = '#262626'

interface SummaryCardProps {
  label: string
  value: string | number
}

function SummaryCard({ label, value }: SummaryCardProps) {
  return (
    <div className="card text-center">
      <p className="text-xs uppercase tracking-wide text-monster-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold text-monster-accent">{value}</p>
    </div>
  )
}

const chartAxis = { stroke: '#8a8a8a', fontSize: 11 }

// The bucket a period aggregates its time series into (mirrors the backend).
function bucketFor(period: StatPeriod): 'day' | 'week' | 'month' {
  if (period === 'week' || period === 'month') return 'day'
  if (period === '90d' || period === '180d') return 'week'
  return 'month'
}

// Format a bucket's ISO day key according to the active bucket: day/week as
// dd/MM (week = its Monday), month as MM/AAAA. Parsed at local midnight so the
// label matches the local day the backend sent (no UTC shift).
function formatBucketTick(iso: string, bucket: 'day' | 'week' | 'month'): string {
  const d = new Date(iso + 'T00:00:00')
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  if (bucket === 'month') return `${mm}/${d.getFullYear()}`
  return `${dd}/${mm}`
}

export default function StatsPage() {
  const lockApp = useLock()
  const [period, setPeriod] = useState<StatPeriod>('90d')

  const [summary, setSummary] = useState<StatsSummary | null>(null)
  const [byMonster, setByMonster] = useState<ConsumptionByMonster[]>([])
  const [overTime, setOverTime] = useState<ConsumptionOverTimePoint[]>([])
  const [caffeine, setCaffeine] = useState<CaffeineByPeriod[]>([])
  const [highlights, setHighlights] = useState<PeriodHighlights | null>(null)
  const [heatmap, setHeatmap] = useState<HeatmapCell[]>([])
  // "Provados" and "Recorde de streak" are global by nature — fetched once.
  const [streaks, setStreaks] = useState<StreakInfo | null>(null)
  // Gamification badges são globais (não reagem ao período) — fetch único.
  const [badges, setBadges] = useState<BadgeOut[] | null>(null)
  const [badgesError, setBadgesError] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Controla a abertura do modal da galeria de fotos de consumo.
  const [galleryOpen, setGalleryOpen] = useState(false)

  // Period-driven data: refetch whenever the selected period changes.
  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [s, bm, ot, caf, hl, hm] = await Promise.all([
          getStatsSummary(period),
          getByMonster(period),
          getOverTime(period),
          getCaffeine(period),
          getHighlights(period),
          getHeatmap(period),
        ])
        if (cancelled) return
        setSummary(s)
        setByMonster(bm)
        setOverTime(ot)
        setCaffeine(caf)
        setHighlights(hl)
        setHeatmap(hm)
      } catch (err) {
        if (cancelled) return
        console.error('Falha ao carregar estatísticas:', err)
        setError('Não foi possível carregar as estatísticas.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [period])

  // Global stats (streak record) — load once, independent of the period.
  useEffect(() => {
    async function loadGlobal() {
      try {
        setStreaks(await getStreaks())
      } catch (err) {
        console.error('Falha ao carregar o recorde de streak:', err)
      }
    }
    void loadGlobal()
  }, [])

  // Gamificação — carrega uma vez, independente do período (espelha streaks).
  useEffect(() => {
    async function loadGamification() {
      try {
        setBadgesError(null)
        const data = await getGamification()
        setBadges(data.badges)
      } catch (err) {
        console.error('Falha ao carregar metas e conquistas:', err)
        setBadgesError('Não foi possível carregar as metas e conquistas.')
      }
    }
    void loadGamification()
  }, [])

  const bucket = bucketFor(period)

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Estatísticas</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setGalleryOpen(true)}
          >
            Galeria de fotos
          </button>
          <PeriodSelector value={period} onChange={setPeriod} disabled={loading} />
        </div>
      </div>

      <PhotoGallery open={galleryOpen} onClose={() => setGalleryOpen(false)} />

      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <Loading />
      ) : (
        <>
          {summary && (
            <RevealOnScroll className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <SummaryCard label="Consumos" value={summary.total_consumptions} />
              <SummaryCard
                label="Provados"
                value={`${summary.total_tried}/${summary.total_monsters}`}
              />
              <SummaryCard label="Favorito" value={summary.favorite_monster_name ?? '—'} />
              <SummaryCard label="Cafeína total" value={`${summary.total_caffeine_mg} mg`} />
              <SummaryCard label="Volume total" value={`${summary.total_volume_ml} mL`} />
              <SummaryCard
                label="Recorde de streak"
                value={streaks ? streaks.best_streak : '—'}
              />
            </RevealOnScroll>
          )}

          {highlights && (
            <RevealOnScroll>
              <HighlightsCard highlights={highlights} />
            </RevealOnScroll>
          )}

          {/* Barras AMARRADAS AO SCROLL (igual às conquistas): escalamos os
              VALORES dos dados pelo progresso (0→1) e desligamos a animação
              nativa do Recharts. As barras crescem conforme você rola até o
              gráfico e revertem ao voltar. boostProgress faz completarem um
              pouco antes do meio da tela, ficando prontas por mais tempo. */}
          <div className="card">
            <h3 className="mb-3 font-semibold">Consumos ao longo do tempo</h3>
            {overTime.length === 0 ? (
              <p className="text-sm text-monster-muted">Sem dados ainda.</p>
            ) : (
              <ChartReveal>
                {(progress) => {
                  const p = boostProgress(progress)
                  const data = overTime.map((d) => ({ ...d, count: d.count * p }))
                  // Eixo fixo no máximo REAL para o escala não "respirar"
                  // enquanto as barras crescem; só as barras animam.
                  const maxCount = Math.max(1, ...overTime.map((d) => d.count))
                  return (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={data}>
                        <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
                        <XAxis
                          dataKey="day"
                          tickFormatter={(value: string) => formatBucketTick(value, bucket)}
                          {...chartAxis}
                        />
                        <YAxis allowDecimals={false} domain={[0, maxCount]} {...chartAxis} />
                        {/* Sem Tooltip: as barras são puramente visuais, não
                            reagem a clique/toque (no mobile o toque abria a
                            caixinha + destaque e ficava "preso"). */}
                        <Bar
                          dataKey="count"
                          name="Consumos"
                          fill={ACCENT}
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )
                }}
              </ChartReveal>
            )}
          </div>

          <div className="card">
            <h3 className="mb-3 font-semibold">Consumos por Monster</h3>
            {byMonster.length === 0 ? (
              <p className="text-sm text-monster-muted">Sem dados ainda.</p>
            ) : (
              <ChartReveal>
                {(progress) => {
                  const p = boostProgress(progress)
                  const data = byMonster.map((d) => ({ ...d, count: d.count * p }))
                  // Eixo de valor fixo no máximo REAL para a escala não
                  // "respirar"; só as barras crescem com o scroll.
                  const maxCount = Math.max(1, ...byMonster.map((d) => d.count))
                  return (
                    <ResponsiveContainer
                      width="100%"
                      height={Math.max(220, byMonster.length * 34)}
                    >
                      <BarChart
                        data={data}
                        layout="vertical"
                        margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
                      >
                        <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
                        <XAxis type="number" allowDecimals={false} domain={[0, maxCount]} {...chartAxis} />
                        <YAxis
                          type="category"
                          dataKey="monster_name"
                          width={120}
                          interval={0}
                          {...chartAxis}
                        />
                        {/* Sem Tooltip: barras puramente visuais (ver acima). */}
                        <Bar
                          dataKey="count"
                          name="Consumos"
                          radius={[0, 4, 4, 0]}
                          isAnimationActive={false}
                        >
                          {data.map((row) => (
                            <Cell key={row.monster_id} fill={row.color ?? ACCENT} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )
                }}
              </ChartReveal>
            )}
          </div>

          <RevealOnScroll className="card">
            <h3 className="mb-3 font-semibold">Cafeína por período</h3>
            {caffeine.length === 0 ? (
              <p className="text-sm text-monster-muted">Sem dados ainda.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={caffeine}>
                  <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="day"
                    tickFormatter={(value: string) => formatBucketTick(value, bucket)}
                    {...chartAxis}
                  />
                  <YAxis {...chartAxis} />
                  {/* Sem Tooltip: barras puramente visuais (ver acima). */}
                  <Bar
                    dataKey="caffeine_mg"
                    name="Cafeína (mg)"
                    fill={ACCENT}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </RevealOnScroll>

          <div className="card">
            <h3 className="mb-3 font-semibold">Mapa de calor de consumo</h3>
            {heatmap.length === 0 ? (
              <p className="text-sm text-monster-muted">Sem dados ainda.</p>
            ) : (
              <HeatmapGrid cells={heatmap} period={period} />
            )}
          </div>

          {badgesError ? (
            <ErrorState message={badgesError} />
          ) : badges === null ? (
            <Loading message="Carregando metas e conquistas…" />
          ) : (
            <GamificationCard badges={badges} />
          )}
        </>
      )}

      {/* Rodapé: botão discreto para re-bloquear o app (limpa o "lembrar por
          30 dias" e volta à tela de senha). Ver utils/authGate + App. */}
      <div className="mt-2 flex justify-center">
        <button type="button" className="btn-ghost" onClick={lockApp}>
          Sair
        </button>
      </div>
    </section>
  )
}
