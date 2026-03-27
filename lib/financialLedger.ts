/**
 * Country + user financial ledger (coins). Updated on revenue events.
 * Wallet remains source of truth for balances; ledger is cumulative analytics.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { getUserProfile } from "@/lib/userProfileStore"
import { sanitizeCountryCode } from "@/lib/currency"
import { logError } from "@/lib/logger"

const DATA_DIR = path.join(process.cwd(), "data")
const LEDGER_JSON = path.join(DATA_DIR, "financial-ledger.json")

export type CountryLedgerRow = {
  creatorEarnings: number
  referralEarnings: number
  payouts: number
  purchaseVolume: number
}

export type UserLedgerRow = {
  creatorEarnings: number
  referralEarnings: number
  payouts: number
  purchaseVolume: number
}

export type FinancialLedgerFile = {
  version: 1
  byCountry: Record<string, CountryLedgerRow>
  byUser: Record<string, UserLedgerRow>
  platformCoins: number
}

const emptyCountry = (): CountryLedgerRow => ({
  creatorEarnings: 0,
  referralEarnings: 0,
  payouts: 0,
  purchaseVolume: 0,
})

const emptyUser = (): UserLedgerRow => ({
  creatorEarnings: 0,
  referralEarnings: 0,
  payouts: 0,
  purchaseVolume: 0,
})

let queue: Promise<void> = Promise.resolve()

async function withLedgerLock<T>(fn: () => Promise<T>): Promise<T> {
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

async function loadRaw(): Promise<FinancialLedgerFile> {
  const parsed = await safeRead<Partial<FinancialLedgerFile>>(LEDGER_JSON, {})
  return {
    version: 1,
    byCountry:
      parsed.byCountry && typeof parsed.byCountry === "object" && !Array.isArray(parsed.byCountry)
        ? (parsed.byCountry as Record<string, CountryLedgerRow>)
        : {},
    byUser:
      parsed.byUser && typeof parsed.byUser === "object" && !Array.isArray(parsed.byUser)
        ? (parsed.byUser as Record<string, UserLedgerRow>)
        : {},
    platformCoins:
      typeof parsed.platformCoins === "number" && Number.isFinite(parsed.platformCoins)
        ? Math.max(0, parsed.platformCoins)
        : 0,
  }
}

async function saveRaw(data: FinancialLedgerFile): Promise<void> {
  await safeWrite(LEDGER_JSON, data)
}

async function countryForUser(userId: string): Promise<string> {
  const p = await getUserProfile(userId)
  return sanitizeCountryCode(p.countryCode ?? "US")
}

function addUserRow(
  row: UserLedgerRow,
  patch: Partial<UserLedgerRow>,
): UserLedgerRow {
  return {
    creatorEarnings: row.creatorEarnings + (patch.creatorEarnings ?? 0),
    referralEarnings: row.referralEarnings + (patch.referralEarnings ?? 0),
    payouts: row.payouts + (patch.payouts ?? 0),
    purchaseVolume: row.purchaseVolume + (patch.purchaseVolume ?? 0),
  }
}

function addCountryRow(
  row: CountryLedgerRow,
  patch: Partial<CountryLedgerRow>,
): CountryLedgerRow {
  return {
    creatorEarnings: row.creatorEarnings + (patch.creatorEarnings ?? 0),
    referralEarnings: row.referralEarnings + (patch.referralEarnings ?? 0),
    payouts: row.payouts + (patch.payouts ?? 0),
    purchaseVolume: row.purchaseVolume + (patch.purchaseVolume ?? 0),
  }
}

/** Tip/gift/unlock split: creator locked, optional referral, platform. */
export async function recordRevenueSplitLedger(args: {
  creatorId: string
  creatorAmount: number
  referrerId: string | null
  referrerAmount: number
  platformAmount: number
}): Promise<void> {
  const ca = Math.floor(Math.max(0, args.creatorAmount))
  const ra = Math.floor(Math.max(0, args.referrerAmount))
  const pa = Math.floor(Math.max(0, args.platformAmount))
  if (ca === 0 && ra === 0 && pa === 0) return

  return withLedgerLock(async () => {
    try {
      const data = await loadRaw()
      const creatorCountry = await countryForUser(args.creatorId)

      if (ca > 0) {
        const u = data.byUser[args.creatorId] ?? emptyUser()
        data.byUser[args.creatorId] = addUserRow(u, { creatorEarnings: ca })
        const cc = data.byCountry[creatorCountry] ?? emptyCountry()
        data.byCountry[creatorCountry] = addCountryRow(cc, { creatorEarnings: ca })
      }

      if (ra > 0 && args.referrerId) {
        const refCountry = await countryForUser(args.referrerId)
        const u = data.byUser[args.referrerId] ?? emptyUser()
        data.byUser[args.referrerId] = addUserRow(u, { referralEarnings: ra })
        const cr = data.byCountry[refCountry] ?? emptyCountry()
        data.byCountry[refCountry] = addCountryRow(cr, { referralEarnings: ra })
      }

      if (pa > 0) {
        data.platformCoins += pa
      }

      await saveRaw(data)
    } catch (e) {
      logError(e, { category: "ledger", message: "recordRevenueSplitLedger" })
    }
  })
}

