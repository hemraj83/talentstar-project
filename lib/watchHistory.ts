import path from "path"
import type { TalentCategory } from "@/lib/types"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { invalidateRecommendationCacheForUser } from "@/lib/recommendation"

/**
 * Watch history entry for behavior-driven recommendations.
 * Structured for future plug: Supabase, Redis, analytics.
 */
export type WatchHistoryEntry = {
  videoId: string
  category: TalentCategory
  watchTimeSeconds: number
  durationSeconds: number
  completed: boolean // true if >80% watched
  skipped: boolean // true if <5 seconds
  watchedAtISO: string
}

export type UserWatchHistory = {
  entries: WatchHistoryEntry[]
  /** Last N video categories for session pattern (rolling) */
  recentSessionCategories: TalentCategory[]
}

/** In-memory store (Map) - ready to swap for DB/Redis */
const userHistoryMap = new Map<string, UserWatchHistory>()

const HISTORY_JSON = path.join(process.cwd(), "data", "watch-history.json")
const MAX_ENTRIES_PER_USER = 500
const SESSION_CATEGORIES_SIZE = 3
const SKIP_THRESHOLD_SEC = 5
const COMPLETION_THRESHOLD = 0.8

function emptyHistory(): UserWatchHistory {
  return { entries: [], recentSessionCategories: [] }
}

function getOrCreate(userId: string): UserWatchHistory {
  let h = userHistoryMap.get(userId)
  if (!h) {
    h = emptyHistory()
    userHistoryMap.set(userId, h)
  }
  return h
}

/** Persist to JSON for durability (swap for DB later) */
async function persist(): Promise<void> {
  try {
    const obj: Record<string, UserWatchHistory> = {}
    userHistoryMap.forEach((v, k) => {
      obj[k] = v
    })
    await safeWrite(HISTORY_JSON, obj)
  } catch {
    // Ignore; in-memory still works
  }
}

/** Load from disk on startup */
async function loadFromDisk(): Promise<void> {
  try {
    const parsed = await safeRead<Record<string, UserWatchHistory>>(HISTORY_JSON, {})
    if (parsed && typeof parsed === "object") {
      Object.entries(parsed).forEach(([k, v]) => {
        if (v?.entries && Array.isArray(v.entries)) {
          userHistoryMap.set(k, {
            entries: v.entries.slice(-MAX_ENTRIES_PER_USER),
            recentSessionCategories: v.recentSessionCategories?.slice(-SESSION_CATEGORIES_SIZE) ?? [],
          })
        }
      })
    }
  } catch {
    // No file yet
  }
}

let loadPromise: Promise<void> | null = null
async function ensureLoaded(): Promise<void> {
  if (!loadPromise) loadPromise = loadFromDisk()
  await loadPromise
}

/**
 * Record a watch session.
 * Called when user leaves video page or video ends.
 */
export async function recordWatchSession(
  userId: string,
  videoId: string,
  category: TalentCategory,
  durationSeconds: number,
  watchTimeSeconds: number,
): Promise<void> {
  await ensureLoaded()

  const completed = durationSeconds > 0 && watchTimeSeconds >= durationSeconds * COMPLETION_THRESHOLD
  const skipped = watchTimeSeconds < SKIP_THRESHOLD_SEC

  const entry: WatchHistoryEntry = {
    videoId,
    category,
    watchTimeSeconds,
    durationSeconds,
    completed,
    skipped,
    watchedAtISO: new Date().toISOString(),
  }

  const h = getOrCreate(userId)
  h.entries.push(entry)
  if (h.entries.length > MAX_ENTRIES_PER_USER) {
    h.entries = h.entries.slice(-MAX_ENTRIES_PER_USER)
  }

  h.recentSessionCategories.push(category)
  if (h.recentSessionCategories.length > SESSION_CATEGORIES_SIZE) {
    h.recentSessionCategories = h.recentSessionCategories.slice(-SESSION_CATEGORIES_SIZE)
  }

  await persist()
  invalidateRecommendationCacheForUser(userId)
}

/** Get watch history for a user */
export async function getWatchHistory(userId: string): Promise<UserWatchHistory> {
  await ensureLoaded()
  const h = userHistoryMap.get(userId)
  if (!h) return emptyHistory()
  return JSON.parse(JSON.stringify(h)) as UserWatchHistory
}

/** Get retention score for a video from user history (-15 to +20) */
export function getRetentionScoreForVideo(
  history: UserWatchHistory,
  videoId: string,
  durationSeconds: number,
): number {
  const entry = history.entries.find((e) => e.videoId === videoId)
  if (!entry) return 0

  if (entry.completed) return 20
  if (entry.skipped) return -15
  if (durationSeconds <= 0) return 0
  return Math.min(20, (entry.watchTimeSeconds / durationSeconds) * 20)
}

/** Aggregate retention score for a category (avg of recent entries in that category) */
export function getCategoryRetentionFromHistory(
  history: UserWatchHistory,
  category: TalentCategory,
): number {
  const inCategory = history.entries.filter((e) => e.category === category)
  if (inCategory.length === 0) return 0

  let sum = 0
  for (const e of inCategory.slice(-20)) {
    if (e.completed) sum += 20
    else if (e.skipped) sum -= 15
    else if (e.durationSeconds > 0) sum += (e.watchTimeSeconds / e.durationSeconds) * 20
  }
  return sum / Math.min(20, inCategory.length)
}

/** Count skipped videos per category (for skip penalty: -20 weight if 3+ skips) */
export function getSkippedCountByCategory(history: UserWatchHistory): Record<TalentCategory, number> {
  const counts = {} as Record<TalentCategory, number>
  for (const e of history.entries) {
    if (e.skipped) {
      counts[e.category] = (counts[e.category] ?? 0) + 1
    }
  }
  return counts
}
