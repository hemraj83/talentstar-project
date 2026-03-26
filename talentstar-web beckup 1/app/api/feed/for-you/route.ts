import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getFYPFeed } from "@/lib/fypEngine"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

const DEFAULT_LIMIT = 5
const MAX_LIMIT = 10

/**
 * TikTok-style For You Page feed.
 * GET /api/feed/for-you?offset=0&limit=5&exclude=id1,id2
 * Returns batch of 1-10 videos for vertical scroll.
 */
export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const offsetRaw = searchParams.get("offset")
    const limitRaw = searchParams.get("limit")
    const excludeRaw = searchParams.get("exclude")

    const offset = offsetRaw ? Number(offsetRaw) : 0
    const limit = limitRaw ? Math.min(MAX_LIMIT, Math.max(1, Number(limitRaw))) : DEFAULT_LIMIT
    const exclude = excludeRaw ? excludeRaw.split(",").map((s) => s.trim()).filter(Boolean) : []

    if (!Number.isFinite(offset) || offset < 0) return apiError("Invalid offset", 400)
    if (!Number.isFinite(limit) || limit < 1) return apiError("Invalid limit", 400)

    const { videos, hasMore } = await getFYPFeed(userId, offset, limit, exclude)

    return NextResponse.json({ videos, hasMore })
  } catch (e) {
    logApiError(e, { route: "/api/feed/for-you" })
    return apiError("For You feed failed", 500)
  }
}
