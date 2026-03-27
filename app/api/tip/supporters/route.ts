import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getTopSupportersForVideo } from "@/lib/tipTriggersStore"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const creatorId = searchParams.get("creatorId")?.trim()
    const videoId = searchParams.get("videoId")?.trim()
    const limit = Math.min(10, Math.max(1, parseInt(searchParams.get("limit") ?? "3", 10)))

    if (!creatorId) return apiError("creatorId is required", 400)
    if (!videoId) return apiError("videoId is required", 400)

    const supporters = await getTopSupportersForVideo(creatorId, videoId, limit)

    return NextResponse.json({ supporters })
  } catch (e) {
    logApiError(e, { route: "/api/tip/supporters" })
    return apiError("Supporters fetch failed", 500)
  }
}
