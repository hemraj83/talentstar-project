import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { viewOnce } from "@/lib/engagementStore"
import { recordAnalyticsEvent } from "@/lib/analyticsEventsStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as { videoId?: string }
    const videoId = body.videoId
    if (!videoId) return apiError("videoId is required")

    const base = await getVideoByIdOrUpload(videoId)
    if (!base) return apiError("Video not found", 404)

    const res = await viewOnce({ videoId, userId })
    if (res.added) {
      await recordAnalyticsEvent({ type: "view", videoId })
    }
    return NextResponse.json({ views: base.stats.views + res.deltaViews, viewed: res.added })
  } catch (e) {
    logApiError(e, { route: "/api/view" })
    return apiError("View tracking failed", 500)
  }
}

