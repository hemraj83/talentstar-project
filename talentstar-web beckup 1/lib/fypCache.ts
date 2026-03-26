import type { TalentVideo } from "@/lib/types"

type CacheEntry = { expiresAt: number; videos: TalentVideo[] }
const cache = new Map<string, CacheEntry>()

export function getFYPCache(key: string): CacheEntry | undefined {
  return cache.get(key)
}

export function setFYPCache(key: string, entry: CacheEntry): void {
  cache.set(key, entry)
  if (cache.size > 100) {
    const now = Date.now()
    for (const [k, v] of cache) {
      if (v.expiresAt < now) cache.delete(k)
    }
  }
}

/** Invalidate all cache entries for a user (real-time feedback) */
export function invalidateFYPCache(userId: string): void {
  const toDelete: string[] = []
  for (const key of cache.keys()) {
    if (key.startsWith(`${userId}|`)) toDelete.push(key)
  }
  for (const k of toDelete) cache.delete(k)
}

/** Invalidate entire feed cache (e.g. when engagement changes) */
export function invalidateAllFYPCache(): void {
  cache.clear()
}
