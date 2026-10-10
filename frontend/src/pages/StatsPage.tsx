import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  exportCsv,
  exportJson,
  getByMonster,
  getByWeek,
  getCaffeine,
  getOverTime,
  getStatsSummary,
  getStreaks,
} from '../api/client'
import { ErrorState, Loading } from '../components/StateViews'
import type {
  CaffeineByPeriod,
  ConsumptionByMonster,
  ConsumptionByWeek,
  ConsumptionOverTimePoint,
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
const tooltipStyle = {
  backgroundColor: '#0e0e0e',
  border: `1px solid ${GRID}`,
  borderRadius: 8,
  color: '#e8e8e8',
}

export default function StatsPage() {
  const [summary, setSummary] = useState<StatsSummary | null>(null)
  const [byMonster, setByMonster] = useState<ConsumptionByMonster[]>([])
  const [overTime, setOverTime] = useState<ConsumptionOverTimePoint[]>([])
  const [caffeine, setCaffeine] = useState<CaffeineByPeriod[]>([])
  const [streaks, setStreaks] = useState<StreakInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportingCsv, setExportingCsv] = useState(false)
  const [weekly, setWeekly] = useState<ConsumptionByWeek[]>([])
  const [weeklyLoading, setWeeklyLoading] = useState(true)
  const [weeklyError, setWeeklyError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const [s, bm, ot, caf, st] = await Promise.all([
          getStatsSummary(),
          getByMonster(),
          getOverTime(),
          getCaffeine(),
          getStreaks(),
        ])
        setSummary(s)
        setByMonster(bm)
        setOverTime(ot)
        setCaffeine(caf)
        setStreaks(st)
      } catch (err) {
        console.error('Falha ao carregar estatísticas:', err)
        setError('Não foi possível carregar as estatísticas.')
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  useEffect(() => {
    async function loadWeekly() {
      try {
        setWeekly(await getByWeek())
      } catch (err) {
        console.error('Falha ao carregar o consumo semanal:', err)
        setWeeklyError('Não foi possível carregar o consumo semanal.')
      } finally {
        setWeeklyLoading(false)
      }
    }
    void loadWeekly()
  }, [])

  async function handleExport() {
    setExporting(true)
    try {
      const bundle = await exportJson()
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `monster-export-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Falha ao exportar JSON:', err)
      setError('Não foi possível exportar os dados.')
    } finally {
      setExporting(false)
    }
  }

  async function handleExportCsv() {
    setExportingCsv(true)
    try {
      const csv = await exportCsv()
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `monster-export-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Falha ao exportar CSV:', err)
      setError('Não foi possível exportar os dados.')
    } finally {
      setExportingCsv(false)
    }
  }

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} />

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Estatísticas</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void handleExport()}
            disabled={exporting}
          >
            {exporting ? 'Exportando…' : 'Exportar JSON'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void handleExportCsv()}
            disabled={exportingCsv}
          >
            {exportingCsv ? 'Exportando…' : 'Exportar CSV'}
          </button>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <SummaryCard label="Consumos" value={summary.total_consumptions} />
          <SummaryCard label="Provados" value={`${summary.total_tried}/${summary.total_monsters}`} />
          <SummaryCard label="Favorito" value={summary.favorite_monster_name ?? '—'} />
          <SummaryCard label="Cafeína total" value={`${summary.total_caffeine_mg} mg`} />
          <SummaryCard label="Volume total" value={`${summary.total_volume_ml} mL`} />
          <SummaryCard
            label="Média estrelas"
            value={summary.average_stars != null ? summary.average_stars.toFixed(1) : '—'}
          />
          <SummaryCard
            label="Recorde de streak"
            value={streaks ? streaks.best_streak : '—'}
          />
        </div>
      )}

      <div className="card">
        <h3 className="mb-3 font-semibold">Consumos ao longo do tempo</h3>
        {overTime.length === 0 ? (
          <p className="text-sm text-monster-muted">Sem dados ainda.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={overTime}>
              <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
              <XAxis dataKey="day" {...chartAxis} />
              <YAxis allowDecimals={false} {...chartAxis} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="count"
                name="Consumos"
                stroke={ACCENT}
                strokeWidth={2}
                dot={{ r: 3, fill: ACCENT }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <h3 className="mb-3 font-semibold">Consumos por semana</h3>
        {weeklyLoading ? (
          <Loading />
        ) : weeklyError ? (
          <p className="text-sm text-red-400">{weeklyError}</p>
        ) : weekly.length === 0 ? (
          <p className="text-sm text-monster-muted">Sem dados ainda.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={weekly}>
              <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
              <XAxis
                dataKey="week_start_date"
                // Parse as local midnight (no 'Z') so the dd/MM label matches the
                // ISO week-start date the backend sent, free of UTC shifting.
                tickFormatter={(value: string) => {
                  const d = new Date(value + 'T00:00:00')
                  const dd = String(d.getDate()).padStart(2, '0')
                  const mm = String(d.getMonth() + 1).padStart(2, '0')
                  return `${dd}/${mm}`
                }}
                {...chartAxis}
              />
              <YAxis allowDecimals={false} {...chartAxis} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(57,255,20,0.08)' }} />
              <Bar dataKey="count" name="Consumos" fill={ACCENT} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <h3 className="mb-3 font-semibold">Consumos por Monster</h3>
        {byMonster.length === 0 ? (
          <p className="text-sm text-monster-muted">Sem dados ainda.</p>
        ) : (
          <ResponsiveContainer
            width="100%"
            height={Math.max(220, byMonster.length * 34)}
          >
            <BarChart
              data={byMonster}
              layout="vertical"
              margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
            >
              <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} {...chartAxis} />
              <YAxis
                type="category"
                dataKey="monster_name"
                width={120}
                interval={0}
                {...chartAxis}
              />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(57,255,20,0.08)' }} />
              <Bar dataKey="count" name="Consumos" fill={ACCENT} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <h3 className="mb-3 font-semibold">Cafeína por período</h3>
        {caffeine.length === 0 ? (
          <p className="text-sm text-monster-muted">Sem dados ainda.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={caffeine}>
              <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
              <XAxis dataKey="day" {...chartAxis} />
              <YAxis {...chartAxis} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(57,255,20,0.08)' }} />
              <Bar dataKey="caffeine_mg" name="Cafeína (mg)" fill={ACCENT} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  )
}
