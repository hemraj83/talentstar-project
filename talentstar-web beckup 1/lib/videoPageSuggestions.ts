import type { TalentCategory, TalentVideo } from "@/lib/types"
import { creators } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { buildTrendingOrder } from "@/lib/feedTrending"
import { getAllVideos } from "@/lib/recommendation"

/**
 * Suggested videos for the watch page sidebar — same category first, trending order.
 * Falls back to global trending if the category has no other videos.
 */
export async function getSameCategorySuggestions(
  currentVideoId: string,
  category: TalentCategory,
  limit = 10,
): Promise<TalentVideo[]> {
  const all = await getAllVideos()
  const same = all.filter((v) => v.id !== currentVideoId && v.category === category)
  const pool = same.length > 0 ? same : all.filter((v) => v.id !== currentVideoId)
  const creatorMap = creatorMapFromList(await enrichCreatorsWithSettings(creators))
  const trustMap = await getTrustMultiplierMapForVideos(pool)
  return buildTrendingOrder(pool, creatorMap, trustMap).slice(0, limit)
}
