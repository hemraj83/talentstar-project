import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireLiveId } from "@/lib/validate"
import { getSession } from "@/lib/liveStore"
import { creators } from "@/data/videos"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const liveId = requireLiveId(id)
    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })

    const session = await getSession(liveId)
    if (!session) return NextResponse.json({ error: "Live session not found" }, { status: 404 })

    const creator = creators.find((c) => c.id === session.creatorId)
    return NextResponse.json({
      session: {
        ...session,
        creatorHandle: creator?.handle,
        creatorDisplayName: creator?.displayName,
        creatorAvatar: creator?.avatarUrl,
      },
    })
  } catch (e) {
    logApiError(e, { route: "/api/live/[id]" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
