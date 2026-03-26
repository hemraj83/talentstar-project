import type { BattleParticipant, BattleScores } from "@/lib/battleTypes"

/** Hybrid score: coins*0.4 + gifts*0.3 + votes*0.2 + ai*0.1 (votes normalized) */
export function computeBattleScores(a: BattleParticipant, b: BattleParticipant): BattleScores {
  const normVotes = (v: number) => Math.min(1, v / 1000)
  const aiA = Math.max(0, Math.min(100, a.aiPerformanceScore)) / 100
  const aiB = Math.max(0, Math.min(100, b.aiPerformanceScore)) / 100

  const rawA =
    a.coinsSupport * 0.4 +
    a.giftsCount * 0.3 +
    normVotes(a.votes + a.paidVoteCount * 100) * 0.2 * 100 +
    aiA * 0.1 * 100

  const rawB =
    b.coinsSupport * 0.4 +
    b.giftsCount * 0.3 +
    normVotes(b.votes + b.paidVoteCount * 100) * 0.2 * 100 +
    aiB * 0.1 * 100

  const boostedA = rawA * (a.boostMultiplier || 1) * (1 - (a.suspicionScore || 0) * 0.5)
  const boostedB = rawB * (b.boostMultiplier || 1) * (1 - (b.suspicionScore || 0) * 0.5)

  return {
    sideA: Math.round(boostedA * 100) / 100,
    sideB: Math.round(boostedB * 100) / 100,
    breakdown: {
      a: {
        coins: a.coinsSupport,
        gifts: a.giftsCount,
        votes: a.votes + a.paidVoteCount,
        ai: a.aiPerformanceScore,
      },
      b: {
        coins: b.coinsSupport,
        gifts: b.giftsCount,
        votes: b.votes + b.paidVoteCount,
        ai: b.aiPerformanceScore,
      },
    },
  }
}

/**
 * Stub AI performance from watch signals (0–100). Replace with real model later.
 */
export function stubAiPerformanceScore(input: {
  watchRetention?: number
  engagement?: number
  qualityHint?: number
}): number {
  const r = input.watchRetention ?? 0.5
  const e = input.engagement ?? 0.5
  const q = input.qualityHint ?? 0.5
  return Math.round(Math.min(100, Math.max(0, (r * 0.4 + e * 0.35 + q * 0.25) * 100)))
}
