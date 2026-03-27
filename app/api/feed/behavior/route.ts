import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { recordFeedScrollBehavior } from "@/lib/userSignals"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as { scrollDepth?: number }
    const depth =
      typeof body.scrollDepth === "number" && Number.isFinite(body.scrollDepth)
        ? body.scrollDepth
        : 0

    await recordFeedScrollBehavior(userId, depth)
    return NextResponse.json({ ok: true })
  } catch (e) {
    logApiError(e, { route: "/api/feed/behavior" })
    return apiError("Could not record behavior", 500)
  }
}
