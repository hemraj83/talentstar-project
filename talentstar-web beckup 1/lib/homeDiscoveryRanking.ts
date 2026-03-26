import type { Creator, TalentCategory, TalentVideo } from "@/lib/types"
import { buildTrendingOrder, trendingScore } from "@/lib/feedTrending"

const SPOTLIGHT_SKIP: ReadonlySet<TalentCategory> = new Set()

/** Views + watch-rate heuristic for shorts popularity */
export function shortsPopularScore(v: TalentVideo): number {
  const views = Math.max(1, v.stats.views)
  const duration = Math.max(1, v.durationSeconds)
  const avgWatch = v.stats.watchTimeSeconds / views
  const watchRate = Math.min(1.5, avgWatch / duration)
  return Math.log1p(v.stats.views) * 0.55 + watchRate * 22
}

export function sortShortsByPopular(videos: TalentVideo[]): TalentVideo[] {
  return [...videos].sort((a, b) => shortsPopularScore(b) - shortsPopularScore(a))
}

/**
 * Top N categories by their single best trending video; one pick per category.
 */
export function buildCategorySpotlight(
  videos: TalentVideo[],
  creatorById: Map<string, Creator>,
  trustByCreator: Map<string, number>,
  maxCategories: number,
): { category: TalentCategory; video: TalentVideo }[] {
  const byCat = new Map<TalentCategory, TalentVideo[]>()
  for (const v of videos) {
    if (SPOTLIGHT_SKIP.has(v.category)) continue
    if (v.durationSeconds <= 0) continue
    const arr = byCat.get(v.category) ?? []
    arr.push(v)
    byCat.set(v.category, arr)
  }

  const rows: { category: TalentCategory; video: TalentVideo; score: number }[] = []
  for (const [category, list] of byCat) {
    if (list.length === 0) continue
    const ordered = buildTrendingOrder(list, creatorById, trustByCreator)
    const best = ordered[0]
    if (!best) continue
    rows.push({
      category,
      video: best,
      score: trendingScore(best, creatorById.get(best.creatorId)),
    })
  }
  rows.sort((a, b) => b.score - a.score)
  return rows.slice(0, maxCategories).map(({ category, video }) => ({ category, video }))
}
