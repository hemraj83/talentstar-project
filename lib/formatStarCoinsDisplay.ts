/**
 * Client-safe Star Coin count formatting (Indian digit grouping, no currency symbol).
 */

export function formatStarCoinCountEnIn(coins: number): string {
  const n = Math.floor(
    typeof coins === "number" && Number.isFinite(coins) ? Math.max(0, Math.min(coins, 1e15)) : 0,
  )
  try {
    return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n)
  } catch {
    return String(n)
  }
}
