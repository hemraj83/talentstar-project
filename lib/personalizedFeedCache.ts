import type { TalentVideo } from "@/lib/types"

const TTL_MS = 30_000

type Entry = { expiresAt: number; videos: TalentVideo[] }
const cache = new Map<string, Entry>()

export function getPersonalizedFeedEntry(key: string): TalentVideo[] | null {
  const e = cache.get(key)
  if (!e || Date.now() >= e.expiresAt) {
    if (e) cache.delete(key)
    return null
  }
  return e.videos
}

export function setPersonalizedFeedEntry(key: string, videos: TalentVideo[]): void {
  if (cache.size > 200) cache.clear()
  cache.set(key, { expiresAt: Date.now() + TTL_MS, videos })
}

/** Call after any profile / taste event so the next feed request recalculates. */
export function invalidatePersonalizedFeedCache(userId: string): void {
  const suffix = `|${userId}`
  const toDelete: string[] = []
  for (const k of cache.keys()) {
    if (k.endsWith(suffix)) toDelete.push(k)
  }
  for (const k of toDelete) cache.delete(k)
}
