import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { buildHomeFeedOrder } from "@/lib/feedHome"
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

const sliceCache = new Map<
  string,
  { expiresAt: number; value: { videos: TalentVideo[]; hasMore: boolean } }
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

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const offsetRaw = searchParams.get("offset")
    const limitRaw = searchParams.get("limit")
    const seed = searchParams.get("seed") ?? "global"
    const origin = parseOriginParam(searchParams.get("origin"))

    const offset = offsetRaw ? Number(offsetRaw) : 0
    const limit = limitRaw ? Number(limitRaw) : 12
    if (!Number.isFinite(offset) || offset < 0) return apiError("Invalid offset", 400)
    if (!Number.isFinite(limit) || limit < 1) return apiError("Invalid limit", 400)

    const safeOffset = Math.max(0, offset)
    const safeLimit = Math.max(1, Math.min(30, limit))

    const cacheKey = `${seed}|${origin}|${safeOffset}|${safeLimit}`
    const cached = sliceCache.get(cacheKey)
    if (cached && Date.now() < cached.expiresAt) {
      const res = NextResponse.json(cached.value)
      res.headers.set("Cache-Control", "s-maxage=10, stale-while-revalidate=5")
      return res
    }

    const merged = await getAppliedMergedVideos()
    const order = buildHomeFeedOrder(filterVideosByOrigin(merged, origin), seed)
    const slice = order.slice(safeOffset, safeOffset + safeLimit)
    const hasMore = safeOffset + slice.length < order.length

    const value = { videos: slice, hasMore }
    if (sliceCache.size > 200) sliceCache.clear()
    sliceCache.set(cacheKey, { expiresAt: Date.now() + FEED_CACHE_TTL_MS, value })

    const res = NextResponse.json(value)
    res.headers.set("Cache-Control", "s-maxage=10, stale-while-revalidate=5")
    return res
  } catch (e) {
    logApiError(e, { route: "/api/home-feed" })
    return apiError("Home feed failed", 500)
  }
}

