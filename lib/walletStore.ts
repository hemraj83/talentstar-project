import type { WalletBalanceKey, WalletBalances } from "@/lib/walletBalances"

export type WalletRecord = {
  userId: string
  balances: WalletBalances
  totalSpent: number
  totalEarned: number
  /** @deprecated Migrated into balances.main; stripped on save */
  balance?: number
}

export type TransactionSplit = {
  creator: number
  referrer: number
  platform: number
}

export type TransactionRecord = {
  id: string
  fromUserId: string
  toUserId: string
  videoId: string | null
  amount: number
  type:
    | "support"
    | "tip"
    | "gift"
    | "unlock"
    | "purchase"
    | "comment_unlock"
    | "dm_unlock"
    | "reward_ad"
    | "brand_deal"
    | "referral_bonus"
    | "platform_fee"
    | "plan_purchase"
    | "tip_streak_bonus"
  createdAt: string
  split?: TransactionSplit
  debitBucket?: WalletBalanceKey
  creditBucket?: WalletBalanceKey
  lockedReleasedToEarning?: boolean
}

export type WalletOp =
  | { type: "deduct"; userId: string; amount: number; bucket: "main" }
  | { type: "credit"; userId: string; amount: number; bucket: WalletBalanceKey }
  | { type: "unlockEarning"; userId: string; amount: number }

export type WalletTransactionBatch = {
  ops: WalletOp[]
  transactions: Array<Omit<TransactionRecord, "id">>
}

export type WalletTransactionFilters = {
  userId?: string
  toUserId?: string
  videoId?: string
  type?: TransactionRecord["type"]
  createdAtStartsWith?: string
  limit?: number
  offset?: number
}

export type ReleaseLockedFundsResult = {
  releasedCoins: number
  transactionCount: number
  usersAffected: string[]
}

export interface WalletStore {
  getWallet(userId: string): Promise<WalletRecord>
  updateWallet(userId: string, data: Partial<Omit<WalletRecord, "userId">>): Promise<WalletRecord>
  executeTransaction(batch: WalletTransactionBatch): Promise<{ transactions: TransactionRecord[] }>
  getTransactions(filters?: WalletTransactionFilters): Promise<TransactionRecord[]>
}

export interface WalletStoreExtended extends WalletStore {
  getWallets(): Promise<WalletRecord[]>
  updateWalletsBatch(
    updates: Array<{ userId: string; updates: Partial<Omit<WalletRecord, "userId">> }>,
  ): Promise<void>
  mutateWalletAtomic(
    userId: string,
    mutator: (current: WalletRecord) => WalletRecord,
  ): Promise<WalletRecord>
  countRewardAdsToday(userId: string): Promise<number>
  releaseLockedFunds(options?: { userId?: string }): Promise<ReleaseLockedFundsResult>
}

let storeInstance: WalletStoreExtended | null = null

export async function getWalletStore(): Promise<WalletStoreExtended> {
  if (storeInstance) return storeInstance
  const mode = (process.env.WALLET_STORAGE ?? "file").toLowerCase()
  if (mode === "db") {
    const mod = await import("@/lib/stores/dbWalletStore")
    storeInstance = mod.dbWalletStore
    return storeInstance
  }
  const mod = await import("@/lib/stores/fileWalletStore")
  storeInstance = mod.fileWalletStore
  return storeInstance
}

