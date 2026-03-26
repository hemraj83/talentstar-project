import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators, videos } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { buildForYouRanking } from "@/lib/forYouFeed"
import { getUserTaste } from "@/lib/userTasteStore"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

/**
 * GET /api/feed?userId=optional
 * Returns full catalog ranked by For You scoring (weighted + decay + light personalization + diversity).
 */
export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const uploads = await getUploads()
    const merged = await applyEngagementToVideos([
      ...uploads.map(uploadedToTalentVideo),
      ...videos,
    ])

    const taste = await getUserTaste(userId)
    const creatorMap = creatorMapFromList(await enrichCreatorsWithSettings(creators))
    const trustMap = await getTrustMultiplierMapForVideos(merged)
    const ranked = buildForYouRanking(merged, taste, undefined, creatorMap, trustMap)

    return NextResponse.json({ videos: ranked })
  } catch (e) {
    logApiError(e, { route: "/api/feed" })
    return apiError("Feed failed", 500)
  }
}