/** Coin purchase / plan bonus — coins credited to buyer main. */
export async function recordPurchaseLedger(userId: string, coins: number): Promise<void> {
  const n = Math.floor(Math.max(0, coins))
  if (n <= 0) return

  return withLedgerLock(async () => {
    try {
      const data = await loadRaw()
      const c = await countryForUser(userId)
      const u = data.byUser[userId] ?? emptyUser()
      data.byUser[userId] = addUserRow(u, { purchaseVolume: n })
      const cc = data.byCountry[c] ?? emptyCountry()
      data.byCountry[c] = addCountryRow(cc, { purchaseVolume: n })
      await saveRaw(data)
    } catch (e) {
      logError(e, { category: "ledger", message: "recordPurchaseLedger" })
    }
  })
}

/** Brand / creator locked credit (campaign rewards). */
export async function recordCreatorBrandLedger(creatorId: string, coins: number): Promise<void> {
  const n = Math.floor(Math.max(0, coins))
  if (n <= 0) return

  return withLedgerLock(async () => {
    try {
      const data = await loadRaw()
      const creatorCountry = await countryForUser(creatorId)
      const u = data.byUser[creatorId] ?? emptyUser()
      data.byUser[creatorId] = addUserRow(u, { creatorEarnings: n })
      const cc = data.byCountry[creatorCountry] ?? emptyCountry()
      data.byCountry[creatorCountry] = addCountryRow(cc, { creatorEarnings: n })
      await saveRaw(data)
    } catch (e) {
      logError(e, { category: "ledger", message: "recordCreatorBrandLedger" })
    }
  })
}

/** Payout request (coins leave earning — recorded at request time). */
export async function recordPayoutLedger(userId: string, coins: number): Promise<void> {
  const n = Math.floor(Math.max(0, coins))
  if (n <= 0) return

  return withLedgerLock(async () => {
    try {
      const data = await loadRaw()
      const c = await countryForUser(userId)
      const u = data.byUser[userId] ?? emptyUser()
      data.byUser[userId] = addUserRow(u, { payouts: n })
      const cc = data.byCountry[c] ?? emptyCountry()
      data.byCountry[c] = addCountryRow(cc, { payouts: n })
      await saveRaw(data)
    } catch (e) {
      logError(e, { category: "ledger", message: "recordPayoutLedger" })
    }
  })
}

export async function getFinancialLedger(): Promise<FinancialLedgerFile> {
  return withLedgerLock(() => loadRaw())
}

export async function getUserLedgerRow(userId: string): Promise<UserLedgerRow> {
  const data = await getFinancialLedger()
  return data.byUser[userId] ?? emptyUser()
}
