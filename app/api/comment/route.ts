// ⚠️ DEPRECATED API - replaced by /api/comments/*
import { NextResponse } from "next/server"
import type { Comment } from "@/data/comments"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { commentPostBodySchema } from "@/lib/schemas/apiJsonBodies"
import { creators } from "@/data/videos"
import { apiError, logApiError } from "@/lib/api"
import { isLikelySpamPattern, shouldAutoHideComment } from "@/lib/commentModeration"
import { recordSpamStrike } from "@/lib/trustScoreStore"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { addCommentToVideo, getCommentsForVideo } from "@/lib/commentsEngagement"
import { getPersistedCommentsCountByUserForVideo } from "@/lib/commentsEngagementStore"
import { consumeCommentPostRate } from "@/lib/commentRateLimiter"
import { recordAnalyticsEvent } from "@/lib/analyticsEventsStore"
import { notifyComment } from "@/lib/notificationTriggers"
import { distributeWithRevenueSplit } from "@/lib/wallet"
import { invalidateWalletCache } from "@/lib/walletCache"
import { recordProfileComment } from "@/lib/userProfile"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const videoId = searchParams.get("videoId")
    const sort = (searchParams.get("sort") ?? "newest") as "top" | "newest"
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)))
    const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10))

    if (!videoId) return apiError("videoId is required")

    const comments = await getCommentsForVideo(videoId, { sort, limit, offset })
    const topLevelCount = comments.filter((c) => !c.parentId).length
    const hasMore = topLevelCount >= limit
    return NextResponse.json({ comments, hasMore })
  } catch (e) {
    logApiError(e, { route: "/api/comment", message: "Fetch comments failed" })
    return apiError("Fetch comments failed", 500)
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth

    const parsed = await parseJsonBody(request, commentPostBodySchema)
    if (!parsed.ok) return parsed.response
    const body = parsed.data

    const videoId = body.videoId
    const message = body.message?.trim()
    const parentId = body.parentId ?? null
    const userId = auth.userId
    const idempotencyKey = String(body.idempotencyKey ?? "").trim()
    if (!idempotencyKey) return apiError("idempotencyKey is required", 400)

    const hit = getIdempotentResponse(userId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }

    if (!videoId) return apiError("videoId is required")
    if (!message) return apiError("message is required")
    if (message.length < 1 || message.length > 300) {
      return apiError("message must be between 1 and 300 characters", 400)
    }

    const rate = await consumeCommentPostRate({ userId, videoId })
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limited", retryAfterSeconds: rate.retryAfterSeconds },
        { status: 429 },
      )
    }

    if (isLikelySpamPattern(message)) {
      recordSpamStrike(userId, 1).catch(() => {})
    }

    const baseVideo = await getVideoByIdOrUpload(videoId)
    const enrichedCreators = await enrichCreatorsWithSettings(creators)
    const videoCreator = baseVideo
      ? enrichedCreators.find((c) => c.id === baseVideo.creatorId)
      : undefined
    const commentHidden = baseVideo
      ? shouldAutoHideComment(message, baseVideo.category, videoCreator)
      : false

    const userCommentCount = await getPersistedCommentsCountByUserForVideo(videoId, userId)
    const COMMENT_UNLOCK_COINS = 100

    if (userCommentCount >= 1 && baseVideo && baseVideo.creatorId !== "upload") {
      try {
        await distributeWithRevenueSplit(userId, baseVideo.creatorId, COMMENT_UNLOCK_COINS, {
          type: "comment_unlock",
          videoId,
        })
        invalidateWalletCache(userId)
        invalidateWalletCache(baseVideo.creatorId)
      } catch (e) {
        if (e instanceof Error && e.message === "INSUFFICIENT_BALANCE") {
          return NextResponse.json(
            { error: "Unlock comments with ⭐ 100 coins" },
            { status: 402 },
          )
        }
        throw e
      }
    }

    const comment: Comment = await addCommentToVideo({
      videoId,
      message,
      parentId,
      authorHandle: body.authorHandle ?? "you",
      authorName: body.authorName ?? "You",
      userId,
      hidden: commentHidden,
    })

    const videoForNotify = baseVideo ?? (await getVideoByIdOrUpload(videoId))
    await Promise.all([
      recordAnalyticsEvent({ type: "comment", videoId, t: Date.parse(comment.createdAtISO) }),
      videoForNotify && !commentHidden
        ? notifyComment({ creatorId: videoForNotify.creatorId, videoId, commenterUserId: userId })
        : Promise.resolve(),
      videoForNotify
        ? recordProfileComment(userId, videoForNotify.category)
        : Promise.resolve(),
    ])

    const payload = { comment, moderatedHidden: commentHidden }
    setIdempotentResponse(userId, idempotencyKey, 200, payload)
    return NextResponse.json(payload)
  } catch (e) {
    logApiError(e, { route: "/api/comment", message: "Add comment failed" })
    return apiError("Add comment failed", 500)
  }
}

