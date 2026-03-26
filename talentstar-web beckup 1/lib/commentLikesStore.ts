import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const COMMENT_LIKES_JSON = path.join(process.cwd(), "data", "comment-likes.json")

export type CommentLikesStore = {
  version: number
  comments: Record<string, { likedBy: Record<string, true> }>
}

let cache: CommentLikesStore | null = null

const DEFAULT_STORE: CommentLikesStore = { version: 1, comments: {} }

async function loadStore(): Promise<CommentLikesStore> {
  if (cache) return cache
  const parsed = await safeRead<CommentLikesStore>(COMMENT_LIKES_JSON, DEFAULT_STORE)
  if (parsed?.version === 1 && typeof parsed.comments === "object") {
    cache = parsed
    return parsed
  }
  cache = DEFAULT_STORE
  return cache
}

async function saveStore(store: CommentLikesStore): Promise<void> {
  await safeWrite(COMMENT_LIKES_JSON, store)
}

export async function getCommentLikesDelta(commentId: string): Promise<number> {
  const store = await loadStore()
  const c = store.comments[commentId]
  return c ? Object.keys(c.likedBy ?? {}).length : 0
}

export async function getCommentLikesDeltasMap(
  commentIds: string[],
): Promise<Record<string, number>> {
  const store = await loadStore()
  const map: Record<string, number> = {}
  for (const id of commentIds) {
    const c = store.comments[id]
    map[id] = c ? Object.keys(c.likedBy ?? {}).length : 0
  }
  return map
}

export async function getCommentLikedState(commentId: string, userId: string): Promise<boolean> {
  const store = await loadStore()
  return Boolean(store.comments[commentId]?.likedBy[userId])
}

export async function toggleCommentLike(
  commentId: string,
  userId: string,
): Promise<{ liked: boolean; likesDelta: number }> {
  const store = await loadStore()
  if (!store.comments[commentId]) {
    store.comments[commentId] = { likedBy: {} }
  }
  const c = store.comments[commentId]
  const wasLiked = Boolean(c.likedBy[userId])
  if (wasLiked) {
    delete c.likedBy[userId]
  } else {
    c.likedBy[userId] = true
  }
  await saveStore(store)
  return {
    liked: !wasLiked,
    likesDelta: Object.keys(c.likedBy).length,
  }
}
