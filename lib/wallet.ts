/**
 * Star Coin Wallet – business logic for balance, add, deduct, transfer.
 * Uses db.ts for storage; enforces no negative balance and atomic operations.
 *
 * Balances (never mixed on ledger):
 * - main: spendable (purchases, tips paid, ads)
 * - earning: creator / brand income after hold (available)
 * - referral: referral share
 * - locked: new creator income (7-day hold before release to earning)
 */

import type { WalletBalanceKey, WalletBalances } from "./walletBalances"
import {
  getWallet,
  mutateWalletAtomic,
  executeAtomicWalletTransaction,
  type WalletRecord,
  type WalletOp,
} from "./db"
import { getRevenueSplit } from "./revenueSplit"
import { getReferrer } from "./referralStore"
import { getUserType } from "./userProfileStore"
import { recordRevenueSplitLedger } from "./financialLedger"

export type { WalletRecord, WalletBalanceKey, WalletBalances }

export const PLATFORM_USER_ID = "platform"

/** Spendable balance (main pool). */
export async function getBalance(userId: string): Promise<number> {
  const w = await getWallet(userId)
  return w.balances.main
}

export async function getWalletBalances(userId: string): Promise<WalletBalances> {
  const w = await getWallet(userId)
  return { ...w.balances }
}

/** Add coins into a balance (default: main — purchases, upgrades, ad rewards). */
export async function addCoins(
  userId: string,
  amount: number,
  opts?: { bucket?: WalletBalanceKey },
): Promise<number> {
  if (amount <= 0) return (await getWallet(userId)).balances.main
  const bucket: WalletBalanceKey = opts?.bucket ?? "main"
  const updated = await mutateWalletAtomic(userId, (w) => ({
    ...w,
    balances: { ...w.balances, [bucket]: w.balances[bucket] + amount },
    totalEarned: w.totalEarned + amount,
  }))
  return updated.balances.main
}

/** Deduct from main only. Fails if insufficient. */
export async function deductCoins(
  userId: string,
  amount: number,
): Promise<number> {
  if (amount <= 0) return (await getWallet(userId)).balances.main
  const updated = await mutateWalletAtomic(userId, (w) => {
    if (w.balances.main < amount) throw new Error("INSUFFICIENT_BALANCE")
    return {
      ...w,
      balances: { ...w.balances, main: w.balances.main - amount },
      totalSpent: w.totalSpent + amount,
    }
  })
  return updated.balances.main
}

/** Deduct from earning (payout request). Does not affect totalSpent. */
export async function deductFromEarning(userId: string, amount: number): Promise<void> {
  if (amount <= 0) return
  await mutateWalletAtomic(userId, (w) => {
    if (w.balances.earning < amount) throw new Error("INSUFFICIENT_EARNING")
    return {
      ...w,
      balances: { ...w.balances, earning: w.balances.earning - amount },
    }
  })
}

/**
 * Restore earning after a failed payout write (internal).
 * Does not change totalEarned — only reverses a prior deductFromEarning.
 */
export async function refundEarning(userId: string, amount: number): Promise<void> {
  if (amount <= 0) return
  await mutateWalletAtomic(userId, (w) => ({
    ...w,
    balances: { ...w.balances, earning: w.balances.earning + amount },
  }))
}

/** Transfer: deduct sender main → credit receiver main (peer / simple support). */
export async function transferCoins(
  fromUserId: string,
  toUserId: string,
  amount: number,
  opts: {
    type: "support" | "tip" | "unlock" | "comment_unlock" | "dm_unlock"
    videoId?: string | null
  },
): Promise<{ success: boolean; newBalance: number }> {
  if (amount <= 0) throw new Error("INVALID_AMOUNT")
  if (fromUserId === toUserId) throw new Error("SELF_TRANSFER")

  await executeAtomicWalletTransaction(
    [
      { type: "deduct", userId: fromUserId, amount, bucket: "main" },
      { type: "credit", userId: toUserId, amount, bucket: "main" },
    ],
    [
      {
        fromUserId,
        toUserId,
        videoId: opts.videoId ?? null,
        amount,
        type: opts.type,
        createdAt: new Date().toISOString(),
        debitBucket: "main",
        creditBucket: "main",
      },
    ],
  )

  const updated = await getWallet(fromUserId)
  return { success: true, newBalance: updated.balances.main }
}

