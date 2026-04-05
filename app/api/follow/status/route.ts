// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators } from "@/data/videos"
import { getFollowerDeltaCount, getFollowState } from "@/lib/followStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const creatorId = searchParams.get("creatorId")

    if (!creatorId) return apiError("creatorId is required")

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator) return apiError("Creator not found", 404)

    const followerDeltaCount = await getFollowerDeltaCount(creatorId)
    const followerCount = creator.followers + followerDeltaCount

    const following = await getFollowState(creatorId, userId)
    return NextResponse.json({ following, followerCount })
  } catch (e) {
    logApiError(e, { route: "/api/follow/status" })
    return apiError("Follow status failed", 500)
  }
}
