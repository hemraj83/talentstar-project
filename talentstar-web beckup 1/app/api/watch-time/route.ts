import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { addWatchTimeDelta } from "@/lib/engagementStore"
import { recordUserWatchSegment } from "@/lib/userTasteStore"
import { parseTalentCategory } from "@/lib/parseCategory"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as {
      videoId?: string
      seconds?: number
      category?: string
    }

    const videoId = body.videoId
    const seconds = typeof body.seconds === "number" ? body.seconds : null
    if (!videoId) return apiError("videoId is required")
    if (seconds == null) return apiError("seconds is required")

    const base = await getVideoByIdOrUpload(videoId)
    if (!base) return apiError("Video not found", 404)

    const safeSeconds = Math.max(0, Math.min(60 * 60 * 6, seconds)) // clamp to 6h per call
    const deltaWatchTimeSeconds = await addWatchTimeDelta(videoId, safeSeconds)

    const category =
      parseTalentCategory(body.category) ?? base.category
    if (safeSeconds > 0) {
      await recordUserWatchSegment(userId, videoId, category, safeSeconds)
    }

    return NextResponse.json({
      watchTimeSeconds: base.stats.watchTimeSeconds + deltaWatchTimeSeconds,
    })
  } catch (e) {
    logApiError(e, { route: "/api/watch-time" })
    return apiError("Watch time tracking failed", 500)
  }
}

