import { NextResponse } from "next/server"
import { creators, videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { buildTrendingOrder } from "@/lib/feedTrending"
import {
  buildAiCreatorLeaderboard,
  filterAiGeneratedVideos,
} from "@/lib/aiLeaderboard"
import { apiError, logApiError } from "@/lib/api"

export async function GET() {
  try {
    const uploads = await getUploads()
    const merged = await applyEngagementToVideos([
      ...uploads.map(uploadedToTalentVideo),
      ...videos,
    ])
    const enriched = await enrichCreatorsWithSettings(creators)
    const creatorMap = creatorMapFromList(enriched)
    const trustMap = await getTrustMultiplierMapForVideos(merged)
    const aiOnly = filterAiGeneratedVideos(merged)
    const creatorsRanked = buildAiCreatorLeaderboard(aiOnly, creatorMap, trustMap)
    const topVideos = buildTrendingOrder(aiOnly, creatorMap, trustMap).slice(0, 24)

    return NextResponse.json({
      creators: creatorsRanked.map((r) => ({
        rank: r.rank,
        creatorId: r.creatorId,
        engagementScore: r.engagementScore,
        aiVideoCount: r.aiVideoCount,
        topVideoId: r.topVideo.id,
      })),
      topVideos,
    })
  } catch (e) {
    logApiError(e, { route: "/api/leaderboard/ai" })
    return apiError("AI leaderboard failed", 500)
  }
}
