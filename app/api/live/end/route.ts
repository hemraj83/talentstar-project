import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireLiveId } from "@/lib/validate"
import { endSession } from "@/lib/liveStore"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { liveId?: unknown }
    const liveId = requireLiveId(body.liveId)
    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })

    const session = await endSession(liveId)
    if (!session) return NextResponse.json({ error: "Live session not found" }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (e) {
    logApiError(e, { route: "/api/live/end" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
