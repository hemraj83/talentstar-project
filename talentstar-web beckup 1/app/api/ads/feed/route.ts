import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getAdForFeed, getAdsForFeatured } from "@/lib/ads"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get("category") ?? undefined
    const exclude = searchParams.get("exclude")
    const excludeIds = exclude ? exclude.split(",").filter(Boolean) : []
    const limit = Math.min(12, Math.max(1, Number(searchParams.get("limit")) || 1))

    if (limit > 1) {
      const ads = await getAdsForFeatured(limit)
      return NextResponse.json(
        { ads },
        { headers: { "Cache-Control": "s-maxage=30, stale-while-revalidate=60" } },
      )
    }

    const ad = await getAdForFeed(category, excludeIds)
    if (!ad) return NextResponse.json({ ad: null })

    return NextResponse.json({ ad })
  } catch (e) {
    logApiError(e, { route: "/api/ads/feed" })
    return apiError("Ad fetch failed", 500)
  }
}
