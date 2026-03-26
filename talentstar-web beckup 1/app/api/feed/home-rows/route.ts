import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators, videos } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getUserTaste } from "@/lib/userTasteStore"
import { emptyUserSignals, getUserSignals } from "@/lib/userSignals"
import { getWatchHistory } from "@/lib/watchHistory"
import { getFollowing } from "@/lib/followStore"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { buildTrendingMomentumOrder } from "@/lib/feedTrending"
import { buildHomeRecommendedOrder } from "@/lib/homeRecommendedRow"
import { filterVideosByOrigin, parseOriginParam } from "@/lib/contentOriginFilter"
import type { TalentVideo } from "@/lib/types"
import { getAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

/** Public GET — no `requireAuthenticatedUser`; optional auth only for personalization. */

const CACHE_TTL_MS = 15_000

let mergedCache: { expiresAt: number; merged: TalentVideo[] } | null = null
let mergedInFlight: Promise<TalentVideo[]> | null = null

async function getMergedVideosCached(): Promise<TalentVideo[]> {
  if (mergedCache && Date.now() < mergedCache.expiresAt) return mergedCache.merged
  if (mergedInFlight) return mergedInFlight

  mergedInFlight = (async () => {
    const uploads = await getUploads()
    return applyEngagementToVideos([...uploads.map(uploadedToTalentVideo), ...videos])
  })()

  try {
    const merged = await mergedInFlight
    mergedCache = { expiresAt: Date.now() + CACHE_TTL_MS, merged }
    return merged
  } finally {
    mergedInFlight = null
  }
}

const rowCache = new Map<
  string,
  { expiresAt: number; recommended: TalentVideo[]; trending: TalentVideo[]; followingIds: string[] }
>()

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const origin = parseOriginParam(searchParams.get("origin"))
    const queryUserId = searchParams.get("userId")?.trim() ?? ""

    const auth = await getAuthenticatedUser(request)
    // Prefer signed-in user; else anon id from client; else guest bucket (no 401).
    const userId = auth?.userId ?? (queryUserId.length > 0 ? queryUserId : "guest")

    const cacheKey = `${userId}|${origin}`
    const cached = rowCache.get(cacheKey)
    if (cached && Date.now() < cached.expiresAt) {
      return NextResponse.json({
        recommended: cached.recommended,
        trending: cached.trending,
        followingIds: cached.followingIds ?? [],
      })
    }

    const merged = await getMergedVideosCached()
    const filtered = filterVideosByOrigin(merged, origin)
    const creatorMap = creatorMapFromList(await enrichCreatorsWithSettings(creators))
    const trustMap = await getTrustMultiplierMapForVideos(merged)

    const [taste, signals, history, following] = await Promise.all([
      getUserTaste(userId),
      getUserSignals(userId),
      getWatchHistory(userId),
      getFollowing(userId),
    ])

    const signalsData = signals ?? emptyUserSignals()
    const followedSet = new Set(following)

    const recommendedOrder = buildHomeRecommendedOrder(
      filtered,
      taste,
      signalsData,
      history,
      followedSet,
      creatorMap,
      trustMap,
    )

    const recommended = recommendedOrder.slice(0, 6)
    const recommendedIds = new Set(recommended.map((v) => v.id))

    const momentumPool = filtered.filter((v) => !recommendedIds.has(v.id))
    const trendingOrder = buildTrendingMomentumOrder(
      momentumPool.length > 0 ? momentumPool : filtered,
      creatorMap,
      trustMap,
    )
    const trending = trendingOrder.slice(0, 6)

    if (rowCache.size > 80) rowCache.clear()
    rowCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      recommended,
      trending,
      followingIds: Array.from(followedSet),
    })

    return NextResponse.json({
      recommended,
      trending,
      followingIds: Array.from(followedSet),
    })
  } catch (e) {
    logApiError(e, { route: "/api/feed/home-rows" })
    return apiError("Home rows failed", 500)
  }
}
