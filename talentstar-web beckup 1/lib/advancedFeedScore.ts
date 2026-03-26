import type { TalentVideo } from "@/lib/types"

/** log1p(1h of seconds) scale for normalization */
const REF_LOG_WATCH = Math.log1p(3_600)
const REF_LOG_LIKES = Math.log1p(500_000)

function normLog1p(value: number, ref: number): number {
  if (ref <= 0) return 0
  return Math.min(1, Math.log1p(Math.max(0, value)) / ref)
}

/** 0–1, higher when the video was published more recently (decays over ~3 weeks). */
export function recentnessScore(createdAtISO: string): number {
  const t = Date.parse(createdAtISO)
  if (!Number.isFinite(t)) return 0.5
  const ageDays = (Date.now() - t) / 86_400_000
  return Math.min(1, Math.exp(-ageDays / 21))
}

export type AdvancedRecOpts = {
  /** Per-user watch time for this video (from signals); falls back to platform aggregate. */
  userWatchSeconds: number
  isFollowing: boolean
}

/**
 * Advanced home ranking (weights sum to 1):
 * score = watch*0.4 + likes*0.3 + recentness*0.2 + follows*0.1
 */
export function computeAdvancedRecScore(v: TalentVideo, opts: AdvancedRecOpts): number {
  const platformWatch = v.stats?.watchTimeSeconds ?? 0
  const watchSeconds = opts.userWatchSeconds > 0 ? opts.userWatchSeconds : platformWatch
  const watchTerm = normLog1p(watchSeconds, REF_LOG_WATCH)
  const likesTerm = normLog1p(v.stats?.likes ?? 0, REF_LOG_LIKES)
  const recentTerm = recentnessScore(v.createdAtISO)
  const followTerm = opts.isFollowing ? 1 : 0
  return watchTerm * 0.4 + likesTerm * 0.3 + recentTerm * 0.2 + followTerm * 0.1
}
