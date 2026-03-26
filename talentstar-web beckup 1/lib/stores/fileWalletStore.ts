import path from "path"
import { randomUUID } from "crypto"
import { promises as fs } from "fs"
import { logError } from "@/lib/logger"
import { safeRead, safeReadWithStatus, safeWrite } from "@/lib/safeJson"
import { EMPTY_WALLET_BALANCES } from "@/lib/walletBalances"
import type {
  ReleaseLockedFundsResult,
  TransactionRecord,
  WalletOp,
  WalletRecord,
  WalletStoreExtended,
  WalletTransactionBatch,
  WalletTransactionFilters,
} from "@/lib/walletStore"

type RawWalletRow = {
  userId: string
  balance?: number
  balances?: Partial<WalletRecord["balances"]>
  totalSpent?: number
  totalEarned?: number
}

const mutexQueues = new Map<string, Promise<unknown>>()

async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = mutexQueues.get(key) ?? Promise.resolve()
  let resolveNext!: () => void
  const next = new Promise<void>((r) => {
    resolveNext = r
  })
  mutexQueues.set(key, prev.then(() => next))
  await prev
  try {
    return await fn()
  } finally {
    resolveNext()
  }
}

function normalizeWalletRecord(raw: RawWalletRow): WalletRecord {
  const legacyMain = typeof raw.balance === "number" ? raw.balance : 0
  const b = raw.balances
  return {
    userId: raw.userId,
    balances: {
      main: typeof b?.main === "number" ? b.main : legacyMain,
      earning: typeof b?.earning === "number" ? b.earning : 0,
      referral: typeof b?.referral === "number" ? b.referral : 0,
      locked: typeof b?.locked === "number" ? b.locked : 0,
    },
    totalSpent: typeof raw.totalSpent === "number" ? raw.totalSpent : 0,
    totalEarned: typeof raw.totalEarned === "number" ? raw.totalEarned : 0,
  }
}

function stripLegacyWalletFields(w: WalletRecord): WalletRecord {
  const { balance: _b, ...rest } = w as WalletRecord & { balance?: number }
  return rest as WalletRecord
}

const DATA_DIR = path.join(process.cwd(), "data")
const WALLETS_JSON = path.join(DATA_DIR, "wallets.json")
const TRANSACTIONS_JSON = path.join(DATA_DIR, "transactions.json")
const CREATOR_HOLD_MS = 7 * 24 * 60 * 60 * 1000

async function readWalletsBackupRaw(): Promise<Record<string, WalletRecord> | null> {
  const stableBackupPath = `${WALLETS_JSON}.bak`
  const stable = await safeReadWithStatus<Record<string, WalletRecord>>(stableBackupPath, {})
  const stableOk =
    stable.status === "ok" && stable.data && typeof stable.data === "object" && !Array.isArray(stable.data)
  if (stableOk) return stable.data

  try {
    const files = await fs.readdir(path.dirname(WALLETS_JSON))
    const base = path.basename(WALLETS_JSON)
    const candidates = files.filter((f) => f.startsWith(`${base}.bak.`)).sort()
    const latest = candidates[candidates.length - 1]
    if (!latest) return null
    const recovered = await safeReadWithStatus<Record<string, WalletRecord>>(
      path.join(path.dirname(WALLETS_JSON), latest),
      {},
    )
    const ok =
      recovered.status === "ok" &&
      recovered.data &&
      typeof recovered.data === "object" &&
      !Array.isArray(recovered.data)
    return ok ? recovered.data : null
  } catch {
    return null
  }
}

async function readWalletsRaw(): Promise<Record<string, WalletRecord>> {
  const res = await safeReadWithStatus<Record<string, WalletRecord>>(WALLETS_JSON, {})
  const isObj = res.data && typeof res.data === "object" && !Array.isArray(res.data)
  if (res.status === "ok" && isObj) return res.data
  const recovered = await readWalletsBackupRaw()
  if (recovered) return recovered
  if (res.status !== "missing") {
    logError(new Error("Wallets JSON parse failed; backup unavailable"), {
      category: "json",
      filePath: WALLETS_JSON,
      status: res.status,
    })
  }
  return {}
}

