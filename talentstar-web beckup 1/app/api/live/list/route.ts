import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { listActiveSessions } from "@/lib/liveStore"
import { creators } from "@/data/videos"
import {
  getLiveListCache,
  setLiveListCache,
  invalidateLiveListCache,
} from "@/lib/liveListCache"

export { invalidateLiveListCache }

const CACHE_TTL_MS = 5000

export async function GET() {
  try {
    const cached = getLiveListCache()
    if (cached && Date.now() < cached.expiresAt) {
      return NextResponse.json({ sessions: cached.data })
    }

    const sessions = await listActiveSessions()
    const enriched = sessions.map((s) => {
      const creator = creators.find((c) => c.id === s.creatorId)
      return {
        ...s,
        creatorHandle: creator?.handle,
        creatorDisplayName: creator?.displayName,
        creatorAvatar: creator?.avatarUrl,
      }
    })

    setLiveListCache(enriched, CACHE_TTL_MS)

    return NextResponse.json({ sessions: enriched })
  } catch (e) {
    logApiError(e, { route: "/api/live/list" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
