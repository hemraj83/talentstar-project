import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { recordNotInterestedSignal } from "@/lib/userSignals"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as { videoId?: string }
    const videoId = typeof body.videoId === "string" ? body.videoId.trim() : ""
    if (!videoId) {
      return apiError("videoId is required", 400)
    }

    await recordNotInterestedSignal(userId, videoId)
    return NextResponse.json({ ok: true })
  } catch (e) {
    logApiError(e, { route: "/api/feed/not-interested" })
    return apiError("Could not save preference", 500)
  }
}
