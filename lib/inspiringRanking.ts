import type { Creator, TalentVideo } from "@/lib/types"
import { buildTrendingOrder } from "@/lib/feedTrending"
import { spotlightProgramForVideo } from "@/lib/talentPrograms"

/**
 * Inspiring-program videos only, ranked by engagement + watch time (via trending pipeline).
 */
export function buildInspiringRanking(
  videos: TalentVideo[],
  creatorById: Map<string, Creator>,
  trustByCreator?: Map<string, number>,
): TalentVideo[] {
  const inspiring = videos.filter(
    (v) => spotlightProgramForVideo(v, creatorById.get(v.creatorId)) === "inspiring",
  )
  return buildTrendingOrder(inspiring, creatorById, trustByCreator)
}
