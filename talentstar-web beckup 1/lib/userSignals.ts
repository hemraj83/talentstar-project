import type { TalentCategory } from "@/lib/types"
import {
  getUserSignals as getDbUserSignals,
  saveUserSignals as saveDbUserSignals,
  type UserSignalsRecord,
} from "@/lib/db"

/**
 * Per-video user signals for FYP recommendation engine.
 * Structured for future plug: Supabase, Redis, analytics.
 */
export type VideoSignal = {
  videoId: string
  category: TalentCategory
  watchTimeSeconds: number
  durationSeconds: number
  completed: boolean // >=80% watched
  skipped: boolean // <3 seconds
  rewatchCount: number
  liked: boolean
  shared: boolean
  lastWatchedAtISO: string
}

export type UserSignalsData = UserSignalsRecord

const FYP_SKIP_THRESHOLD_SEC = 3
const FYP_HOOK_SKIP_SEC = 2
const FYP_HOOK_WATCHED_SEC = 3
const FYP_COMPLETION_THRESHOLD = 0.8
const SKIP_STREAK_THRESHOLD = 5
const WATCH_STREAK_THRESHOLD = 3
const RECENT_VIDEOS_SIZE = 5
const RECENT_SKIPS_SIZE = 10
const ACTIVE_HOURS_SIZE = 24

export function emptyUserSignals(): UserSignalsData {
  return {
    videos: {},
    recentVideoIds: [],
    recentSkips: [],
    skipStreak: 0,
    watchStreak: 0,
    topCategories: [],
    totalWatchSec: 0,
    shortWatchSec: 0,
    longWatchSec: 0,
    activeHours: [],
    notInterestedVideoIds: [],
    feedScrollSamples: [],
    updatedAtISO: new Date().toISOString(),
  }
}

async function getOrCreate(userId: string): Promise<UserSignalsData> {
  const s = await getDbUserSignals(userId)
  if (!s) return emptyUserSignals()
  if (s.skipStreak == null) s.skipStreak = 0
  if (s.watchStreak == null) s.watchStreak = 0
  if (!s.notInterestedVideoIds) s.notInterestedVideoIds = []
  if (!s.feedScrollSamples) s.feedScrollSamples = []
  return s
}

/**
 * Record watch session - updates signals after every watch.
 * Called from API when user leaves or video ends.
 */
export async function recordWatchSignal(
  userId: string,
  videoId: string,
  category: TalentCategory,
  durationSeconds: number,
  watchTimeSeconds: number,
): Promise<void> {
  const completed = durationSeconds > 0 && watchTimeSeconds >= durationSeconds * FYP_COMPLETION_THRESHOLD
  const skipped = watchTimeSeconds < FYP_SKIP_THRESHOLD_SEC

  const s = await getOrCreate(userId)
  const prev = s.videos[videoId]
  const rewatchCount = prev ? prev.rewatchCount + 1 : 0

  const hookWatched = watchTimeSeconds >= FYP_HOOK_WATCHED_SEC
  const hookSkipped = watchTimeSeconds < FYP_HOOK_SKIP_SEC

  s.videos[videoId] = {
    category,
    watchTimeSeconds: (prev?.watchTimeSeconds ?? 0) + watchTimeSeconds,
    durationSeconds: durationSeconds || (prev?.durationSeconds ?? 0),
    completed: completed || (prev?.completed ?? false),
    skipped,
    rewatchCount,
    liked: prev?.liked ?? false,
    shared: prev?.shared ?? false,
    lastWatchedAtISO: new Date().toISOString(),
  }

  s.recentVideoIds = [...s.recentVideoIds.filter((id) => id !== videoId), videoId].slice(-RECENT_VIDEOS_SIZE)

  if (skipped) {
    s.skipStreak += 1
    s.watchStreak = 0
    s.recentSkips.push({ videoId, category, atISO: new Date().toISOString() })
    s.recentSkips = s.recentSkips.slice(-RECENT_SKIPS_SIZE)
  } else {
    s.skipStreak = 0
    if (completed) s.watchStreak += 1
    else s.watchStreak = 0
  }

  s.totalWatchSec += watchTimeSeconds
  if (durationSeconds <= 60) s.shortWatchSec += watchTimeSeconds
  else s.longWatchSec += watchTimeSeconds

  const hour = new Date().getHours()
  if (!s.activeHours.includes(hour)) {
    s.activeHours = [...s.activeHours, hour].sort((a, b) => a - b).slice(-ACTIVE_HOURS_SIZE)
  }

  const catEntry = s.topCategories.find((c) => c.category === category)
  if (catEntry) catEntry.watchSec += watchTimeSeconds
  else s.topCategories.push({ category, watchSec: watchTimeSeconds })
  s.topCategories.sort((a, b) => b.watchSec - a.watchSec)
  s.topCategories = s.topCategories.slice(0, 10)

  s.updatedAtISO = new Date().toISOString()
  await saveDbUserSignals(userId, s)
  invalidateFYPCacheForUser(userId)
}

