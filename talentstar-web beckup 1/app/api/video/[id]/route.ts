import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { applyEngagementToVideo } from "@/lib/videoEngagement"

/**
 * Lightweight JSON for hover prefetch + client cache (last 5 videos).
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params
    if (!id?.trim()) return apiError("id is required", 400)

    const base = await getVideoByIdOrUpload(id.trim())
    if (!base) return apiError("Video not found", 404)

    const video = await applyEngagementToVideo(base)
    return NextResponse.json(
      { video, fetchedAt: Date.now() },
      {
        headers: {
          "Cache-Control": "private, s-maxage=30, stale-while-revalidate=60",
        },
      },
    )
  } catch (e) {
    logApiError(e, { route: "/api/video/[id]" })
    return apiError("Video fetch failed", 500)
  }
}
