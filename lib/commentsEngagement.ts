import type { TalentVideo } from "@/lib/types"
import type { Comment } from "@/data/comments"
import { comments as seedComments } from "@/data/comments"
import {
  addPersistedComment,
  getPersistedCommentsForVideo,
  getPersistedCommentsCountForVideo,
  setPinnedComment,
} from "@/lib/commentsEngagementStore"
import { getCommentLikesDeltasMap } from "@/lib/commentLikesStore"
import { getPinnedCommentId, setPinnedCommentId } from "@/lib/pinnedCommentsStore"

export type CommentSort = "top" | "newest"

export type GetCommentsOptions = {
  sort?: CommentSort
  limit?: number
  offset?: number
}

export async function getCommentsForVideo(
  videoId: string,
  options?: GetCommentsOptions,
): Promise<Comment[]> {
  const persisted = await getPersistedCommentsForVideo(videoId)
  const seed = seedComments.filter((c) => c.videoId === videoId)
  const all = [...seed, ...persisted]

  const visibleRaw = all.filter((c) => !c.hidden)
  const visibleIds = new Set(visibleRaw.map((c) => c.id))
  const threadSafe = visibleRaw.filter((c) => !c.parentId || visibleIds.has(c.parentId))

  const commentIds = threadSafe.map((c) => c.id)
  const [likesDeltas, pinnedId] = await Promise.all([
    getCommentLikesDeltasMap(commentIds),
    getPinnedCommentId(videoId),
  ])

  const withLikes: Comment[] = threadSafe.map((c) => ({
      ...c,
      likes: c.likes + (likesDeltas[c.id] ?? 0),
      pinned: c.id === pinnedId || c.pinned,
    }))

  const sort = options?.sort ?? "newest"
  const limit = options?.limit ?? 50
  const offset = options?.offset ?? 0

  const topLevel = withLikes.filter((c) => !c.parentId)
  const pinned = topLevel.find((c) => c.pinned)
  const rest = topLevel.filter((c) => !c.pinned)

  if (sort === "top") {
    rest.sort((a, b) => b.likes - a.likes)
  } else {
    rest.sort((a, b) => Date.parse(b.createdAtISO) - Date.parse(a.createdAtISO))
  }

  const ordered = pinned ? [pinned, ...rest] : rest
  const page = ordered.slice(offset, offset + limit)

  const pageIds = new Set(page.map((c) => c.id))
  const replies = withLikes.filter((c) => c.parentId && pageIds.has(c.parentId))

  return [...page, ...replies]
}

/** Get all comments for video (no pagination) - for initial load with full thread structure */
export async function getAllCommentsForVideo(videoId: string): Promise<Comment[]> {
  return getCommentsForVideo(videoId, { limit: 500, offset: 0 })
}

export async function getCommentsCountForVideo(videoId: string): Promise<number> {
  const seedCount = seedComments.filter((c) => c.videoId === videoId).length
  const persistedCount = await getPersistedCommentsCountForVideo(videoId)
  return seedCount + persistedCount
}

export async function addCommentToVideo({
  videoId,
  message,
  parentId,
  userId,
  authorHandle = "you",
  authorName = "You",
  hidden,
}: {
  videoId: string
  message: string
  parentId?: string | null
  userId?: string | null
  authorHandle?: string
  authorName?: string
  hidden?: boolean
}): Promise<Comment> {
  const now = new Date().toISOString()
  const next: Comment = {
    id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    videoId,
    authorHandle,
    authorName,
    message,
    createdAtISO: now,
    likes: 0,
    parentId: parentId ?? null,
    userId: userId ?? null,
    hidden: hidden === true ? true : undefined,
  }
  return addPersistedComment(next)
}

export async function pinComment(
  videoId: string,
  commentId: string,
  _creatorId?: string,
): Promise<boolean> {
  await setPinnedCommentId(videoId, commentId)
  await setPinnedComment(videoId, commentId)
  return true
}

export async function unpinComment(videoId: string): Promise<boolean> {
  await setPinnedCommentId(videoId, null)
  await setPinnedComment(videoId, null)
  return true
}

export function applyCommentsDeltaToVideo(video: TalentVideo, persistedCommentsCountDelta: number): TalentVideo {
  // Assumes the seed stats.comments already represent seed comment count.
  // This function lets us keep the video.stats.comments consistent with persisted additions.
  return {
    ...video,
    stats: {
      ...video.stats,
      comments: video.stats.comments + persistedCommentsCountDelta,
    },
  }
}

