import type { TalentCategory, TalentVideo } from "@/lib/types"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import {
  getUserSignals,
  getSignalScoreForVideo,
  getHookScoreForVideo,
  shouldChangeCategory,
  shouldLockCategory,
  getLockedCategory,
  getSkipCategories,
  type UserSignalsData,
} from "@/lib/userSignals"
import { getFYPCache, setFYPCache, invalidateFYPCache } from "@/lib/fypCache"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { aiViralMultiplier } from "@/lib/aiViralEngine"

export { invalidateFYPCache }

const CACHE_TTL_MS = 15_000
const SHORT_THRESHOLD_SEC = 60
const EXPLOITATION_RATIO = 0.7
const TRENDING_VELOCITY_WINDOW_MS = 2 * 60 * 60 * 1000
const CREATOR_LOW_EXPOSURE_VIEWS = 10_000
const CREATOR_OVER_EXPOSED_APPEARANCES = 5

function emptySignals(): UserSignalsData {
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
    updatedAtISO: "",
  }
}

/** User interest profile for FYP */
export type FYPUserProfile = {
  topCategories: TalentCategory[]
  avgWatchTimeSeconds: number
  prefersShorts: boolean | null
  activeHours: number[]
}

function buildProfile(signals: UserSignalsData): FYPUserProfile {
  const topCategories = signals.topCategories.slice(0, 5).map((c) => c.category)
  const avgWatchTimeSeconds =
    Object.keys(signals.videos).length > 0
      ? signals.totalWatchSec / Object.keys(signals.videos).length
      : 0
  const prefersShorts =
    signals.shortWatchSec + signals.longWatchSec >= 60
      ? signals.shortWatchSec >= signals.longWatchSec
      : null
  return {
    topCategories,
    avgWatchTimeSeconds,
    prefersShorts,
    activeHours: signals.activeHours ?? [],
  }
}

/** User interest score */
function userInterestScore(
  video: TalentVideo,
  profile: FYPUserProfile | null,
  recentCategories: TalentCategory[],
): number {
  if (!profile) return 5
  let score = 0
  if (profile.topCategories.includes(video.category)) score += 25
  else if (profile.topCategories.length > 0) score += 5
  if (recentCategories.includes(video.category)) score += 15
  if (profile.prefersShorts !== null) {
    const isShort = video.durationSeconds <= SHORT_THRESHOLD_SEC
    if ((profile.prefersShorts && isShort) || (!profile.prefersShorts && !isShort)) score += 10
  }
  return score
}

/** Retention score: completion + rewatch */
function retentionScore(video: TalentVideo, signals: UserSignalsData, allVideos: TalentVideo[]): number {
  const userSignal = getSignalScoreForVideo(signals, video.id, video.durationSeconds)
  const completionRate =
    video.stats.views > 0
      ? Math.min(1, video.stats.watchTimeSeconds / (video.stats.views * Math.max(1, video.durationSeconds)))
      : 0.5
  const globalRetention = completionRate * 20
  return userSignal * 0.6 + globalRetention * 0.4
}

/** Viral score: completionRate*0.4 + rewatchRate*0.3 + shareRate*0.3 */
function viralScore(video: TalentVideo, allVideos: TalentVideo[]): number {
  const views = Math.max(1, video.stats.views)
  const duration = Math.max(1, video.durationSeconds)
  const completionRate = Math.min(1, video.stats.watchTimeSeconds / (views * duration))
  const rewatchRate = Math.min(1, completionRate * 1.2)
  const shareRate = Math.min(1, (video.stats.shares / views) * 50)
  const viral = completionRate * 0.4 + rewatchRate * 0.3 + shareRate * 0.3
  return viral * 25
}

/** Creator boost: new +15, low exposure +10, over-exposed -10 */
function creatorBoost(
  video: TalentVideo,
  recentCreatorIds: string[],
  creatorAppearanceCount: Map<string, number>,
): number {
  const recent = new Set(recentCreatorIds)
  const isNew = !recent.has(video.creatorId)
  const totalViews = video.stats.views
  const appearances = creatorAppearanceCount.get(video.creatorId) ?? 0

  if (isNew && totalViews < CREATOR_LOW_EXPOSURE_VIEWS) return 15
  if (isNew) return 15
  if (totalViews < CREATOR_LOW_EXPOSURE_VIEWS) return 10
  if (appearances >= CREATOR_OVER_EXPOSED_APPEARANCES) return -10
  return 0
}

/** Session boost: skip streak → avoid category; watch streak → lock category */
function sessionBoost(
  video: TalentVideo,
  signals: UserSignalsData,
  skipCategories: Set<TalentCategory>,
): number {
  const locked = getLockedCategory(signals)
  if (locked && video.category === locked) return 20
  if (shouldChangeCategory(signals) && skipCategories.has(video.category)) return -30
  if (shouldChangeCategory(signals) && !skipCategories.has(video.category)) return 15
  return 0
}

/** Hook score: watchTime > 3 sec → +10, skip < 2 sec → -20 */
function hookScore(signals: UserSignalsData, videoId: string): number {
  return getHookScoreForVideo(signals, videoId)
}

