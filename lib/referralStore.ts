/**
 * Referral tracking: { userId: referredByUserId }
 * data/referrals.json
 */

import path from "path"
import { promises as fs } from "fs"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DATA_DIR = path.join(process.cwd(), "data")
const REFERRALS_JSON = path.join(DATA_DIR, "referrals.json")
const REFERRAL_EARNINGS_JSON = path.join(DATA_DIR, "referralEarnings.json")

/** Map: userId -> referredByUserId */
type ReferralsStore = Record<string, string>

/** Map: referrerId -> totalEarnings */
type ReferralEarningsStore = Record<string, number>

type LegacyStore = {
  version?: number
  referrals?: Array<{ userId?: string; referredBy?: string; totalEarnings?: number }>
}

async function loadReferrals(): Promise<ReferralsStore> {
  const parsed = await safeRead<unknown>(REFERRALS_JSON, {})
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}

  const legacy = parsed as LegacyStore
  if (legacy.version === 1 && Array.isArray(legacy.referrals)) {
    const store: ReferralsStore = {}
    const earnings: ReferralEarningsStore = {}
    for (const r of legacy.referrals) {
      if (r?.userId && r?.referredBy) {
        store[r.userId] = r.referredBy
        if (r.totalEarnings && r.totalEarnings > 0) {
          earnings[r.referredBy] = (earnings[r.referredBy] ?? 0) + r.totalEarnings
        }
      }
    }
    if (Object.keys(store).length > 0) await saveReferrals(store)
    if (Object.keys(earnings).length > 0) await saveEarnings(earnings)
    return store
  }

  const store: ReferralsStore = {}
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof k === "string" && typeof v === "string") store[k] = v
  }
  return store
}

async function saveReferrals(store: ReferralsStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
  await safeWrite(REFERRALS_JSON, store)
}

async function loadEarnings(): Promise<ReferralEarningsStore> {
  const parsed = await safeRead<unknown>(REFERRAL_EARNINGS_JSON, {})
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const store: ReferralEarningsStore = {}
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === "string" && typeof v === "number") store[k] = v
    }
    return store
  }
  return {}
}

async function saveEarnings(store: ReferralEarningsStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
  await safeWrite(REFERRAL_EARNINGS_JSON, store)
}

/** Get referrer for a user (who invited them). Returns referredByUserId or null. */
export async function getReferrer(userId: string): Promise<string | null> {
  const store = await loadReferrals()
  const referredBy = store[userId]
  return referredBy && typeof referredBy === "string" ? referredBy : null
}

/** Register a referral. Prevents self-referral and duplicate. */
export async function registerReferral(userId: string, referredBy: string): Promise<boolean> {
  if (!userId || !referredBy) return false
  if (userId === referredBy) return false

  const store = await loadReferrals()
  if (userId in store) return false
  store[userId] = referredBy
  await saveReferrals(store)
  return true
}

/** Get total referral coins for a referrer (referral balance pool). Free users see 0 (locked). */
export async function getReferralEarnings(referrerId: string): Promise<number> {
  const { getUserType } = await import("@/lib/userProfileStore")
  const userType = await getUserType(referrerId)
  if (userType === "free") return 0

  const { getWallet } = await import("@/lib/db")
  const w = await getWallet(referrerId)
  return w.balances.referral
}

/** Check if user can earn referral income (pro or elite). */
export async function canEarnReferralIncome(referrerId: string): Promise<boolean> {
  const { getUserType } = await import("@/lib/userProfileStore")
  const userType = await getUserType(referrerId)
  return userType === "pro" || userType === "elite"
}
