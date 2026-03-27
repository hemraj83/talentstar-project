import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators } from "@/data/videos"
import {
  followOnce,
  getFollowerDeltaCount,
  getFollowState,
  unfollowOnce,
} from "@/lib/followStore"
import { notifyNewFollower } from "@/lib/notificationTriggers"
import { consumeFollowRate } from "@/lib/followRateLimiter"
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
    logApiError(e, { route: "/api/follow" })
    return apiError("Follow status failed", 500)
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as {
      creatorId?: string
      action?: "follow" | "unfollow"
    }
    const creatorId = String(body.creatorId ?? "").trim().slice(0, 64)
    const action = body.action

    if (!creatorId) return apiError("creatorId is required")
    if (action !== "follow" && action !== "unfollow") return apiError("action must be follow/unfollow")
    if (userId === creatorId) return apiError("Cannot follow yourself", 400)

    const rate = await consumeFollowRate(userId)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limited", retryAfterSeconds: rate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator) return apiError("Creator not found", 404)

    if (action === "follow") {
      const res = await followOnce({ creatorId, userId })
      const followerCount = creator.followers + res.followerDeltaCount
      if (res.added) {
        notifyNewFollower({ creatorId, followerUserId: userId }).catch(() => {})
      }
      return NextResponse.json({ following: res.following, followerCount, added: res.added })
    }

    const res = await unfollowOnce({ creatorId, userId })
    const followerCount = creator.followers + res.followerDeltaCount
    return NextResponse.json({ following: res.following, followerCount })
  } catch (e) {
    logApiError(e, { route: "/api/follow" })
    return apiError("Follow failed", 500)
  }
}

