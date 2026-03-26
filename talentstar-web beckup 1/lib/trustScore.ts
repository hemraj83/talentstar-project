import type { TalentVideo } from "@/lib/types"
import type { TrustSignals } from "@/lib/trustScoreTypes"
import { TRUST_SIGNALS_DEFAULTS } from "@/lib/trustScoreTypes"

/** Minimum trust (0–100) to receive tips and request payouts. */
export const MONETIZATION_MIN_TRUST_SCORE = 45

/**
 * Maps 0–100 trust into a feed ranking multiplier (~0.72 low → ~1.0 high).
 * Replaces static “verified” badges with continuous trust shaping distribution.
 */
export function trustFeedMultiplier(trustScore: number): number {
  const t = Math.max(0, Math.min(100, trustScore))
  return 0.72 + 0.28 * (t / 100)
}

/** Daily upload cap from trust tier. */
export function maxDailyUploadsForTrust(trustScore: number): number {
  if (trustScore < 35) return 2
  if (trustScore < 55) return 5
  if (trustScore < 75) return 15
  return 40
}

export function isMonetizationUnlocked(trustScore: number): boolean {
  return trustScore >= MONETIZATION_MIN_TRUST_SCORE
}

/**
 * Aggregate retention + engagement quality from all videos for one creator.
 */
export function aggregateCreatorVideoMetrics(
  videos: TalentVideo[],
  creatorId: string,
): { avgRetentionRatio: number; engagementQuality: number } {
  const mine = videos.filter((v) => v.creatorId === creatorId)
  if (mine.length === 0) {
    return { avgRetentionRatio: 0.5, engagementQuality: 0.5 }
  }
  let retSum = 0
  let engSum = 0
  for (const v of mine) {
    const views = Math.max(1, v.stats.views)
    const dur = Math.max(1, v.durationSeconds)
    const completion = Math.min(1, v.stats.watchTimeSeconds / (views * dur))
    retSum += completion
    const eng = Math.min(1, (v.stats.likes + v.stats.comments * 0.5) / (views + 10))
    engSum += eng
  }
  const n = mine.length
  return {
    avgRetentionRatio: retSum / n,
    engagementQuality: engSum / n,
  }
}

/**
 * Dynamic trust 0–100: face + retention + engagement up; reports, duplicates, spam down.
 */
export function computeTrustScore(
  signals: TrustSignals,
  avgRetentionRatio: number,
  engagementQuality: number,
): number {
  const s = { ...TRUST_SIGNALS_DEFAULTS, ...signals }
  const retention = Math.max(0, Math.min(1, avgRetentionRatio))
  const engagement = Math.max(0, Math.min(1, engagementQuality))

  let score = 50
  if (s.faceVerified) score += 12
  score += retention * 14
  score += engagement * 14
  score -= Math.min(24, s.reportCount * 4)
  score -= Math.min(18, s.duplicateFlagCount * 6)
  score -= Math.min(20, s.spamStrikeCount * 4)

  return Math.round(Math.max(0, Math.min(100, score)))
}
