import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators, videos } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { buildTrendingOrder } from "@/lib/feedTrending"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { injectAdsIntoFeed } from "@/lib/feedWithAds"
import { filterVideosByOrigin, parseOriginParam } from "@/lib/contentOriginFilter"
import type { TalentVideo } from "@/lib/types"

const FEED_CACHE_TTL_MS = 15_000

let appliedMergedCache:
  | {
      expiresAt: number
      merged: TalentVideo[]
    }
  | null = null

let appliedMergedInFlight: Promise<TalentVideo[]> | null = null

let trendingOrderCache:
  | {
      expiresAt: number
      order: TalentVideo[]
    }
  | null = null

let trendingInFlight: Promise<TalentVideo[]> | null = null

const sliceCache = new Map<
  string,
  {
    expiresAt: number
    value: { videos: TalentVideo[]; items: Awaited<ReturnType<typeof injectAdsIntoFeed>>; hasMore: boolean }
  }
>()

async function getAppliedMergedVideos(): Promise<TalentVideo[]> {
  if (appliedMergedCache && Date.now() < appliedMergedCache.expiresAt) return appliedMergedCache.merged
  if (appliedMergedInFlight) return appliedMergedInFlight

  appliedMergedInFlight = (async () => {
    const uploads = await getUploads()
    return applyEngagementToVideos([
      ...uploads.map(uploadedToTalentVideo),
      ...videos,
    ])
  })()

  try {
    const merged = await appliedMergedInFlight
    appliedMergedCache = { expiresAt: Date.now() + FEED_CACHE_TTL_MS, merged }
    return merged
  } finally {
    appliedMergedInFlight = null
  }
}

async function getTrendingOrderCached(): Promise<TalentVideo[]> {
  if (trendingOrderCache && Date.now() < trendingOrderCache.expiresAt) return trendingOrderCache.order
  if (trendingInFlight) return trendingInFlight

  trendingInFlight = (async () => {
    const merged = await getAppliedMergedVideos()
    const creatorMap = creatorMapFromList(await enrichCreatorsWithSettings(creators))
    const trustMap = await getTrustMultiplierMapForVideos(merged)
    return buildTrendingOrder(merged, creatorMap, trustMap)
  })()

  try {
    const order = await trendingInFlight
    trendingOrderCache = { expiresAt: Date.now() + FEED_CACHE_TTL_MS, order }
    return order
  } finally {
    trendingInFlight = null
  }
}

export async function GET(request: Request) {
  try {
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

    const cacheKey = `${origin}|${safeOffset}|${safeLimit}`
    const cached = sliceCache.get(cacheKey)
    if (cached && Date.now() < cached.expiresAt) {
      const res = NextResponse.json(cached.value)
      res.headers.set("Cache-Control", "s-maxage=10, stale-while-revalidate=5")
      return res
    }

    const order = filterVideosByOrigin(await getTrendingOrderCached(), origin)
    const slice = order.slice(safeOffset, safeOffset + safeLimit)
    const hasMore = safeOffset + slice.length < order.length
    const items = await injectAdsIntoFeed(slice)

    const value = { videos: slice, items, hasMore }
    if (sliceCache.size > 200) sliceCache.clear()
    sliceCache.set(cacheKey, { expiresAt: Date.now() + FEED_CACHE_TTL_MS, value })

    const res = NextResponse.json(value)
    res.headers.set("Cache-Control", "s-maxage=10, stale-while-revalidate=5")
    return res
  } catch (e) {
    logApiError(e, { route: "/api/trending-feed" })
    return apiError("Trending feed failed", 500)
  }
}

