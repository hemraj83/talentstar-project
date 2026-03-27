/**
 * Aggregate incoming coins for a user (creator earnings) from transactions.
 */

import type { TransactionRecord } from "@/lib/db"

export type EarningsByType = Record<string, number>

export type EarningsDay = { date: string; coins: number }

const EARNING_TYPES = new Set([
  "support",
  "tip",
  "gift",
  "unlock",
  "comment_unlock",
  "dm_unlock",
  "brand_deal",
  "referral_bonus",
  "reward_ad",
])

export function aggregateEarnings(transactions: TransactionRecord[], userId: string) {
  const incoming = transactions.filter(
    (t) => t.toUserId === userId && t.amount > 0 && EARNING_TYPES.has(t.type),
  )

  let totalAllTime = 0
  for (const t of incoming) {
    totalAllTime += t.amount
  }

  const byType: EarningsByType = {}
  const dayMap = new Map<string, number>()
  const cutoff30 = Date.now() - 30 * 24 * 60 * 60 * 1000

  for (const t of incoming) {
    const at = new Date(t.createdAt).getTime()
    if (at < cutoff30) continue
    const type = t.type
    const amt = t.amount
    byType[type] = (byType[type] ?? 0) + amt
    const day = t.createdAt.slice(0, 10)
    dayMap.set(day, (dayMap.get(day) ?? 0) + amt)
  }

  const last30Days: EarningsDay[] = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, coins]) => ({ date, coins }))

  const totalLast30 = last30Days.reduce((s, d) => s + d.coins, 0)

  return {
    totalAllTime,
    totalLast30,
    byType,
    last30Days,
  }
}
