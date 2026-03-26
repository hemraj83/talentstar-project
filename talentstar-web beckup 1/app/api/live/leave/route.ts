import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireLiveId } from "@/lib/validate"
import { getSession, removeViewer } from "@/lib/liveStore"
import { broadcastLiveEvent } from "@/lib/liveWsServer"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { liveId?: unknown }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const liveId = requireLiveId(body.liveId)
    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })

    await removeViewer(liveId, userId)
    const session = await getSession(liveId)
    if (session) {
      broadcastLiveEvent(liveId, { type: "viewer_count", count: session.viewerCount })
    }
    return NextResponse.json({ success: true })
  } catch (e) {
    logApiError(e, { route: "/api/live/leave" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
