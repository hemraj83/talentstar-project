import path from "path"
import type { Comment } from "@/data/comments"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { invalidateAllFYPCache } from "@/lib/fypCache"
import { invalidateAllRecommendationCache } from "@/lib/recommendation"

const COMMENTS_JSON = path.join(process.cwd(), "data", "comments.persisted.json")

const COMMENTS_CACHE_TTL_MS = 15_000

let commentsCache:
  | {
      expiresAt: number
      list: Comment[]
    }
  | null = null

let commentsInFlight: Promise<Comment[]> | null = null

async function loadPersistedCommentsCached(): Promise<Comment[]> {
  if (commentsCache && Date.now() < commentsCache.expiresAt) return commentsCache.list
  if (commentsInFlight) return commentsInFlight

  commentsInFlight = (async () => {
    try {
      const parsed = await safeRead<Comment[]>(COMMENTS_JSON, [])
      const list = Array.isArray(parsed) ? parsed : []
      commentsCache = { expiresAt: Date.now() + COMMENTS_CACHE_TTL_MS, list }
      return list
    } finally {
      commentsInFlight = null
    }
  })()

  return commentsInFlight
}

async function savePersistedComments(list: Comment[]): Promise<void> {
  await safeWrite(COMMENTS_JSON, list)
  commentsCache = null
  invalidateAllFYPCache()
  invalidateAllRecommendationCache()
}

export async function getPersistedCommentsForVideo(videoId: string): Promise<Comment[]> {
  const list = await loadPersistedCommentsCached()
  return list.filter((c) => c.videoId === videoId)
}

export async function getPersistedCommentsCountForVideo(videoId: string): Promise<number> {
  const list = await loadPersistedCommentsCached()
  return list.filter((c) => c.videoId === videoId).length
}

/** Count comments by this user on this video (for comment unlock: first free, then 100 coins) */
export async function getPersistedCommentsCountByUserForVideo(
  videoId: string,
  userId: string,
): Promise<number> {
  const list = await loadPersistedCommentsCached()
  return list.filter((c) => c.videoId === videoId && c.userId === userId).length
}

export async function getPersistedCommentsCountsMapForVideoIds(
  videoIds: string[],
): Promise<Record<string, number>> {
  const uniqueIds = Array.from(new Set(videoIds)).filter(Boolean)
  const idSet = new Set(uniqueIds)
  const counts: Record<string, number> = {}
  for (const id of uniqueIds) counts[id] = 0

  const list = await loadPersistedCommentsCached()
  for (const c of list) {
    if (typeof c.videoId === "string" && idSet.has(c.videoId)) {
      counts[c.videoId] = (counts[c.videoId] ?? 0) + 1
    }
  }
  return counts
}

export async function addPersistedComment(comment: Comment): Promise<Comment> {
  const list = await loadPersistedCommentsCached()
  list.unshift(comment)
  await savePersistedComments(list)
  return comment
}

export async function updateComment(
  commentId: string,
  updates: Partial<Pick<Comment, "pinned">>,
): Promise<Comment | null> {
  const list = await loadPersistedCommentsCached()
  const idx = list.findIndex((c) => c.id === commentId)
  if (idx < 0) return null
  list[idx] = { ...list[idx], ...updates }
  await savePersistedComments(list)
  return list[idx]
}

export async function getCommentById(commentId: string): Promise<Comment | null> {
  const list = await loadPersistedCommentsCached()
  return list.find((c) => c.id === commentId) ?? null
}

/** Unpin all other comments for this video when pinning one. */
export async function setPinnedComment(videoId: string, commentId: string | null): Promise<void> {
  const list = await loadPersistedCommentsCached()
  let changed = false
  for (let i = 0; i < list.length; i++) {
    if (list[i].videoId !== videoId) continue
    const shouldPin = list[i].id === commentId
    if (list[i].pinned !== shouldPin) {
      list[i] = { ...list[i], pinned: shouldPin }
      changed = true
    }
  }
  if (changed) {
    await savePersistedComments(list)
  }
}