/** Get top viral videos for rescue injection */
function getTopViralVideos(all: TalentVideo[], exclude: Set<string>, limit: number): TalentVideo[] {
  const scored = all
    .filter((v) => !exclude.has(v.id))
    .map((v) => {
      const views = Math.max(1, v.stats.views)
      const duration = Math.max(1, v.durationSeconds)
      const completionRate = Math.min(1, v.stats.watchTimeSeconds / (views * duration))
      const shareRate = Math.min(1, (v.stats.shares / views) * 50)
      const viral = completionRate * 0.4 + completionRate * 0.3 + shareRate * 0.3
      return { video: v, viral }
    })
    .sort((a, b) => b.viral - a.viral)
  return scored.slice(0, limit).map((s) => s.video)
}

export async function getAllVideos(): Promise<TalentVideo[]> {
  const uploads = await getUploads()
  const fromUploads = uploads.map(uploadedToTalentVideo)
  const { videos } = await import("@/data/videos")
  const merged = [...fromUploads, ...videos]
  return applyEngagementToVideos(merged)
}

export async function getFYPFeed(
  userId: string | null,
  offset: number,
  limit: number = 5,
  excludeVideoIds: string[] = [],
): Promise<{ videos: TalentVideo[]; hasMore: boolean }> {
  const excludeKey = excludeVideoIds.slice(-50).sort().join(",")
  const cacheKey = `${userId ?? "anon"}|${excludeKey}|${limit}`
  const cached = getFYPCache(cacheKey)
  if (cached && Date.now() < cached.expiresAt) {
    const filtered = cached.videos.filter((v) => !excludeVideoIds.includes(v.id))
    return { videos: filtered.slice(0, limit), hasMore: filtered.length >= limit }
  }

  const all = await getAllVideos()
  const exclude = new Set(excludeVideoIds)
  const signals = userId ? await getUserSignals(userId) : emptySignals()
  const profile = Object.keys(signals.videos).length > 0 ? buildProfile(signals) : null
  const recentCategories = (signals.recentVideoIds ?? [])
    .map((id) => signals.videos[id]?.category)
    .filter(Boolean) as TalentCategory[]
  const recentCreatorIds = (signals.recentVideoIds ?? [])
    .map((id) => all.find((v) => v.id === id)?.creatorId)
    .filter(Boolean) as string[]
  const skipCategories = shouldChangeCategory(signals) ? getSkipCategories(signals) : new Set<TalentCategory>()
  const lockedCategory = getLockedCategory(signals)
  const watchedIds = new Set(Object.keys(signals.videos ?? {}))

  const creatorAppearanceCount = new Map<string, number>()
  for (const cid of recentCreatorIds) {
    creatorAppearanceCount.set(cid, (creatorAppearanceCount.get(cid) ?? 0) + 1)
  }

  let candidates = all.filter((v) => !exclude.has(v.id))

  if (lockedCategory) {
    candidates = candidates.filter((v) => v.category === lockedCategory)
  } else if (shouldChangeCategory(signals)) {
    candidates = candidates.filter((v) => !skipCategories.has(v.category))
    if (candidates.length < limit) {
      const viralRescue = getTopViralVideos(all, exclude, limit)
      candidates = [...viralRescue, ...candidates].slice(0, limit * 3)
    }
  }

  const unseen = candidates.filter((v) => !watchedIds.has(v.id))
  if (unseen.length >= limit && !lockedCategory) candidates = unseen

  const trustMult = await getTrustMultiplierMapForVideos(all)

  const scored = candidates.map((v) => {
    const userInterest = userInterestScore(v, profile, recentCategories)
    const retention = retentionScore(v, signals, all)
    const viral = viralScore(v, all)
    const creator = creatorBoost(v, recentCreatorIds, creatorAppearanceCount)
    const session = sessionBoost(v, signals, skipCategories)
    const hook = hookScore(signals, v.id)
    const randomBoost = Math.random() * 8
    const trust = trustMult.get(v.creatorId) ?? 1

    const baseScore = userInterest + retention + viral + creator + session + hook + randomBoost
    const score = baseScore * aiViralMultiplier(v, trust)
    return { video: v, score }
  })

  scored.sort((a, b) => b.score - a.score)

  const exploitationCount = Math.floor(limit * EXPLOITATION_RATIO)
  const explorationCount = limit - exploitationCount

  let result: TalentVideo[]
  if (profile && scored.length > exploitationCount) {
    const exploitation = scored.slice(0, exploitationCount).map((s) => s.video)
    const rest = scored.slice(exploitationCount)
    const exploration = rest
      .sort(() => Math.random() - 0.5)
      .slice(0, explorationCount)
      .map((s) => s.video)
    result = [...exploitation, ...exploration].slice(0, limit)
  } else {
    result = scored.slice(0, limit).map((s) => s.video)
  }

  result = diversifyByCreator(result)

  setFYPCache(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, videos: result })

  return {
    videos: result,
    hasMore: candidates.length > limit,
  }
}

function diversifyByCreator(videos: TalentVideo[]): TalentVideo[] {
  const out: TalentVideo[] = []
  const pool = [...videos]
  const recent: string[] = []

  while (pool.length) {
    const avoid = new Set(recent.slice(-2))
    let idx = pool.findIndex((v) => !avoid.has(v.creatorId))
    if (idx < 0) idx = 0
    const [pick] = pool.splice(idx, 1)
    out.push(pick)
    recent.push(pick.creatorId)
  }
  return out
}
