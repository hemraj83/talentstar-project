/**
 * Star Coin Transactions – create and query transactions.
 */

import {
  createTransaction as dbCreateTransaction,
  getTransactions as dbGetTransactions,
  getVideoTransactions as dbGetVideoTransactions,
  type TransactionRecord,
} from "./db"

export type { TransactionRecord }

export type TransactionType = "support" | "tip" | "unlock" | "purchase"

/** Create a transaction (used by wallet.transferCoins; purchase flow uses addCoins + this) */
export async function createTransaction(data: Omit<TransactionRecord, "id">): Promise<TransactionRecord> {
  return dbCreateTransaction(data)
}

/** Get transactions for a user (as sender or receiver) */
export async function getUserTransactions(
  userId: string,
  options?: { limit?: number; offset?: number },
): Promise<TransactionRecord[]> {
  return dbGetTransactions(userId, options)
}

/** Get transactions for a video */
export async function getVideoTransactions(
  videoId: string,
  options?: { limit?: number },
): Promise<TransactionRecord[]> {
  return dbGetVideoTransactions(videoId, options)
}
