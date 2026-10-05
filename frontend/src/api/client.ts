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

// Attaches a photo to an existing diary entry (multipart upload).
export async function uploadLogPhoto(
  logId: number,
  file: File,
): Promise<ConsumptionLog> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post<ConsumptionLog>(`/logs/${logId}/photo`, form, {
    // Let the browser set the multipart boundary; override the JSON default.
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

// Resolves a photo URL from the API. The backend returns absolute URLs when an
// object store (R2/B2) is configured, or a relative "/media/..." path in dev —
// in that case we prefix it with the API base URL so the <img> loads correctly.
export function resolvePhotoUrl(photoUrl: string): string {
  if (/^https?:\/\//i.test(photoUrl)) return photoUrl
  return `${API_BASE_URL.replace(/\/$/, '')}${photoUrl}`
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

// ── Backup (Google Drive) ───────────────────────────────────────────────────
export interface BackupStatus {
  configured: boolean
  interval_hours: number
}

export interface BackupResult {
  filename: string
  file_id: string
  uploaded_at: string
}

export async function getBackupStatus(): Promise<BackupStatus> {
  const { data } = await api.get<BackupStatus>('/backup/status')
  return data
}

export async function runBackup(): Promise<BackupResult> {
  const { data } = await api.post<BackupResult>('/backup/run')
  return data
}
