/**
 * Live list cache – invalidate on every liveStore write.
 */

type EnrichedSession = Record<string, unknown>

let cache: { expiresAt: number; data: EnrichedSession[] } | null = null

export function getLiveListCache(): { expiresAt: number; data: EnrichedSession[] } | null {
  return cache
}

export function setLiveListCache(data: EnrichedSession[], ttlMs: number): void {
  cache = { expiresAt: Date.now() + ttlMs, data }
}

export function invalidateLiveListCache(): void {
  cache = null
}