function writeWalletsRaw(wallets: Record<string, WalletRecord>): Promise<void> {
  return safeWrite(WALLETS_JSON, wallets)
}

async function readTransactionsRaw(): Promise<TransactionRecord[]> {
  const parsed = await safeRead<TransactionRecord[]>(TRANSACTIONS_JSON, [])
  return Array.isArray(parsed) ? parsed : []
}

function writeTransactionsRaw(list: TransactionRecord[]): Promise<void> {
  return safeWrite(TRANSACTIONS_JSON, list)
}

function ensureWalletInvariants(userId: string, next: WalletRecord): void {
  const b = next.balances
  const balancesOk =
    Number.isFinite(b.main) &&
    Number.isFinite(b.earning) &&
    Number.isFinite(b.referral) &&
    Number.isFinite(b.locked) &&
    b.main >= 0 &&
    b.earning >= 0 &&
    b.referral >= 0 &&
    b.locked >= 0
  if (!balancesOk || next.totalSpent < 0 || next.totalEarned < 0) {
    console.error("[CRITICAL ERROR] NEGATIVE wallet state rejected", { userId, next })
    throw new Error("NEGATIVE_BALANCE")
  }
}

const CREATOR_SPLIT_TYPES = new Set(["support", "tip", "gift", "unlock", "comment_unlock", "dm_unlock"])

function pendingLockedCreditAmount(tx: TransactionRecord): number | null {
  if (tx.lockedReleasedToEarning) return null
  if (tx.type === "brand_deal" && tx.creditBucket === "locked") return tx.amount > 0 ? tx.amount : null
  if (tx.split && typeof tx.split.creator === "number" && tx.split.creator > 0 && CREATOR_SPLIT_TYPES.has(tx.type)) {
    return tx.split.creator
  }
  return null
}

