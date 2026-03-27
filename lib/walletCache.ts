/**
 * In-memory wallet snapshot cache (10s TTL).
 * Invalidated on purchase/transfer.
 */

import type { WalletBalances } from "@/lib/walletBalances"

const CACHE_SEC = 10

type WalletCacheEntry = {
  balance: number
  balances: WalletBalances
  at: number
}

const cache = new Map<string, WalletCacheEntry>()

export function getCachedWallet(userId: string): WalletCacheEntry | null {
  const entry = cache.get(userId)
  if (!entry) return null
  if (Date.now() - entry.at > CACHE_SEC * 1000) {
    cache.delete(userId)
    return null
  }
  return entry
}

export function setCachedWallet(
  userId: string,
  data: { balance: number; balances: WalletBalances },
): void {
  cache.set(userId, { ...data, at: Date.now() })
}

export function invalidateWalletCache(userId: string): void {
  cache.delete(userId)
}
