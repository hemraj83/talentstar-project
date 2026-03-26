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
import { getFollowing } from "@/lib/followStore"
import { filterVideosByOrigin, parseOriginParam } from "@/lib/contentOriginFilter"
import type { TalentVideo } from "@/lib/types"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

const CACHE_TTL_MS = 15_000

// Merge is global (independent of userId) so we can cache it.
let mergedCache:
  | {
      expiresAt: number
      merged: TalentVideo[]
    }
  | null = null

let mergedInFlight: Promise<TalentVideo[]> | null = null

async function getMergedVideosCached(): Promise<TalentVideo[]> {
  if (mergedCache && Date.now() < mergedCache.expiresAt) return mergedCache.merged
  if (mergedInFlight) return mergedInFlight

  mergedInFlight = (async () => {
    const uploads = await getUploads()
    return applyEngagementToVideos([
      ...uploads.map(uploadedToTalentVideo),
      ...videos,
    ])
  })()

  try {
    const merged = await mergedInFlight
    mergedCache = { expiresAt: Date.now() + CACHE_TTL_MS, merged }
    return merged
  } finally {
    mergedInFlight = null
  }
}

// Ranking depends on user taste; keep a small in-memory cache per userId.
const rankingCache = new Map<string, { expiresAt: number; order: TalentVideo[] }>()

async function getForYouOrderCached(userId: string | null): Promise<TalentVideo[]> {
  const key = userId ?? "anon"
  const cached = rankingCache.get(key)
  if (cached && Date.now() < cached.expiresAt) return cached.order

  const merged = await getMergedVideosCached()
  const [taste, following, creatorMap, trustMap] = await Promise.all([
    userId ? getUserTaste(userId) : Promise.resolve(null),
    userId ? getFollowing(userId) : Promise.resolve([] as string[]),
    enrichCreatorsWithSettings(creators).then(creatorMapFromList),
    getTrustMultiplierMapForVideos(merged),
  ])
  const followedSet = new Set(following)
  const order = buildForYouRanking(merged, taste, followedSet, creatorMap, trustMap)

  // Prevent unbounded growth.
  if (rankingCache.size > 50) rankingCache.clear()
  rankingCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, order })
  return order
}

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const offsetRaw = searchParams.get("offset")
    const limitRaw = searchParams.get("limit")
    const origin = parseOriginParam(searchParams.get("origin"))

    const offset = offsetRaw ? Number(offsetRaw) : 0
    const limit = limitRaw ? Number(limitRaw) : 12
    if (!Number.isFinite(offset) || offset < 0) return apiError("Invalid offset", 400)
    if (!Number.isFinite(limit) || limit < 1) return apiError("Invalid limit", 400)

    const safeOffset = Math.max(0, offset)
    const safeLimit = Math.max(1, Math.min(30, limit))

    const order = filterVideosByOrigin(await getForYouOrderCached(userId), origin)
    const slice = order.slice(safeOffset, safeOffset + safeLimit)
    const hasMore = safeOffset + slice.length < order.length

    return NextResponse.json({ videos: slice, hasMore })
  } catch (e) {
    logApiError(e, { route: "/api/for-you-feed" })
    return apiError("For You feed failed", 500)
  }
}

