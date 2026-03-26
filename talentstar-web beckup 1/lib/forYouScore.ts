import type { Creator, TalentVideo } from "@/lib/types"
import { discoveryBoostMultiplier } from "@/lib/discoveryBoost"
import type { UserTaste } from "@/lib/userTasteStore"
import { aiViralMultiplier } from "@/lib/aiViralEngine"

/**
 * Weighted For You score (no ML). Tune constants as product evolves.
 */
const W = {
  watchTime: 4,
  completion: 2.5,
  likes: 1.2,
  comments: 1.4,
  shares: 1.3,
  /** Multiplier strength for category match */
  categoryBoost: 0.22,
} as const

/** Global completion proxy: avg watch seconds per view vs duration (0..1). */
export function globalCompletionRate(v: TalentVideo): number {
  const duration = Math.max(1, v.durationSeconds)
  const avgWatch = v.stats.watchTimeSeconds / Math.max(1, v.stats.views)
  return Math.min(1, avgWatch / duration)
}

function normWatchTime(v: TalentVideo): number {
  return Math.log10(1 + v.stats.watchTimeSeconds / 1000)
}

/**
 * Time decay: newer videos score higher; older gradually fade.
 * ~0–1 day: strong, ~30+ days: floor.
 */
export function forYouTimeDecay(createdAtISO: string): number {
  const t = Date.parse(createdAtISO)
  if (!Number.isFinite(t)) return 0.82
  const days = (Date.now() - t) / (1000 * 60 * 60 * 24)
  return Math.max(0.52, 1.12 - Math.min(1, days / 28) * 0.65)
}

function baseEngagementScore(v: TalentVideo): number {
  const cr = globalCompletionRate(v)
  return (
    normWatchTime(v) * W.watchTime +
    cr * W.completion +
    Math.log1p(v.stats.likes) * W.likes +
    Math.log1p(v.stats.comments) * W.comments +
    Math.log1p(v.stats.shares) * W.shares
  )
}

const FOLLOW_BOOST = 1.4

/** MVP personalization: boost categories the user watches / likes. */
export function personalizationMultiplier(v: TalentVideo, taste: UserTaste | null): number {
  if (!taste) return 1
  const aff = taste.categoryAffinity[v.category] ?? 0
  return 1 + W.categoryBoost * Math.tanh(aff / 6)
}

/** Boost videos from followed creators */
export function followBoostMultiplier(
  v: TalentVideo,
  followedCreatorIds: Set<string>,
): number {
  if (followedCreatorIds.size === 0) return 1
  return followedCreatorIds.has(v.creatorId) ? FOLLOW_BOOST : 1
}

export function forYouRawScore(
  v: TalentVideo,
  taste: UserTaste | null,
  followedCreatorIds?: Set<string>,
  creatorById?: Map<string, Creator>,
  trustMultiplier: number = 1,
): number {
  const followMult = followBoostMultiplier(v, followedCreatorIds ?? new Set())
  const creator = creatorById?.get(v.creatorId)
  return (
    baseEngagementScore(v) *
    forYouTimeDecay(v.createdAtISO) *
    personalizationMultiplier(v, taste) *
    followMult *
    discoveryBoostMultiplier(v, creator) *
    aiViralMultiplier(v, trustMultiplier)
  )
}
