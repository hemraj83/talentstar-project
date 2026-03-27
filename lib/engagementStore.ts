import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { invalidateAllFYPCache } from "@/lib/fypCache"
import { invalidateAllRecommendationCache } from "@/lib/recommendation"

const ENGAGEMENT_JSON = path.join(process.cwd(), "data", "engagement.json")

const ENGAGEMENT_CACHE_TTL_MS = 10_000

export type EngagementStoreVideo = {
  /** Delta views added on top of seed stats */
  deltaViews: number
  /** Users who have already counted as views (prevents refresh abuse) */
  viewedBy: Record<string, true>
  /** Delta watch time (seconds) added on top of seed stats */
  deltaWatchTimeSeconds: number
  /** Users who liked this video (prevents duplicate likes) */
  likedBy: Record<string, true>
  /** Users who shared this video (prevents duplicate shares / spam) */
  sharedBy: Record<string, true>
}

export type EngagementStore = {
  version: number
  videos: Record<string, EngagementStoreVideo>
}

let snapshotCache:
  | {
      expiresAt: number
      store: EngagementStore
    }
  | null = null

let snapshotInFlight: Promise<EngagementStore> | null = null

function emptyVideo(): EngagementStoreVideo {
  return { deltaViews: 0, viewedBy: {}, deltaWatchTimeSeconds: 0, likedBy: {}, sharedBy: {} }
}

const DEFAULT_STORE: EngagementStore = { version: 1, videos: {} }

async function loadStore(): Promise<EngagementStore> {
  const parsed = await safeRead<EngagementStore>(ENGAGEMENT_JSON, DEFAULT_STORE)
  return parsed && parsed.version === 1 && typeof parsed.videos === "object" ? parsed : DEFAULT_STORE
}

async function saveStore(store: EngagementStore): Promise<void> {
  await safeWrite(ENGAGEMENT_JSON, store)
  snapshotCache = null
  snapshotInFlight = null
  invalidateAllFYPCache()
  invalidateAllRecommendationCache()
}

async function getOrCreateVideo(store: EngagementStore, videoId: string): Promise<EngagementStoreVideo> {
  if (!store.videos[videoId]) {
    store.videos[videoId] = emptyVideo()
  } else {
    // Backfill older persisted data that may be missing new fields.
    const v = store.videos[videoId] as Partial<EngagementStoreVideo>
    ;(store.videos[videoId] as EngagementStoreVideo).deltaViews = Number.isFinite(v.deltaViews)
      ? (v.deltaViews as number)
      : 0
    ;(store.videos[videoId] as EngagementStoreVideo).viewedBy = v.viewedBy ?? {}
    ;(store.videos[videoId] as EngagementStoreVideo).deltaWatchTimeSeconds = Number.isFinite(
      v.deltaWatchTimeSeconds,
    )
      ? (v.deltaWatchTimeSeconds as number)
      : 0
    ;(store.videos[videoId] as EngagementStoreVideo).likedBy = v.likedBy ?? {}
    ;(store.videos[videoId] as EngagementStoreVideo).sharedBy = v.sharedBy ?? {}
  }
  return store.videos[videoId]
}

export async function getEngagementStoreSnapshot(): Promise<EngagementStore> {
  if (snapshotCache && Date.now() < snapshotCache.expiresAt) return snapshotCache.store
  if (snapshotInFlight) return snapshotInFlight

  snapshotInFlight = (async () => {
    const store = await loadStore()
    snapshotCache = { expiresAt: Date.now() + ENGAGEMENT_CACHE_TTL_MS, store }
    snapshotInFlight = null
    return store
  })()

  return snapshotInFlight
}

export async function getEngagementDeltas(videoId: string): Promise<EngagementStoreVideo> {
  const store = await loadStore()
  return store.videos[videoId] ?? emptyVideo()
}

export async function addViewDelta(videoId: string, delta = 1): Promise<number> {
  const store = await loadStore()
  const v = await getOrCreateVideo(store, videoId)
  v.deltaViews += delta
  await saveStore(store)
  return v.deltaViews
}

export async function viewOnce({
  videoId,
  userId,
}: {
  videoId: string
  userId: string
}): Promise<{ viewed: boolean; deltaViews: number; added: boolean }> {
  const store = await loadStore()
  const v = await getOrCreateVideo(store, videoId)

  const already = Boolean(v.viewedBy[userId])
  if (!already) {
    v.viewedBy[userId] = true
    v.deltaViews += 1
  }

  await saveStore(store)
  return { viewed: true, deltaViews: v.deltaViews, added: !already }
}

export async function getViewedState(videoId: string, userId: string): Promise<boolean> {
  const store = await loadStore()
  return Boolean(store.videos[videoId]?.viewedBy?.[userId])
}

export async function addWatchTimeDelta(videoId: string, seconds: number): Promise<number> {
  const store = await loadStore()
  const v = await getOrCreateVideo(store, videoId)
  const safe = Math.max(0, Math.floor(seconds))
  v.deltaWatchTimeSeconds += safe
  await saveStore(store)
  return v.deltaWatchTimeSeconds
}

export async function likeToggle({
  videoId,
  userId,
  like,
}: {
  videoId: string
  userId: string
  like: boolean
}): Promise<{ liked: boolean; likedCountDelta: number }> {
  const store = await loadStore()
  const v = await getOrCreateVideo(store, videoId)

  if (like) {
    v.likedBy[userId] = true
  } else {
    delete v.likedBy[userId]
  }

  const liked = Boolean(v.likedBy[userId])
  const likedCountDelta = Object.keys(v.likedBy).length
  await saveStore(store)
  return { liked, likedCountDelta }
}

export async function getLikedState(videoId: string, userId: string): Promise<boolean> {
  const store = await loadStore()
  return Boolean(store.videos[videoId]?.likedBy?.[userId])
}

export async function getLikedCountDelta(videoId: string): Promise<number> {
  const store = await loadStore()
  return Object.keys(store.videos[videoId]?.likedBy ?? {}).length
}

export async function getSharedState(videoId: string, userId: string): Promise<boolean> {
  const store = await loadStore()
  return Boolean(store.videos[videoId]?.sharedBy?.[userId])
}

export async function getSharedCountDelta(videoId: string): Promise<number> {
  const store = await loadStore()
  return Object.keys(store.videos[videoId]?.sharedBy ?? {}).length
}

/**
 * Share is idempotent per (videoId, userId).
 * If the user already shared, we don't increment again.
 */
export async function shareOnce({
  videoId,
  userId,
}: {
  videoId: string
  userId: string
}): Promise<{ shared: boolean; sharedCountDelta: number; added: boolean }> {
  const store = await loadStore()
  const v = await getOrCreateVideo(store, videoId)
  const already = Boolean(v.sharedBy[userId])
  v.sharedBy[userId] = true
  const sharedCountDelta = Object.keys(v.sharedBy).length
  await saveStore(store)
  return { shared: true, sharedCountDelta, added: !already }
}

