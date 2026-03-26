import type { TalentVideo } from "@/lib/types"

/** Raw per-video signals used by AI Viral (also exposed for explainability). */
export type ViralSignals = {
  completionRate: number
  avgWatchSeconds: number
  likeRate: number
  commentRate: number
  shareRate: number
  engagementRate: number
  interactionBalance: number
  suspiciousBotScore: number
}

/** Full breakdown for audits / debug tools (matches `aiViralMultiplier` math). */
export type ViralExplainResult = {
  signals: ViralSignals
  organic: number
  watchQuality: number
  trustNorm: number
  positiveBoost: number
  fakePenalty: number
  rawMultBeforeClamp: number
  multiplier: number
}

function clamp01(v: number): number {
  if (v <= 0) return 0
  if (v >= 1) return 1
  return v
}

export function calcSignals(v: TalentVideo): ViralSignals {
  const views = Math.max(1, v.stats.views)
  const duration = Math.max(1, v.durationSeconds)
  const avgWatchSeconds = v.stats.watchTimeSeconds / views
  const completionRate = clamp01(avgWatchSeconds / duration)
  const likeRate = clamp01(v.stats.likes / views)
  const commentRate = clamp01(v.stats.comments / views)
  const shareRate = clamp01(v.stats.shares / views)
  const engagementRate = clamp01((v.stats.likes + v.stats.comments + v.stats.shares) / views)

  // Balanced organic interaction is healthier than one metric dominating.
  const maxPart = Math.max(likeRate, commentRate, shareRate, 0.0001)
  const minPart = Math.min(likeRate, commentRate, shareRate)
  const interactionBalance = clamp01(minPart / maxPart)

  // Heuristic bot/fake signals:
  // - very high likes/shares with very low watch quality
  // - unrealistically high engagement per view
  // - almost no comments while likes/shares spike
  const suspiciousBotScore = clamp01(
    (completionRate < 0.18 && (likeRate > 0.28 || shareRate > 0.09) ? 0.45 : 0) +
      (engagementRate > 0.45 ? 0.3 : 0) +
      (commentRate < 0.003 && likeRate > 0.16 ? 0.2 : 0) +
      (avgWatchSeconds < Math.min(6, duration * 0.18) ? 0.15 : 0),
  )

  return {
    completionRate,
    avgWatchSeconds,
    likeRate,
    commentRate,
    shareRate,
    engagementRate,
    interactionBalance,
    suspiciousBotScore,
  }
}

function computeViralComponents(v: TalentVideo, trustMultiplier: number): ViralExplainResult {
  const s = calcSignals(v)

  const organic = clamp01(
    s.completionRate * 0.42 +
      s.engagementRate * 0.26 +
      s.interactionBalance * 0.18 +
      clamp01(s.shareRate * 5) * 0.14,
  )

  const watchQuality = clamp01(s.completionRate * 0.7 + clamp01(s.avgWatchSeconds / 30) * 0.3)

  const trustNorm = clamp01((trustMultiplier - 0.72) / 0.28)

  const positiveBoost = organic * 0.18 + watchQuality * 0.16 + trustNorm * 0.12
  const fakePenalty = s.suspiciousBotScore * 0.5

  const rawMultBeforeClamp = 0.78 + positiveBoost - fakePenalty
  const multiplier = Math.max(0.45, Math.min(1.35, rawMultBeforeClamp))

  return {
    signals: s,
    organic,
    watchQuality,
    trustNorm,
    positiveBoost,
    fakePenalty,
    rawMultBeforeClamp,
    multiplier,
  }
}

/**
 * AI Viral multiplier for fair and intelligent distribution.
 * - Boosts: organic engagement + watch quality + healthy interaction + higher trust.
 * - Reduces: likely bot/fake engagement patterns.
 */
export function aiViralMultiplier(v: TalentVideo, trustMultiplier = 1): number {
  return computeViralComponents(v, trustMultiplier).multiplier
}

/** Same math as production; use for `/api/viral/explain` and internal tooling. */
export function explainViralScore(v: TalentVideo, trustMultiplier = 1): ViralExplainResult {
  return computeViralComponents(v, trustMultiplier)
}

export function viralAdjustedScore(baseScore: number, v: TalentVideo, trustMultiplier = 1): number {
  return baseScore * aiViralMultiplier(v, trustMultiplier)
}
