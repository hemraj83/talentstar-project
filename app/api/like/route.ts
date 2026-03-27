import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import {
  getLikedCountDelta,
  getLikedState,
  likeToggle,
} from "@/lib/engagementStore"
import { adjustCategoryAffinityForLike } from "@/lib/userTasteStore"
import { recordAnalyticsEvent } from "@/lib/analyticsEventsStore"
import { recordLikeSignal } from "@/lib/userSignals"
import { notifyLike } from "@/lib/notificationTriggers"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

type LikeAction = "like" | "unlike"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const videoId = searchParams.get("videoId")

    if (!videoId) return apiError("videoId is required")

    const base = await getVideoByIdOrUpload(videoId)
    if (!base) return apiError("Video not found", 404)

    const liked = await getLikedState(videoId, userId)
    const likedCountDelta = await getLikedCountDelta(videoId)

    return NextResponse.json({
      liked,
      likes: base.stats.likes + likedCountDelta,
    })
  } catch (e) {
    logApiError(e, { route: "/api/like", message: "Like status failed" })
    return apiError("Like status failed", 500)
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as {
      videoId?: string
      action?: LikeAction
    }

    const videoId = body.videoId
    const action = body.action

    if (!videoId) return apiError("videoId is required")
    if (action !== "like" && action !== "unlike") return apiError("action must be like/unlike")

    const base = await getVideoByIdOrUpload(videoId)
    if (!base) return apiError("Video not found", 404)

    const wasLiked = await getLikedState(videoId, userId)
    const res = await likeToggle({ videoId, userId, like: action === "like" })

    if (action === "like" && !wasLiked) {
      await Promise.all([
        adjustCategoryAffinityForLike(userId, base.category, 2),
        recordAnalyticsEvent({ type: "like", videoId }),
        recordLikeSignal(userId, videoId, base.category),
        notifyLike({ creatorId: base.creatorId, videoId, likerUserId: userId }),
      ])
    } else if (action === "unlike" && wasLiked) {
      await adjustCategoryAffinityForLike(userId, base.category, -2)
    }

    return NextResponse.json({
      liked: res.liked,
      likes: base.stats.likes + res.likedCountDelta,
    })
  } catch (e) {
    logApiError(e, { route: "/api/like", message: "Like toggle failed" })
    return apiError("Like toggle failed", 500)
  }
}