export const fileWalletStore: WalletStoreExtended = {
  async getWallet(userId: string): Promise<WalletRecord> {
    return withLock("wallets", async () => {
      const w = await readWalletsRaw()
      const existing = w[userId] as RawWalletRow | undefined
      if (!existing) {
        const empty = normalizeWalletRecord({
          userId,
          totalSpent: 0,
          totalEarned: 0,
          balances: { ...EMPTY_WALLET_BALANCES },
        })
        w[userId] = stripLegacyWalletFields(empty)
        await writeWalletsRaw(w)
        return empty
      }
      const normalized = normalizeWalletRecord(existing)
      const needsPersist =
        existing.balance !== undefined || !existing.balances || Object.keys(existing.balances ?? {}).length < 4
      if (needsPersist) {
        w[userId] = stripLegacyWalletFields(normalized)
        await writeWalletsRaw(w)
      }
      return normalized
    })
  },

  async updateWallet(userId: string, updates: Partial<Omit<WalletRecord, "userId">>): Promise<WalletRecord> {
    return withLock("wallets", async () => {
      const w = await readWalletsRaw()
      const current = normalizeWalletRecord(
        (w[userId] ?? {
          userId,
          totalSpent: 0,
          totalEarned: 0,
          balances: { ...EMPTY_WALLET_BALANCES },
        }) as RawWalletRow,
      )
      const { balances: balPatch, ...rest } = updates
      const next = stripLegacyWalletFields({
        ...current,
        ...rest,
        balances: { ...current.balances, ...(balPatch && typeof balPatch === "object" ? balPatch : {}) },
        userId,
      })
      ensureWalletInvariants(userId, next)
      w[userId] = next
      await writeWalletsRaw(w)
      return next
    })
  },

  async executeTransaction(batch: WalletTransactionBatch): Promise<{ transactions: TransactionRecord[] }> {
    return withLock("wallets", async () => {
      const { ops, transactions } = batch
      const affectedUserIds = new Set<string>(ops.map((op) => op.userId))
      const w = await readWalletsRaw()
      const snapshot = JSON.parse(JSON.stringify(w)) as Record<string, WalletRecord>

      for (const op of ops) {
        const current = normalizeWalletRecord(
          (w[op.userId] ?? {
            userId: op.userId,
            totalSpent: 0,
            totalEarned: 0,
            balances: { ...EMPTY_WALLET_BALANCES },
          }) as RawWalletRow,
        )
        if (op.type === "deduct") {
          if (current.balances.main < op.amount) throw new Error("INSUFFICIENT_BALANCE")
          w[op.userId] = stripLegacyWalletFields({
            ...current,
            balances: { ...current.balances, main: current.balances.main - op.amount },
            totalSpent: current.totalSpent + op.amount,
          })
        } else if (op.type === "unlockEarning") {
          if (op.amount <= 0) continue
          if (current.balances.locked < op.amount) throw new Error("INSUFFICIENT_LOCKED")
          w[op.userId] = stripLegacyWalletFields({
            ...current,
            balances: {
              ...current.balances,
              locked: current.balances.locked - op.amount,
              earning: current.balances.earning + op.amount,
            },
          })
        } else {
          w[op.userId] = stripLegacyWalletFields({
            ...current,
            balances: { ...current.balances, [op.bucket]: current.balances[op.bucket] + op.amount },
            totalEarned: current.totalEarned + op.amount,
          })
        }
        ensureWalletInvariants(op.userId, w[op.userId] as WalletRecord)
      }

      await writeWalletsRaw(w)

      try {
        const list = await readTransactionsRaw()
        const beforeTxCount = list.length
        const now = new Date().toISOString()
        const insertedRows: TransactionRecord[] = []
        for (const tx of transactions) {
          const row: TransactionRecord = { ...tx, id: randomUUID(), createdAt: tx.createdAt ?? now }
          insertedRows.push(row)
          // Append-only transaction log for immutable audit trail.
          list.push(row)
        }
        await writeTransactionsRaw(list)

        try {
          const afterWallets = await readWalletsRaw()
          const afterTx = await readTransactionsRaw()
          if (afterTx.length !== beforeTxCount + insertedRows.length) {
            console.error("[CRITICAL ERROR] Transaction count mismatch after atomic commit", {
              beforeTxCount,
              afterTxLength: afterTx.length,
              inserted: insertedRows.length,
            })
          }
          for (const uid of affectedUserIds) {
            const persisted = afterWallets[uid]
            const expected = w[uid]
            if (!persisted || !expected || JSON.stringify(persisted) !== JSON.stringify(expected)) {
              console.error("[CRITICAL ERROR] Wallet persistence mismatch after atomic commit", { uid })
            }
          }
        } catch (e) {
          console.error("[CRITICAL ERROR] Wallet consistency check failed", e)
        }

        return { transactions: insertedRows }
      } catch (e) {
        logError(e, { category: "transaction", message: "Wallet transaction rollback" })
        await writeWalletsRaw(snapshot)
        throw e
      }
    })
  },

  async getTransactions(filters?: WalletTransactionFilters): Promise<TransactionRecord[]> {
    return withLock("transactions", async () => {
      let list = await readTransactionsRaw()
      if (filters?.userId) list = list.filter((t) => t.fromUserId === filters.userId || t.toUserId === filters.userId)
      if (filters?.toUserId) list = list.filter((t) => t.toUserId === filters.toUserId)
      if (filters?.videoId) list = list.filter((t) => t.videoId === filters.videoId)
      if (filters?.type) list = list.filter((t) => t.type === filters.type)
      const createdAtPrefix = filters?.createdAtStartsWith
      if (createdAtPrefix) list = list.filter((t) => t.createdAt.startsWith(createdAtPrefix))
      list = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      const offset = filters?.offset ?? 0
      const limit = filters?.limit
      return limit == null ? list.slice(offset) : list.slice(offset, offset + limit)
    })
  },

  async getWallets(): Promise<WalletRecord[]> {
    return withLock("wallets", async () => {
      const w = await readWalletsRaw()
      return Object.values(w).map((row) => normalizeWalletRecord(row as RawWalletRow))
    })
  },

  async updateWalletsBatch(
    updates: Array<{ userId: string; updates: Partial<Omit<WalletRecord, "userId">> }>,
  ): Promise<void> {
    return withLock("wallets", async () => {
      const w = await readWalletsRaw()
      for (const { userId, updates: patch } of updates) {
        const current = normalizeWalletRecord(
          (w[userId] ?? {
            userId,
            totalSpent: 0,
            totalEarned: 0,
            balances: { ...EMPTY_WALLET_BALANCES },
          }) as RawWalletRow,
        )
        const { balances: balPatch, ...rest } = patch
        const next = stripLegacyWalletFields({
          ...current,
          ...rest,
          balances: { ...current.balances, ...(balPatch && typeof balPatch === "object" ? balPatch : {}) },
          userId,
        })
        ensureWalletInvariants(userId, next)
        w[userId] = next
      }
      await writeWalletsRaw(w)
    })
  },

  async mutateWalletAtomic(
    userId: string,
    mutator: (current: WalletRecord) => WalletRecord,
  ): Promise<WalletRecord> {
    return withLock("wallets", async () => {
      const w = await readWalletsRaw()
      const current = normalizeWalletRecord(
        (w[userId] ?? {
          userId,
          totalSpent: 0,
          totalEarned: 0,
          balances: { ...EMPTY_WALLET_BALANCES },
        }) as RawWalletRow,
      )
      const next = stripLegacyWalletFields(mutator(current))
      ensureWalletInvariants(userId, next)
      w[userId] = next
      await writeWalletsRaw(w)
      return next
    })
  },

  async countRewardAdsToday(userId: string): Promise<number> {
    const today = new Date().toISOString().slice(0, 10)
    const list = await this.getTransactions({ toUserId: userId, type: "reward_ad", createdAtStartsWith: today })
    return list.length
  },

  async releaseLockedFunds(options?: { userId?: string }): Promise<ReleaseLockedFundsResult> {
    return withLock("wallets", async () => {
      const list = await readTransactionsRaw()
      const cutoff = Date.now() - CREATOR_HOLD_MS
      const byUser = new Map<string, Array<{ tx: TransactionRecord; amount: number }>>()

      for (const tx of list) {
        if (options?.userId && tx.toUserId !== options.userId) continue
        const created = Date.parse(tx.createdAt)
        if (Number.isNaN(created) || created > cutoff) continue
        const amount = pendingLockedCreditAmount(tx)
        if (amount == null || amount <= 0) continue
        const arr = byUser.get(tx.toUserId) ?? []
        arr.push({ tx, amount })
        byUser.set(tx.toUserId, arr)
      }

      if (byUser.size === 0) return { releasedCoins: 0, transactionCount: 0, usersAffected: [] }

      const w = await readWalletsRaw()
      const snapshot = JSON.parse(JSON.stringify(w)) as Record<string, WalletRecord>
      const usersAffected = new Set<string>()
      let txMarked = 0
      let releasedCoins = 0

      for (const [uid, pending] of byUser) {
        pending.sort((a, b) => Date.parse(a.tx.createdAt) - Date.parse(b.tx.createdAt))
        const wallet = normalizeWalletRecord(
          (w[uid] ?? {
            userId: uid,
            totalSpent: 0,
            totalEarned: 0,
            balances: { ...EMPTY_WALLET_BALANCES },
          }) as RawWalletRow,
        )
        if (wallet.balances.locked === 0 && pending.length > 0) {
          for (const p of pending) {
            p.tx.lockedReleasedToEarning = true
            txMarked++
          }
          usersAffected.add(uid)
          continue
        }
        let rem = wallet.balances.locked
        for (const p of pending) {
          if (p.amount <= rem) {
            rem -= p.amount
            p.tx.lockedReleasedToEarning = true
            txMarked++
          }
        }
        const move = wallet.balances.locked - rem
        if (move > 0) {
          w[uid] = stripLegacyWalletFields({
            ...wallet,
            balances: { ...wallet.balances, locked: wallet.balances.locked - move, earning: wallet.balances.earning + move },
          })
          ensureWalletInvariants(uid, w[uid] as WalletRecord)
          releasedCoins += move
          usersAffected.add(uid)
        }
      }

      if (txMarked === 0 && releasedCoins === 0) return { releasedCoins: 0, transactionCount: 0, usersAffected: [] }

      try {
        if (releasedCoins > 0) await writeWalletsRaw(w)
        if (txMarked > 0) await writeTransactionsRaw(list)
      } catch (e) {
        logError(e, { category: "transaction", message: "releaseLockedFunds rollback" })
        await writeWalletsRaw(snapshot)
        throw e
      }

      return { releasedCoins, transactionCount: txMarked, usersAffected: [...usersAffected] }
    })
  },
}

