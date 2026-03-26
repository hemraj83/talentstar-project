import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators, videos } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { getPersonalizedFeedVideos } from "@/lib/recommendationV2"
import { filterVideosByOrigin, parseOriginParam } from "@/lib/contentOriginFilter"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

const CACHE_HEADER = { "Cache-Control": "private, s-maxage=30, stale-while-revalidate=60" }

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const origin = parseOriginParam(searchParams.get("origin"))
    const limitRaw = searchParams.get("limit")
    const offsetRaw = searchParams.get("offset")
    const excludeRaw = searchParams.get("excludeIds")

    const limit = limitRaw ? Math.min(48, Math.max(1, Number(limitRaw))) : 20
    const offset = offsetRaw ? Math.max(0, Math.floor(Number(offsetRaw))) : 0

    const extraExclude = new Set<string>()
    if (excludeRaw) {
      for (const id of excludeRaw.split(",")) {
        const t = id.trim()
        if (t) extraExclude.add(t)
      }
    }

    const uploads = await getUploads()
    const merged = await applyEngagementToVideos([
      ...uploads.map(uploadedToTalentVideo),
      ...videos,
    ])
    const filtered = filterVideosByOrigin(merged, origin)
    const creatorMap = creatorMapFromList(await enrichCreatorsWithSettings(creators))
    const trustMap = await getTrustMultiplierMapForVideos(merged)

    const { videos: ranked, hasMore } = await getPersonalizedFeedVideos(
      userId,
      filtered,
      creatorMap,
      trustMap,
      origin,
      limit,
      offset,
      extraExclude,
    )

    return NextResponse.json(
      {
        videos: ranked,
        hasMore,
        limit,
        offset,
        origin,
        algorithm: "advanced-weighted-v1",
      },
      { headers: CACHE_HEADER },
    )
  } catch (e) {
    logApiError(e, { route: "/api/feed/personalized" })
    return apiError("Personalized feed failed", 500)
  }
}
