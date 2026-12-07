import axios from 'axios'
import type { AxiosRequestConfig } from 'axios'
import type {
  CaffeineByPeriod,
  ConsumptionByMonster,
  ConsumptionByWeek,
  ConsumptionLog,
  ConsumptionLogCreate,
  ConsumptionLogUpdate,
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

// Backend is served under the "/api" prefix. In production (and under
// `vercel dev`) the frontend and backend share one domain, so the default
// base "/api" sends requests same-origin and the `/api/(.*)` rewrite forwards
// them to the backend service. For plain `vite dev` outside `vercel dev`, set
// VITE_API_URL to the local backend including the "/api" prefix
// (e.g. http://localhost:8000/api) — see frontend/.env.example.
export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL ?? '/api'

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

export async function deleteMonster(
  id: number,
  config?: AxiosRequestConfig,
): Promise<void> {
  // Forward `config` so the caller can set e.g. a request timeout.
  await api.delete(`/monsters/${id}`, config)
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

export async function updateLog(
  id: number,
  payload: ConsumptionLogUpdate,
): Promise<ConsumptionLog> {
  const { data } = await api.patch<ConsumptionLog>(`/logs/${id}`, payload)
  return data
}

export async function deleteLog(id: number): Promise<void> {
  await api.delete(`/logs/${id}`)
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

export async function getByWeek(): Promise<ConsumptionByWeek[]> {
  const { data } = await api.get<ConsumptionByWeek[]>('/stats/by-week')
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
