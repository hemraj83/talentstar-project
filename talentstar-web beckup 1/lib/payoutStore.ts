/**
 * Payout requests — data/payouts.json
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { deductFromEarning, refundEarning } from "@/lib/wallet"
import { invalidateWalletCache } from "@/lib/walletCache"
import { PAYOUT_MIN_AMOUNT } from "@/lib/payoutConstants"
import { recordPayoutLedger } from "@/lib/financialLedger"

const DATA_DIR = path.join(process.cwd(), "data")
const PAYOUTS_JSON = path.join(DATA_DIR, "payouts.json")

export type PayoutStatus = "pending" | "approved" | "paid"

export type PayoutRecord = {
  id: string
  userId: string
  amount: number
  status: PayoutStatus
  createdAt: string
}

type PayoutsFile = PayoutRecord[]

let queue: Promise<void> = Promise.resolve()

async function withPayoutLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = queue
  let resolveNext!: () => void
  const next = new Promise<void>((r) => {
    resolveNext = r
  })
  queue = prev.then(() => next)
  await prev
  try {
    return await fn()
  } finally {
    resolveNext()
  }
}

async function loadAll(): Promise<PayoutsFile> {
  const parsed = await safeRead<PayoutsFile>(PAYOUTS_JSON, [])
  return Array.isArray(parsed) ? parsed : []
}

async function saveAll(list: PayoutsFile): Promise<void> {
  await safeWrite(PAYOUTS_JSON, list)
}

function newId(): string {
  return `po_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export async function getPayoutById(id: string): Promise<PayoutRecord | null> {
  return withPayoutLock(async () => {
    const list = await loadAll()
    return list.find((p) => p.id === id) ?? null
  })
}

export async function listPayoutsForUser(userId: string): Promise<PayoutRecord[]> {
  return withPayoutLock(async () => {
    const list = await loadAll()
    return list.filter((p) => p.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  })
}

export async function listPayouts(options?: {
  status?: PayoutStatus
}): Promise<PayoutRecord[]> {
  return withPayoutLock(async () => {
    let list = await loadAll()
    if (options?.status) {
      list = list.filter((p) => p.status === options.status)
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  })
}

export async function hasPendingPayout(userId: string): Promise<boolean> {
  return withPayoutLock(async () => {
    const list = await loadAll()
    return list.some((p) => p.userId === userId && p.status === "pending")
  })
}

/**
 * Create payout: validates threshold, deducts earning, persists record.
 */
export async function createPayoutRequest(
  userId: string,
  amount: number,
): Promise<PayoutRecord> {
  if (!userId || amount <= 0) {
    throw new Error("INVALID_PAYOUT_REQUEST")
  }
  const n = Math.floor(amount)
  if (n < PAYOUT_MIN_AMOUNT) {
    throw new Error("BELOW_MINIMUM")
  }

  return withPayoutLock(async () => {
    const list = await loadAll()
    if (list.some((p) => p.userId === userId && p.status === "pending")) {
      throw new Error("PENDING_EXISTS")
    }

    try {
      await deductFromEarning(userId, n)
    } catch (e) {
      if (e instanceof Error && e.message === "INSUFFICIENT_EARNING") {
        throw new Error("INSUFFICIENT_EARNING")
      }
      throw e
    }

    const record: PayoutRecord = {
      id: newId(),
      userId,
      amount: n,
      status: "pending",
      createdAt: new Date().toISOString(),
    }

    try {
      list.unshift(record)
      await saveAll(list)
    } catch (e) {
      await refundEarning(userId, n).catch(() => {})
      invalidateWalletCache(userId)
      throw e
    }

    invalidateWalletCache(userId)
    await recordPayoutLedger(userId, n).catch(() => {})
    return record
  })
}

export async function approvePayout(payoutId: string): Promise<PayoutRecord | null> {
  return withPayoutLock(async () => {
    const list = await loadAll()
    const idx = list.findIndex((p) => p.id === payoutId)
    if (idx < 0) return null
    const p = list[idx]
    if (p.status !== "pending") return null
    const next: PayoutRecord = { ...p, status: "approved" }
    list[idx] = next
    await saveAll(list)
    return next
  })
}

export async function markPayoutPaid(payoutId: string): Promise<PayoutRecord | null> {
  return withPayoutLock(async () => {
    const list = await loadAll()
    const idx = list.findIndex((p) => p.id === payoutId)
    if (idx < 0) return null
    const p = list[idx]
    if (p.status !== "approved") return null
    const next: PayoutRecord = { ...p, status: "paid" }
    list[idx] = next
    await saveAll(list)
    return next
  })
}
