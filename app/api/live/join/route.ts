import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { logInfo } from "@/lib/logger"
import { requireLiveId } from "@/lib/validate"
import { addViewer, getSession } from "@/lib/liveStore"
import { broadcastLiveEvent } from "@/lib/liveWsServer"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { liveId?: unknown }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    if (process.env.NODE_ENV === "development") {
      console.log("[api/live/join] session userId:", userId)
    }
    const liveId = requireLiveId(body.liveId)
    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })
    logInfo("live join", { category: "api", route: "/api/live/join", userId, liveId })

    const ok = await addViewer(liveId, userId)
    if (!ok) return NextResponse.json({ error: "Live session not found or ended" }, { status: 404 })

    const session = await getSession(liveId)
    if (session) {
      broadcastLiveEvent(liveId, { type: "viewer_count", count: session.viewerCount })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    logApiError(e, { route: "/api/live/join" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
