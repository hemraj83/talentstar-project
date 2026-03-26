import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const PINNED_JSON = path.join(process.cwd(), "data", "pinned-comments.json")

type Store = { version: number; byVideo: Record<string, string> }

let cache: Store | null = null

const DEFAULT_STORE: Store = { version: 1, byVideo: {} }

async function load(): Promise<Store> {
  if (cache) return cache
  const parsed = await safeRead<Store>(PINNED_JSON, DEFAULT_STORE)
  if (parsed?.version === 1 && typeof parsed.byVideo === "object") {
    cache = parsed
    return parsed
  }
  cache = DEFAULT_STORE
  return cache
}

async function save(store: Store): Promise<void> {
  await safeWrite(PINNED_JSON, store)
  cache = store
}

export async function getPinnedCommentId(videoId: string): Promise<string | null> {
  const store = await load()
  return store.byVideo[videoId] ?? null
}

export async function setPinnedCommentId(videoId: string, commentId: string | null): Promise<void> {
  const store = await load()
  if (commentId) {
    store.byVideo[videoId] = commentId
  } else {
    delete store.byVideo[videoId]
  }
  await save(store)
}