/** Record like - call when user likes a video */
export async function recordLikeSignal(userId: string, videoId: string, category: TalentCategory): Promise<void> {
  const s = await getOrCreate(userId)
  const prev = s.videos[videoId]
  s.videos[videoId] = {
    ...(prev ?? {
      category,
      watchTimeSeconds: 0,
      durationSeconds: 0,
      completed: false,
      skipped: false,
      rewatchCount: 0,
      liked: false,
      shared: false,
      lastWatchedAtISO: new Date().toISOString(),
    }),
    liked: true,
  }
  s.updatedAtISO = new Date().toISOString()
  await saveDbUserSignals(userId, s)
  invalidateFYPCacheForUser(userId)
}

/** Record share - call when user shares a video */
export async function recordShareSignal(userId: string, videoId: string, category: TalentCategory): Promise<void> {
  const s = await getOrCreate(userId)
  const prev = s.videos[videoId]
  s.videos[videoId] = {
    ...(prev ?? {
      category,
      watchTimeSeconds: 0,
      durationSeconds: 0,
      completed: false,
      skipped: false,
      rewatchCount: 0,
      liked: false,
      shared: false,
      lastWatchedAtISO: new Date().toISOString(),
    }),
    shared: true,
  }
  s.updatedAtISO = new Date().toISOString()
  await saveDbUserSignals(userId, s)
  invalidateFYPCacheForUser(userId)
}

/** Invalidate FYP cache so next request gets fresh ranking (real-time feedback) */
function invalidateFYPCacheForUser(userId: string): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { invalidatePersonalizedFeedCache } =
      require("@/lib/personalizedFeedCache") as typeof import("@/lib/personalizedFeedCache")
    invalidatePersonalizedFeedCache(userId)
  } catch {
    // Ignore
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { invalidateFYPCache } = require("@/lib/fypCache") as { invalidateFYPCache: (id: string) => void }
    invalidateFYPCache(userId)
  } catch {
    // Ignore
  }
}

/** Mark a video as not interested — excluded from personalized feed server-side. */
export async function recordNotInterestedSignal(userId: string, videoId: string): Promise<void> {
  const s = await getOrCreate(userId)
  const prev = s.notInterestedVideoIds ?? []
  if (!prev.includes(videoId)) {
    s.notInterestedVideoIds = [...prev, videoId].slice(-500)
  }
  s.updatedAtISO = new Date().toISOString()
  await saveDbUserSignals(userId, s)
  invalidateFYPCacheForUser(userId)
}

/** Sample feed scroll depth (0–1) for recommendation tuning. */
export async function recordFeedScrollBehavior(userId: string, scrollDepth: number): Promise<void> {
  const s = await getOrCreate(userId)
  const depth = Math.min(1, Math.max(0, scrollDepth))
  const samples = s.feedScrollSamples ?? []
  s.feedScrollSamples = [...samples, { depth, atISO: new Date().toISOString() }].slice(-100)
  s.updatedAtISO = new Date().toISOString()
  await saveDbUserSignals(userId, s)
}

/** Get user signals for FYP scoring */
export async function getUserSignals(userId: string): Promise<UserSignalsData> {
  const s = await getDbUserSignals(userId)
  if (!s) return emptyUserSignals()
  return JSON.parse(JSON.stringify(s)) as UserSignalsData
}

/** Compute signal score for a video (user's past interaction) */
export function getSignalScoreForVideo(signals: UserSignalsData, videoId: string, durationSeconds: number): number {
  const v = signals.videos[videoId]
  if (!v) return 0

  let score = 0
  if (v.completed) score += 30
  if (v.rewatchCount > 0) score += Math.min(25, v.rewatchCount * 25)
  if (v.liked) score += 20
  if (v.shared) score += 25
  if (durationSeconds > 0 && !v.skipped && !v.completed) {
    score += Math.min(15, (v.watchTimeSeconds / durationSeconds) * 15)
  }
  if (v.skipped) score -= 30

  return score
}

/** Skip streak 5+ → switch category completely */
export function shouldChangeCategory(signals: UserSignalsData): boolean {
  return (signals.skipStreak ?? 0) >= SKIP_STREAK_THRESHOLD
}

/** Watch streak 3+ → lock category for next 3 */
export function shouldLockCategory(signals: UserSignalsData): boolean {
  return (signals.watchStreak ?? 0) >= WATCH_STREAK_THRESHOLD
}

/** Get locked category when watch streak active */
export function getLockedCategory(signals: UserSignalsData): TalentCategory | null {
  if (!shouldLockCategory(signals)) return null
  const last = signals.recentVideoIds[signals.recentVideoIds.length - 1]
  return last ? (signals.videos[last]?.category ?? null) : null
}

/** Get categories to avoid (recent skips) */
export function getSkipCategories(signals: UserSignalsData): Set<TalentCategory> {
  const set = new Set<TalentCategory>()
  for (const s of signals.recentSkips.slice(-5)) {
    set.add(s.category)
  }
  return set
}

/** Hook score: watchTime > 3 sec → +10, skip < 2 sec → -20 */
export function getHookScoreForVideo(signals: UserSignalsData, videoId: string): number {
  const v = signals.videos[videoId]
  if (!v) return 0
  if (v.watchTimeSeconds >= FYP_HOOK_WATCHED_SEC) return 10
  if (v.skipped && v.watchTimeSeconds < FYP_HOOK_SKIP_SEC) return -20
  return 0
}
