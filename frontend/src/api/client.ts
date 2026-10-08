import axios from 'axios'
import type {
  CaffeineByPeriod,
  ConsumptionByMonster,
  ConsumptionLog,
  ConsumptionLogCreate,
  ConsumptionOverTimePoint,
  ExportBundle,
  Monster,
  MonsterCreate,
  MonsterUpdate,
  Review,
  ReviewUpsert,
  StatsSummary,
  StreakInfo,
} from '../types'

// Backend uses a ROOT prefix (no "/api") — each router owns its path.
// See FEAT-001 findings.
export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// ── Monsters ────────────────────────────────────────────────────────────────
export async function listMonsters(): Promise<Monster[]> {
  const { data } = await api.get<Monster[]>('/monsters')
  return data
}

export async function createMonster(payload: MonsterCreate): Promise<Monster> {
  const { data } = await api.post<Monster>('/monsters', payload)
  return data
}

export async function getMonster(id: number): Promise<Monster> {
  const { data } = await api.get<Monster>(`/monsters/${id}`)
  return data
}

export async function updateMonster(
  id: number,
  payload: MonsterUpdate,
): Promise<Monster> {
  const { data } = await api.patch<Monster>(`/monsters/${id}`, payload)
  return data
}

// Ranking: tried monsters, stars desc (unrated last).
export async function getRanking(): Promise<Monster[]> {
  const { data } = await api.get<Monster[]>('/monsters/ranking')
  return data
}

// ── Reviews ───────────────────────────────────────────────────────────────
export async function getReview(monsterId: number): Promise<Review> {
  const { data } = await api.get<Review>(`/monsters/${monsterId}/review`)
  return data
}

export async function upsertReview(
  monsterId: number,
  payload: ReviewUpsert,
): Promise<Review> {
  const { data } = await api.put<Review>(
    `/monsters/${monsterId}/review`,
    payload,
  )
  return data
}

// ── Consumption logs (diary) ────────────────────────────────────────────────
export async function listLogs(day?: string): Promise<ConsumptionLog[]> {
  const { data } = await api.get<ConsumptionLog[]>('/logs', {
    params: day ? { day } : undefined,
  })
  return data
}

export async function createLog(
  payload: ConsumptionLogCreate,
): Promise<ConsumptionLog> {
  const { data } = await api.post<ConsumptionLog>('/logs', payload)
  return data
}

// ── Stats ───────────────────────────────────────────────────────────────────
export async function getStatsSummary(): Promise<StatsSummary> {
  const { data } = await api.get<StatsSummary>('/stats/summary')
  return data
}

export async function getByMonster(): Promise<ConsumptionByMonster[]> {
  const { data } = await api.get<ConsumptionByMonster[]>('/stats/by-monster')
  return data
}

export async function getOverTime(): Promise<ConsumptionOverTimePoint[]> {
  const { data } = await api.get<ConsumptionOverTimePoint[]>('/stats/over-time')
  return data
}

export async function getCaffeine(): Promise<CaffeineByPeriod[]> {
  const { data } = await api.get<CaffeineByPeriod[]>('/stats/caffeine')
  return data
}

export async function getStreaks(): Promise<StreakInfo> {
  const { data } = await api.get<StreakInfo>('/stats/streaks')
  return data
}

// ── Export ────────────────────────────────────────────────────────────────
export async function exportJson(): Promise<ExportBundle> {
  const { data } = await api.get<ExportBundle>('/export/json')
  return data
}

export async function exportCsv(): Promise<string> {
  // responseType 'text' keeps the CSV as a plain string (not parsed as JSON).
  const { data } = await api.get<string>('/export/csv', { responseType: 'text' })
  return data
}
