// Mirrors the backend Pydantic v2 schemas (see backend/app/schemas.py).

export interface Review {
  id: number
  monster_id: number
  tried: boolean
  // Rating as whole stars: an integer 1–7 (or null when unrated).
  stars: number | null
  note: string | null
  updated_at: string
}

export interface Monster {
  id: number
  name: string
  line: string | null
  color: string | null
  flavor: string | null
  caffeine_mg: number | null
  volume_ml: number | null
  calories: number | null
  sugar_g: number | null
  country: string | null
  photo_url: string | null
  // Site-root-relative path to a curated per-can background image
  // (e.g. "/images/monsters/mango-loco/bg.jpg"), or null when none exists.
  background_image: string | null
  created_at: string
  // The list endpoint embeds the related review (1:1), may be null.
  review: Review | null
}

export interface MonsterCreate {
  name: string
  line?: string | null
  color?: string | null
  flavor?: string | null
  caffeine_mg?: number | null
  volume_ml?: number | null
  calories?: number | null
  sugar_g?: number | null
  country?: string | null
  photo_url?: string | null
  background_image?: string | null
}

export type MonsterUpdate = Partial<MonsterCreate>

export interface ReviewUpsert {
  tried: boolean
  // Rating as whole stars: an integer 1–7 (or null when unrated).
  stars?: number | null
  note?: string | null
}

export interface ConsumptionLog {
  id: number
  monster_id: number
  consumed_at: string
  situation: string | null
  // Override volume (mL) for this log; null falls back to the monster default.
  volume_ml: number | null
  // Optional per-log photo as a base64 data URL ("data:image/...;base64,...")
  // or null when none was attached.
  photo_data: string | null
  created_at: string
}

export interface ConsumptionLogCreate {
  monster_id: number
  situation?: string | null
  volume_ml?: number | null
  consumed_at?: string | null
  photo_data?: string | null
}

export interface ConsumptionLogUpdate {
  // monster_id/consumed_at are never nulled (backing NOT NULL columns); omit to
  // leave unchanged. `situation`, `volume_ml` and `photo_data` are nullable and
  // may be cleared (sent as null).
  monster_id?: number
  situation?: string | null
  volume_ml?: number | null
  consumed_at?: string
  photo_data?: string | null
}

// A consumption photo for the Stats gallery (GET /stats/photos). Mirrors the
// backend `GalleryPhotoOut`; `photo_data` is always present (non-null) here.
export interface GalleryPhoto {
  id: number
  consumed_at: string
  monster_name: string
  color: string | null
  situation: string | null
  photo_data: string
}

export interface StatsSummary {
  total_monsters: number
  total_tried: number
  total_consumptions: number
  total_caffeine_mg: number
  total_volume_ml: number
  average_stars: number | null
  favorite_monster_id: number | null
  favorite_monster_name: string | null
}

// Time window selector for the stats endpoints (Onda 4). Mirrors the backend
// `Period` enum.
export type StatPeriod = 'week' | 'month' | '90d' | '180d' | 'year' | 'all'

export interface ConsumptionByMonster {
  monster_id: number
  monster_name: string
  // Per-can hex color (#RRGGBB) or null — used to tint the bars per can.
  color: string | null
  count: number
}

export interface HeatmapCell {
  // ISO date (YYYY-MM-DD) of a local calendar day.
  day: string
  count: number
}

export interface MonsterRef {
  id: number
  name: string
  color: string | null
}

export interface FavoriteHighlight extends MonsterRef {
  count: number
}

export interface TopDayHighlight {
  day: string
  count: number
}

export interface PeriodHighlights {
  total_count: number
  favorite: FavoriteHighlight | null
  caffeine_mg: number
  top_day: TopDayHighlight | null
  rare: MonsterRef[]
  debut: MonsterRef[]
  international: MonsterRef[]
}

export interface ConsumptionByWeek {
  // ISO date (YYYY-MM-DD) of the Monday that starts the week.
  week_start_date: string
  count: number
}

export interface ConsumptionOverTimePoint {
  day: string
  count: number
}

export interface CaffeineByPeriod {
  day: string
  caffeine_mg: number
}

export interface StreakInfo {
  current_streak: number
  best_streak: number
}

export interface ExportBundle {
  exported_at: string
  monsters: Monster[]
  reviews: Review[]
  logs: ConsumptionLog[]
}

// ── Gamification (Onda 7) ────────────────────────────────────────────────────
export interface BadgeOut {
  id: string
  title: string
  description: string
  category: string
  current: number
  target: number
  unlocked: boolean
  // ISO datetime when the badge was unlocked, or null (null in Fase A).
  unlocked_at: string | null
}

export interface GamificationOut {
  badges: BadgeOut[]
}
