import type { Creator, TalentVideo } from "@/lib/types"
import { discoveryBoostMultiplier } from "@/lib/discoveryBoost"
import { viralAdjustedScore } from "@/lib/aiViralEngine"

export function trendingScore(v: TalentVideo, creator?: Creator | null): number {
  // Smart trending:
  // - watch time is primary
  // - completion improves ranking quality
  // - likes/comments/shares add signal
  // - recency boosts newer posts
  const watchSignal = Math.log10(1 + v.stats.watchTimeSeconds / 1000) * 4.5
  const completionSignal = (() => {
    const duration = Math.max(1, v.durationSeconds)
    const views = Math.max(1, v.stats.views)
    return Math.min(1, v.stats.watchTimeSeconds / (views * duration)) * 2.2
  })()
  const likeSignal = Math.log1p(v.stats.likes) * 1.1
  const commentSignal = Math.log1p(v.stats.comments) * 1.2
  const shareSignal = Math.log1p(v.stats.shares) * 1.15

  // Simple recency multiplier: newer content scores higher.
  const t = Date.parse(v.createdAtISO)
  const days = Number.isFinite(t) ? (Date.now() - t) / (1000 * 60 * 60 * 24) : 7
  const recency = Math.max(0.52, 1.12 - Math.min(1, days / 28) * 0.65)

  const base = (watchSignal + completionSignal + likeSignal + commentSignal + shareSignal) * recency
  return base * discoveryBoostMultiplier(v, creator)
}

/**
 * @param trustByCreator - optional AI Trust multipliers (from `getTrustMultiplierMapForVideos`).
 */
export function buildTrendingOrder(
  videos: TalentVideo[],
  creatorById?: Map<string, Creator>,
  trustByCreator?: Map<string, number>,
): TalentVideo[] {
  const mult = (creatorId: string) => trustByCreator?.get(creatorId) ?? 1
  return [...videos].sort(
    (a, b) =>
      viralAdjustedScore(
        trendingScore(b, creatorById?.get(b.creatorId)),
        b,
        mult(b.creatorId),
      ) -
      viralAdjustedScore(
        trendingScore(a, creatorById?.get(a.creatorId)),
        a,
        mult(a.creatorId),
      ),
  )
}

/**
 * Home "Trending" row: engagement velocity (likes/comments/shares per hour) + watch-time velocity,
 * blended with base trending and a recency spike for recent performance.
 */
export function trendingMomentumScore(v: TalentVideo, creator?: Creator | null): number {
  const t = Date.parse(v.createdAtISO)
  const ageMs = Number.isFinite(t) ? Date.now() - t : 7 * 24 * 60 * 60 * 1000
  const ageHours = Math.max(0.5, ageMs / (1000 * 60 * 60))
  const engagement = (v.stats.likes ?? 0) + (v.stats.comments ?? 0) * 1.15 + (v.stats.shares ?? 0) * 1.1
  const velocity = Math.log1p(engagement / ageHours) * 2.4
  const watchPerHour = (v.stats.watchTimeSeconds ?? 0) / ageHours
  const watchVel = Math.log1p(watchPerHour / 3600) * 2.2
  const base = trendingScore(v, creator)
  const recentBoost = ageHours <= 168 ? 1.12 : ageHours <= 720 ? 1.04 : 1
  return (base * 0.5 + (velocity + watchVel) * 0.5) * recentBoost
}

export function buildTrendingMomentumOrder(
  videos: TalentVideo[],
  creatorById?: Map<string, Creator>,
  trustByCreator?: Map<string, number>,
): TalentVideo[] {
  const mult = (creatorId: string) => trustByCreator?.get(creatorId) ?? 1
  return [...videos].sort(
    (a, b) =>
      viralAdjustedScore(
        trendingMomentumScore(b, creatorById?.get(b.creatorId)),
        b,
        mult(b.creatorId),
      ) -
      viralAdjustedScore(
        trendingMomentumScore(a, creatorById?.get(a.creatorId)),
        a,
        mult(a.creatorId),
      ),
  )
}

