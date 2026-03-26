import type { Creator, TalentCategory, TalentVideo } from "@/lib/types"
import { creators } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getUserTaste } from "@/lib/userTasteStore"
import {
  getWatchHistory,
  getCategoryRetentionFromHistory,
  getSkippedCountByCategory,
  type UserWatchHistory,
} from "@/lib/watchHistory"
import { buildTrendingOrder, trendingScore } from "@/lib/feedTrending"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { aiViralMultiplier, viralAdjustedScore } from "@/lib/aiViralEngine"
import { invalidatePersonalizedFeedCache } from "@/lib/personalizedFeedCache"

/** Related categories for scoring (thematically similar, bidirectional) */
const RELATED_CATEGORIES: Record<TalentCategory, TalentCategory[]> = {
  singing: ["voice"],
  dance: ["gymnastics", "yoga"],
  acting: ["comedy", "voice"],
  comedy: ["acting"],
  magic: ["unique"],
  gymnastics: ["dance", "yoga"],
  yoga: ["gymnastics", "dance"],
  voice: ["singing", "acting"],
  math: ["unique", "magic"],
  unique: ["magic", "math"],
  inspiring: ["singing", "dance", "acting", "unique", "limitless"],
  limitless: ["inspiring", "unique", "singing", "dance"],
}

const CACHE_TTL_MS = 30_000
const SHORT_VIDEO_THRESHOLD_SEC = 60
const SKIP_PENALTY_THRESHOLD = 3
const SKIP_PENALTY_WEIGHT = -20
const SESSION_BOOST = 15
const TRENDING_BOOST = 10
const EXPLOITATION_RATIO = 0.7

function isRelatedCategory(a: TalentCategory, b: TalentCategory): boolean {
  return RELATED_CATEGORIES[a]?.includes(b) ?? false
}

type CacheEntry = { expiresAt: number; videos: TalentVideo[] }
const cache = new Map<string, CacheEntry>()

/** Invalidate recommendation cache for a user */
export function invalidateRecommendationCacheForUser(userId: string): void {
  const toDelete: string[] = []
  for (const key of cache.keys()) {
    if (key.endsWith(`|${userId}`)) toDelete.push(key)
  }
  for (const k of toDelete) cache.delete(k)
  invalidatePersonalizedFeedCache(userId)
}

/** Invalidate entire recommendation cache */
export function invalidateAllRecommendationCache(): void {
  cache.clear()
}

/** Interest profile built from watch history */
export type UserInterestProfile = {
  preferredCategories: TalentCategory[]
  avgWatchTimeSeconds: number
  prefersShorts: boolean | null
}

