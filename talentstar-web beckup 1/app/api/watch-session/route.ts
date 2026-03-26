import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { recordWatchSession } from "@/lib/watchHistory"
import { recordWatchSignal } from "@/lib/userSignals"
import { recordProfileSkip } from "@/lib/userProfile"
import { parseTalentCategory } from "@/lib/parseCategory"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

/**
 * Record end of watch session for behavior-driven recommendations.
 * Computes completed (>80%) and skipped (<5s).
 */
export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as {
      videoId?: string
      duration?: number
      watchTimeSeconds?: number
      category?: string
    }

    const videoId = body.videoId
    const duration = typeof body.duration === "number" ? body.duration : 0
    const watchTimeSeconds = typeof body.watchTimeSeconds === "number" ? body.watchTimeSeconds : 0

    if (!videoId) return apiError("videoId is required")

    const base = await getVideoByIdOrUpload(videoId)
    if (!base) return apiError("Video not found", 404)

    const category = parseTalentCategory(body.category) ?? base.category
    const durationSec = duration > 0 ? duration : base.durationSeconds

    const safeWatch = Math.max(0, Math.min(60 * 60 * 6, watchTimeSeconds))
    const skipped = safeWatch < 5
    await Promise.all([
      recordWatchSession(userId, videoId, category, durationSec, safeWatch),
      recordWatchSignal(userId, videoId, category, durationSec, safeWatch),
      skipped ? recordProfileSkip(userId, category, videoId) : Promise.resolve(),
    ])

    return NextResponse.json({ ok: true })
  } catch (e) {
    logApiError(e, { route: "/api/watch-session" })
    return apiError("Watch session recording failed", 500)
  }
}