/**
 * Distribute with revenue split. Flow:
 * 1. Get referrer 2. Get split 3. Deduct full amount from payer main
 * 4. Credit creator locked (hold), referrer referral, platform main
 */
export async function distributeWithRevenueSplit(
  fromUserId: string,
  toCreatorId: string,
  amount: number,
  opts: {
    type: "tip" | "gift" | "unlock" | "support" | "comment_unlock" | "dm_unlock"
    videoId?: string | null
    isAcademy?: boolean
  },
): Promise<{ success: boolean; newBalance: number; split: { creatorAmount: number; referrerAmount: number; platformAmount: number } }> {
  if (amount <= 0) throw new Error("INVALID_AMOUNT")
  if (fromUserId === toCreatorId) throw new Error("SELF_TRANSFER")

  const referrerId = await getReferrer(fromUserId)
  const hasReferral = Boolean(
    referrerId &&
    referrerId !== fromUserId &&
    referrerId !== toCreatorId,
  )

  const split = getRevenueSplit({ amount, hasReferral, isAcademy: opts.isAcademy ?? false })

  const ops: WalletOp[] = [
    { type: "deduct", userId: fromUserId, amount, bucket: "main" },
    {
      type: "credit",
      userId: toCreatorId,
      amount: split.creatorAmount,
      bucket: "locked",
    },
  ]

  const referrerCanEarn = referrerId ? (await getUserType(referrerId)) !== "free" : false
  const platformGetsReferrerShare = split.referrerAmount > 0 && referrerId && !referrerCanEarn
  const platformTotal =
    split.platformAmount + (platformGetsReferrerShare ? split.referrerAmount : 0)

  if (split.referrerAmount > 0 && referrerId && referrerCanEarn) {
    ops.push({
      type: "credit",
      userId: referrerId,
      amount: split.referrerAmount,
      bucket: "referral",
    })
  }

  if (platformTotal > 0) {
    ops.push({
      type: "credit",
      userId: PLATFORM_USER_ID,
      amount: platformTotal,
      bucket: "main",
    })
  }

  const transactions: Array<{
    fromUserId: string
    toUserId: string
    videoId: string | null
    amount: number
    type: "support" | "tip" | "gift" | "unlock" | "comment_unlock" | "dm_unlock" | "referral_bonus"
    createdAt: string
    split?: { creator: number; referrer: number; platform: number }
    debitBucket?: WalletBalanceKey
    creditBucket?: WalletBalanceKey
  }> = [
    {
      fromUserId,
      toUserId: toCreatorId,
      videoId: opts.videoId ?? null,
      amount,
      type: opts.type,
      createdAt: new Date().toISOString(),
      split: {
        creator: split.creatorAmount,
        referrer: split.referrerAmount,
        platform: split.platformAmount,
      },
      debitBucket: "main",
    },
  ]

  if (split.referrerAmount > 0 && referrerId && referrerCanEarn) {
    transactions.push({
      fromUserId: PLATFORM_USER_ID,
      toUserId: referrerId,
      videoId: opts.videoId ?? null,
      amount: split.referrerAmount,
      type: "referral_bonus",
      createdAt: new Date().toISOString(),
      creditBucket: "referral",
    })
  }

  await executeAtomicWalletTransaction(ops, transactions)

  await recordRevenueSplitLedger({
    creatorId: toCreatorId,
    creatorAmount: split.creatorAmount,
    referrerId: referrerCanEarn && referrerId ? referrerId : null,
    referrerAmount: referrerCanEarn ? split.referrerAmount : 0,
    platformAmount: platformTotal,
  }).catch(() => {})

  const updated = await getWallet(fromUserId)
  return { success: true, newBalance: updated.balances.main, split }
}

/** Alias for distributeWithRevenueSplit with type "tip". Kept for backward compat. */
export async function distributeTip(
  fromUserId: string,
  toCreatorId: string,
  amount: number,
  opts: {
    hasReferral?: boolean
    referrerId?: string | null
    videoId?: string | null
    creatorShare?: number
    referrerShare?: number
    platformShare?: number
    isAcademy?: boolean
  },
): Promise<{ success: boolean; newBalance: number }> {
  return distributeWithRevenueSplit(fromUserId, toCreatorId, amount, {
    type: "tip",
    videoId: opts.videoId ?? null,
    isAcademy: opts.isAcademy ?? false,
  })
}
