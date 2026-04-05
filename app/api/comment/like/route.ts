// ⚠️ DEPRECATED API - replaced by /api/comments/*
import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { commentLikePostBodySchema } from "@/lib/schemas/apiJsonBodies"
import { getCommentLikedState, toggleCommentLike } from "@/lib/commentLikesStore"
import { getCommentById } from "@/lib/commentsEngagementStore"
import { comments as seedComments } from "@/data/comments"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const commentId = searchParams.get("commentId")
    if (!commentId) return apiError("commentId required")

    const liked = await getCommentLikedState(commentId, userId)
    return NextResponse.json({ liked })
  } catch (e) {
    logApiError(e, { route: "/api/comment/like" })
    return apiError("Failed to get like state", 500)
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const parsed = await parseJsonBody(request, commentLikePostBodySchema)
    if (!parsed.ok) return parsed.response
    const commentId = parsed.data.commentId
    if (!commentId) return apiError("commentId required")

    const comment =
      seedComments.find((c) => c.id === commentId) ??
      (await getCommentById(commentId))
    if (!comment) return apiError("Comment not found", 404)

    const { liked, likesDelta } = await toggleCommentLike(commentId, userId)
    const totalLikes = comment.likes + likesDelta
    return NextResponse.json({ liked, totalLikes })
  } catch (e) {
    logApiError(e, { route: "/api/comment/like" })
    return apiError("Failed to toggle like", 500)
  }
}
