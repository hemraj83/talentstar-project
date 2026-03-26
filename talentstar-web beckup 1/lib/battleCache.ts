import type { ArenaBattle } from "@/lib/battleTypes"

const TTL_MS = 15_000

let cache: { expiresAt: number; data: ArenaBattle[] } | null = null

export function getBattleActiveCache(): { expiresAt: number; data: ArenaBattle[] } | null {
  return cache
}

export function setBattleActiveCache(data: ArenaBattle[], ttlMs = TTL_MS): void {
  cache = { expiresAt: Date.now() + ttlMs, data }
}

export function invalidateBattleCache(): void {
  cache = null
}
