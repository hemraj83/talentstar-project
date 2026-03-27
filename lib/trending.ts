import type { TalentVideo } from "@/lib/types"

export function computeTrendingScore(v: TalentVideo): number {
  const s = v.stats
  const engagement =
    s.likes * 3 + s.comments * 6 + s.shares * 8 + Math.sqrt(s.views) * 2
  const watch = Math.log10(1 + s.watchTimeSeconds) * 120
  const recencyBoost = recencyMultiplier(v.createdAtISO)
  return (engagement + watch) * recencyBoost
}

function recencyMultiplier(createdAtISO: string) {
  const t = Date.parse(createdAtISO)
  if (!Number.isFinite(t)) return 1
  const hours = (Date.now() - t) / (1000 * 60 * 60)
  // Soft decay: 0h => 1.25, 24h => ~1.0, 7d => ~0.75
  return Math.max(0.6, 1.25 - Math.min(1, hours / (24 * 7)) * 0.5)
}