/** Build user interest profile from watch history + taste */
function buildInterestProfile(
  history: UserWatchHistory,
  allVideos: TalentVideo[],
): UserInterestProfile {
  const videoMap = new Map(allVideos.map((v) => [v.id, v]))
  const categoryWatchSec: Record<string, number> = {}
  let shortSec = 0
  let longSec = 0

  for (const e of history.entries) {
    categoryWatchSec[e.category] = (categoryWatchSec[e.category] ?? 0) + e.watchTimeSeconds
    const vid = videoMap.get(e.videoId)
    if (vid) {
      if (vid.durationSeconds <= SHORT_VIDEO_THRESHOLD_SEC) shortSec += e.watchTimeSeconds
      else longSec += e.watchTimeSeconds
    }
  }

  const sorted = Object.entries(categoryWatchSec)
    .filter(([, sec]) => sec > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  const preferredCategories = sorted.map(([c]) => c as TalentCategory)
  const avgWatchTimeSeconds =
    history.entries.length > 0
      ? history.entries.reduce((s, e) => s + e.watchTimeSeconds, 0) / history.entries.length
      : 0

  const prefersShorts =
    shortSec + longSec >= 60 ? shortSec >= longSec : null

  return {
    preferredCategories,
    avgWatchTimeSeconds,
    prefersShorts,
  }
}

/** Unified dataset: seed videos + uploaded videos with live engagement */
export async function getAllVideos(): Promise<TalentVideo[]> {
  const uploads = await getUploads()
  const fromUploads = uploads.map(uploadedToTalentVideo)
  const { videos } = await import("@/data/videos")
  const merged = [...fromUploads, ...videos]
  return applyEngagementToVideos(merged)
}

/** Category match score with dynamic weight (skip penalty) */
function categoryMatchScore(
  current: TalentCategory,
  candidate: TalentCategory,
  _profile: UserInterestProfile | null,
  skippedByCat: Record<TalentCategory, number>,
): number {
  let base = 40
  if (current !== candidate) {
    base = isRelatedCategory(current, candidate) ? 20 : 5
  }

  const skips = skippedByCat[candidate] ?? 0
  const dynamicPenalty = skips >= SKIP_PENALTY_THRESHOLD ? SKIP_PENALTY_WEIGHT : 0
  return Math.max(0, base + dynamicPenalty)
}

/** Engagement score: (views*0.4 + likes*0.3 + shares*0.3) normalized 0–1 */
function engagementScore(
  v: TalentVideo,
  maxVals: { views: number; likes: number; shares: number },
): number {
  const raw =
    (v.stats.views || 0) * 0.4 +
    (v.stats.likes || 0) * 0.3 +
    (v.stats.shares || 0) * 0.3
  const max = maxVals.views * 0.4 + maxVals.likes * 0.3 + maxVals.shares * 0.3
  if (max <= 0) return 0.5
  return Math.min(1, Math.max(0, raw / max))
}

/** Recency score: 24h=10, 3d=7, 7d=4, older=1 */
function recencyScore(createdAtISO: string): number {
  const t = Date.parse(createdAtISO)
  if (!Number.isFinite(t)) return 1
  const ageHours = (Date.now() - t) / (1000 * 60 * 60)
  if (ageHours <= 24) return 10
  if (ageHours <= 72) return 7
  if (ageHours <= 168) return 4
  return 1
}

/** Retention score: category-level (user completes/skips this category) */
function retentionScore(history: UserWatchHistory, category: TalentCategory): number {
  const raw = getCategoryRetentionFromHistory(history, category)
  return Math.max(-15, Math.min(20, raw))
}

/** Session boost: +15 if candidate category matches recent session pattern */
function sessionBoost(
  history: UserWatchHistory,
  candidateCategory: TalentCategory,
): number {
  if (history.recentSessionCategories.length === 0) return 0
  const recent = history.recentSessionCategories
  const matches = recent.some(
    (c) => c === candidateCategory || isRelatedCategory(c, candidateCategory),
  )
  return matches ? SESSION_BOOST : 0
}

/** Trending boost: +10 if video is trending (high views growth / engagement) */
function trendingBoost(
  v: TalentVideo,
  all: TalentVideo[],
  creatorById?: Map<string, Creator>,
  trustMap?: Map<string, number>,
): number {
  const mult = (id: string) => trustMap?.get(id) ?? 1
  const scores = all.map((x) =>
    viralAdjustedScore(
      trendingScore(x, creatorById?.get(x.creatorId)),
      x,
      mult(x.creatorId),
    ),
  )
  const maxScore = Math.max(1, ...scores)
  const vScore = viralAdjustedScore(
    trendingScore(v, creatorById?.get(v.creatorId)),
    v,
    mult(v.creatorId),
  )
  return vScore >= maxScore * 0.6 ? TRENDING_BOOST : 0
}

/** Dynamic shorts/long weight from profile */
function durationWeight(
  candidate: TalentVideo,
  profile: UserInterestProfile | null,
): number {
  if (!profile?.prefersShorts) return 0
  const isShort = candidate.durationSeconds <= SHORT_VIDEO_THRESHOLD_SEC
  if (profile.prefersShorts && isShort) return 15
  if (!profile.prefersShorts && !isShort) return 15
  return -10
}

/**
 * Get top 10 "Up Next" recommendations with behavior-driven intelligence.
 */
export async function getUpNextRecommendations(
  currentVideoId: string,
  currentVideo: TalentVideo,
  userId?: string | null,
): Promise<TalentVideo[]> {
  const cacheKey = `${currentVideoId}|${userId ?? "anon"}`
  const cached = cache.get(cacheKey)
  if (cached && Date.now() < cached.expiresAt) return cached.videos

  const all = await getAllVideos()
  const creatorMap = creatorMapFromList(await enrichCreatorsWithSettings(creators))
  const trustMap = await getTrustMultiplierMapForVideos(all)
  const taste = userId ? await getUserTaste(userId) : null
  const history = userId ? await getWatchHistory(userId) : { entries: [], recentSessionCategories: [] }
  const watchedIds = taste ? new Set(Object.keys(taste.watchByVideo)) : new Set<string>()

  const candidates = all.filter(
    (v) => v.id !== currentVideoId && !watchedIds.has(v.id),
  )

  if (candidates.length === 0) {
    const fallback = all.filter((v) => v.id !== currentVideoId).slice(0, 10)
    const result = buildTrendingOrder(fallback, creatorMap, trustMap).slice(0, 10)
    cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, videos: result })
    return result
  }

  const hasUserData = history.entries.length > 0
  const profile = hasUserData ? buildInterestProfile(history, all) : null
  const skippedByCat = getSkippedCountByCategory(history)

  const maxViews = Math.max(1, ...candidates.map((v) => v.stats.views))
  const maxLikes = Math.max(1, ...candidates.map((v) => v.stats.likes))
  const maxShares = Math.max(1, ...candidates.map((v) => v.stats.shares))
  const maxVals = { views: maxViews, likes: maxLikes, shares: maxShares }

  const preferredSet = new Set(profile?.preferredCategories ?? [])

  const scored = candidates.map((v) => {
    const categoryMatch = categoryMatchScore(
      currentVideo.category,
      v.category,
      profile,
      skippedByCat,
    )
    const preferredBoost = preferredSet.has(v.category) ? 5 : 0
    const eng = engagementScore(v, maxVals)
    const recency = recencyScore(v.createdAtISO)
    const ret = retentionScore(history, v.category)
    const session = sessionBoost(history, v.category)
    const trending = trendingBoost(v, all, creatorMap, trustMap)
    const duration = durationWeight(v, profile)
    const randomness = Math.random() * 10
    const trust = trustMap.get(v.creatorId) ?? 1

    const rawScore =
      categoryMatch +
      preferredBoost +
      eng * 20 +
      recency +
      ret +
      session +
      trending +
      duration +
      randomness
    const score = rawScore * aiViralMultiplier(v, trust)

    return { video: v, score }
  })

  scored.sort((a, b) => b.score - a.score)

  const exploitationCount = Math.floor(10 * EXPLOITATION_RATIO)
  const explorationCount = 10 - exploitationCount

  let result: TalentVideo[]
  if (hasUserData && scored.length > exploitationCount) {
    const exploitation = scored.slice(0, exploitationCount).map((s) => s.video)
    const rest = scored.slice(exploitationCount)
    const exploration = rest
      .sort(() => Math.random() - 0.5)
      .slice(0, explorationCount)
      .map((s) => s.video)
    const combined = [...exploitation, ...exploration]
    result = combined.slice(0, 10)
  } else {
    result = scored.slice(0, 10).map((s) => s.video)
  }

  cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, videos: result })
  return result
}
