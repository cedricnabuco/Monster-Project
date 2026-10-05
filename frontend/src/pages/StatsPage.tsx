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
  exportJson,
  getBackupStatus,
  getByMonster,
  getCaffeine,
  getOverTime,
  getStatsSummary,
  getStreaks,
  runBackup,
} from '../api/client'
import { ErrorState, Loading } from '../components/StateViews'
import type {
  CaffeineByPeriod,
  ConsumptionByMonster,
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
  const [backupConfigured, setBackupConfigured] = useState(false)
  const [backingUp, setBackingUp] = useState(false)
  const [backupMsg, setBackupMsg] = useState<string | null>(null)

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
      } catch {
        setError('Não foi possível carregar as estatísticas.')
      } finally {
        setLoading(false)
      }
    }
    void load()
    // Descobre se o backup para o Drive está configurado no servidor.
    void getBackupStatus()
      .then((status) => setBackupConfigured(status.configured))
      .catch(() => setBackupConfigured(false))
  }, [])

  async function handleBackup() {
    setBackingUp(true)
    setBackupMsg(null)
    try {
      const result = await runBackup()
      setBackupMsg(`Backup enviado ao Drive: ${result.filename}`)
    } catch {
      setBackupMsg('Não foi possível fazer o backup agora.')
    } finally {
      setBackingUp(false)
    }
  }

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
    } catch {
      setError('Não foi possível exportar os dados.')
    } finally {
      setExporting(false)
    }
  }

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} />

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Estatísticas</h2>
        <div className="flex items-center gap-2">
          {backupConfigured && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => void handleBackup()}
              disabled={backingUp}
            >
              {backingUp ? 'Enviando…' : 'Fazer backup agora'}
            </button>
          )}
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void handleExport()}
            disabled={exporting}
          >
            {exporting ? 'Exportando…' : 'Exportar JSON'}
          </button>
        </div>
      </div>
      {backupMsg && (
        <p className="text-sm text-monster-muted" role="status">
          {backupMsg}
        </p>
      )}

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <SummaryCard label="Consumos" value={summary.total_consumptions} />
          <SummaryCard label="Provados" value={`${summary.total_tried}/${summary.total_monsters}`} />
          <SummaryCard label="Favorito" value={summary.favorite_monster_name ?? '—'} />
          <SummaryCard label="Cafeína total" value={`${summary.total_caffeine_mg} mg`} />
          <SummaryCard
            label="Média estrelas"
            value={summary.average_stars != null ? summary.average_stars.toFixed(1) : '—'}
          />
          <SummaryCard
            label="Streak atual / recorde"
            value={streaks ? `${streaks.current_streak} / ${streaks.best_streak}` : '—'}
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
        <h3 className="mb-3 font-semibold">Consumos por Monster</h3>
        {byMonster.length === 0 ? (
          <p className="text-sm text-monster-muted">Sem dados ainda.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byMonster}>
              <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
              <XAxis dataKey="monster_name" {...chartAxis} />
              <YAxis allowDecimals={false} {...chartAxis} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(57,255,20,0.08)' }} />
              <Bar dataKey="count" name="Consumos" fill={ACCENT} radius={[4, 4, 0, 0]} />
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
