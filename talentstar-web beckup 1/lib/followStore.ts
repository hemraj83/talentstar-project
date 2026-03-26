import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const FOLLOW_JSON = path.join(process.cwd(), "data", "follows.json")

export type FollowStore = {
  version: number
  creators: Record<string, { followedBy: Record<string, true> }>
}

function emptyStore(): FollowStore {
  return { version: 1, creators: {} }
}

async function loadStore(): Promise<FollowStore> {
  const parsed = await safeRead<FollowStore>(FOLLOW_JSON, emptyStore())
  return parsed && parsed.version === 1 && typeof parsed.creators === "object" ? parsed : emptyStore()
}

async function saveStore(store: FollowStore): Promise<void> {
  await safeWrite(FOLLOW_JSON, store)
}

function getOrCreateCreator(store: FollowStore, creatorId: string) {
  if (!store.creators[creatorId]) {
    store.creators[creatorId] = { followedBy: {} }
  }
  return store.creators[creatorId]
}

export async function getFollowState(creatorId: string, userId: string): Promise<boolean> {
  const store = await loadStore()
  return Boolean(store.creators[creatorId]?.followedBy?.[userId])
}

export async function getFollowerDeltaCount(creatorId: string): Promise<number> {
  const store = await loadStore()
  return Object.keys(store.creators[creatorId]?.followedBy ?? {}).length
}

export async function followOnce({
  creatorId,
  userId,
}: {
  creatorId: string
  userId: string
}): Promise<{ following: boolean; added: boolean; followerDeltaCount: number }> {
  const store = await loadStore()
  const c = getOrCreateCreator(store, creatorId)
  const already = Boolean(c.followedBy[userId])
  if (!already) c.followedBy[userId] = true

  const following = Boolean(c.followedBy[userId])
  const followerDeltaCount = Object.keys(c.followedBy).length
  await saveStore(store)
  return { following, added: !already, followerDeltaCount }
}

export async function unfollowOnce({
  creatorId,
  userId,
}: {
  creatorId: string
  userId: string
}): Promise<{ following: boolean; followerDeltaCount: number }> {
  const store = await loadStore()
  const c = getOrCreateCreator(store, creatorId)
  delete c.followedBy[userId]

  const following = Boolean(c.followedBy[userId])
  const followerDeltaCount = Object.keys(c.followedBy).length
  await saveStore(store)
  return { following, followerDeltaCount }
}

/** Get list of userIds following this creator */
export async function getFollowers(creatorId: string): Promise<string[]> {
  const store = await loadStore()
  return Object.keys(store.creators[creatorId]?.followedBy ?? {})
}

/** Get list of creatorIds this user follows */
export async function getFollowing(userId: string): Promise<string[]> {
  const store = await loadStore()
  const out: string[] = []
  for (const creatorId of Object.keys(store.creators)) {
    if (store.creators[creatorId]?.followedBy[userId]) out.push(creatorId)
  }
  return out
}

export async function isFollowing(userId: string, creatorId: string): Promise<boolean> {
  return getFollowState(creatorId, userId)
}

export async function followUser(userId: string, creatorId: string): Promise<void> {
  await followOnce({ userId, creatorId })
}

export async function unfollowUser(userId: string, creatorId: string): Promise<void> {
  await unfollowOnce({ userId, creatorId })
}

