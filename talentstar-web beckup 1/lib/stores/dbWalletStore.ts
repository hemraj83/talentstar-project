import type {
  ReleaseLockedFundsResult,
  TransactionRecord,
  WalletRecord,
  WalletStoreExtended,
  WalletTransactionBatch,
  WalletTransactionFilters,
} from "@/lib/walletStore"

function notReady(name: string): never {
  throw new Error(`DB wallet store not implemented: ${name}`)
}

export const dbWalletStore: WalletStoreExtended = {
  async getWallet(_userId: string): Promise<WalletRecord> {
    return notReady("getWallet")
  },

  async updateWallet(_userId: string, _data: Partial<Omit<WalletRecord, "userId">>): Promise<WalletRecord> {
    return notReady("updateWallet")
  },

  async executeTransaction(_batch: WalletTransactionBatch): Promise<{ transactions: TransactionRecord[] }> {
    return notReady("executeTransaction")
  },

  async getTransactions(_filters?: WalletTransactionFilters): Promise<TransactionRecord[]> {
    return notReady("getTransactions")
  },

  async getWallets(): Promise<WalletRecord[]> {
    return notReady("getWallets")
  },

  async updateWalletsBatch(
    _updates: Array<{ userId: string; updates: Partial<Omit<WalletRecord, "userId">> }>,
  ): Promise<void> {
    return notReady("updateWalletsBatch")
  },

  async mutateWalletAtomic(
    _userId: string,
    _mutator: (current: WalletRecord) => WalletRecord,
  ): Promise<WalletRecord> {
    return notReady("mutateWalletAtomic")
  },

  async countRewardAdsToday(_userId: string): Promise<number> {
    return notReady("countRewardAdsToday")
  },

  async releaseLockedFunds(_options?: { userId?: string }): Promise<ReleaseLockedFundsResult> {
    return notReady("releaseLockedFunds")
  },
}

