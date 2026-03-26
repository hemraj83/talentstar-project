import { executeAtomicWalletTransaction } from "@/lib/db"
import { PLATFORM_USER_ID } from "@/lib/wallet"

/** Move coins from user → platform escrow (battle entry). */
export async function escrowBattleEntry(userId: string, amount: number): Promise<void> {
  if (amount <= 0) return
  await executeAtomicWalletTransaction(
    [
      { type: "deduct", userId, amount, bucket: "main" },
      { type: "credit", userId: PLATFORM_USER_ID, amount, bucket: "main" },
    ],
    [
      {
        fromUserId: userId,
        toUserId: PLATFORM_USER_ID,
        videoId: null,
        amount,
        type: "support",
        createdAt: new Date().toISOString(),
        debitBucket: "main",
        creditBucket: "main",
      },
    ],
  )
}

/** Pro 1v1: winner 70%, platform keeps 30% of pool (already on platform). */
export async function distributeProPool(winnerUserId: string, poolCoins: number): Promise<void> {
  if (poolCoins <= 0) return
  const w = Math.floor(poolCoins * 0.7)
  if (w <= 0) return
  await executeAtomicWalletTransaction(
    [
      { type: "deduct", userId: PLATFORM_USER_ID, amount: w, bucket: "main" },
      { type: "credit", userId: winnerUserId, amount: w, bucket: "main" },
    ],
    [
      {
        fromUserId: PLATFORM_USER_ID,
        toUserId: winnerUserId,
        videoId: null,
        amount: w,
        type: "platform_fee",
        createdAt: new Date().toISOString(),
        debitBucket: "main",
        creditBucket: "main",
      },
    ],
  )
}

/** Tournament 1v1: winner 60%, runner 30%, platform 10%. */
export async function distributeTournamentPool2(
  winnerUserId: string,
  runnerUserId: string,
  poolCoins: number,
): Promise<void> {
  if (poolCoins <= 0) return
  const w = Math.floor(poolCoins * 0.6)
  const r = Math.floor(poolCoins * 0.3)
  const ops: Parameters<typeof executeAtomicWalletTransaction>[0] = []
  const txs: Parameters<typeof executeAtomicWalletTransaction>[1] = []
  let deduct = 0
  if (w > 0) {
    ops.push({ type: "deduct", userId: PLATFORM_USER_ID, amount: w, bucket: "main" })
    ops.push({ type: "credit", userId: winnerUserId, amount: w, bucket: "main" })
    deduct += w
    txs.push({
      fromUserId: PLATFORM_USER_ID,
      toUserId: winnerUserId,
      videoId: null,
      amount: w,
      type: "platform_fee",
      createdAt: new Date().toISOString(),
      debitBucket: "main",
      creditBucket: "main",
    })
  }
  if (r > 0) {
    ops.push({ type: "deduct", userId: PLATFORM_USER_ID, amount: r, bucket: "main" })
    ops.push({ type: "credit", userId: runnerUserId, amount: r, bucket: "main" })
    deduct += r
    txs.push({
      fromUserId: PLATFORM_USER_ID,
      toUserId: runnerUserId,
      videoId: null,
      amount: r,
      type: "platform_fee",
      createdAt: new Date().toISOString(),
      debitBucket: "main",
      creditBucket: "main",
    })
  }
  if (ops.length === 0) return
  await executeAtomicWalletTransaction(ops, txs)
}

/** Small promotional payout for quick battle (from platform balance). */
export async function rewardQuickBattleWinner(winnerUserId: string, coins = 25): Promise<void> {
  if (coins <= 0) return
  await executeAtomicWalletTransaction(
    [
      { type: "deduct", userId: PLATFORM_USER_ID, amount: coins, bucket: "main" },
      { type: "credit", userId: winnerUserId, amount: coins, bucket: "main" },
    ],
    [
      {
        fromUserId: PLATFORM_USER_ID,
        toUserId: winnerUserId,
        videoId: null,
        amount: coins,
        type: "reward_ad",
        createdAt: new Date().toISOString(),
        debitBucket: "main",
        creditBucket: "main",
      },
    ],
  )
}
