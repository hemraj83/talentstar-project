import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { getSharedCountDelta, getSharedState, shareOnce } from "@/lib/engagementStore"
import { recordAnalyticsEvent } from "@/lib/analyticsEventsStore"
import { recordShareSignal } from "@/lib/userSignals"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const videoId = searchParams.get("videoId")

    if (!videoId) return apiError("videoId is required")

    const base = await getVideoByIdOrUpload(videoId)
    if (!base) return apiError("Video not found", 404)

    const shared = await getSharedState(videoId, userId)
    const sharedCountDelta = await getSharedCountDelta(videoId)

    return NextResponse.json({
      shared,
      shares: base.stats.shares + sharedCountDelta,
    })
  } catch (e) {
    logApiError(e, { route: "/api/share" })
    return apiError("Share status failed", 500)
  }
}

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

    const res = await shareOnce({ videoId, userId })
    if (res.added) {
      await Promise.all([
        recordAnalyticsEvent({ type: "share", videoId }),
        recordShareSignal(userId, videoId, base.category),
      ])
    }
    return NextResponse.json({
      shared: res.shared,
      shares: base.stats.shares + res.sharedCountDelta,
    })
  } catch (e) {
    logApiError(e, { route: "/api/share" })
    return apiError("Share failed", 500)
  }
}

