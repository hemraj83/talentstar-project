// ⚠️ DEPRECATED API - replaced by /api/comments/*
import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { commentPinPostBodySchema } from "@/lib/schemas/apiJsonBodies"
import { pinComment, unpinComment } from "@/lib/commentsEngagement"
import { getCommentById } from "@/lib/commentsEngagementStore"
import { comments as seedComments } from "@/data/comments"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const parsed = await parseJsonBody(request, commentPinPostBodySchema)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const videoId = body.videoId
    const commentId =
      body.commentId === null || body.commentId === undefined
        ? null
        : String(body.commentId).trim() || null

    if (!videoId) return apiError("videoId required")

    if (commentId) {
      const comment =
        seedComments.find((c) => c.id === commentId && c.videoId === videoId) ??
        (await getCommentById(commentId))
      if (!comment || comment.videoId !== videoId) {
        return apiError("Comment not found", 404)
      }
      await pinComment(videoId, commentId)
      return NextResponse.json({ pinned: true, commentId })
    } else {
      await unpinComment(videoId)
      return NextResponse.json({ pinned: false })
    }
  } catch (e) {
    logApiError(e, { route: "/api/comment/pin" })
    return apiError("Failed to pin comment", 500)
  }
}
