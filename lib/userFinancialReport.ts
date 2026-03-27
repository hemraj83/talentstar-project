/**
 * User-facing financial report (coins). Ledger + live balances.
 */

import { getWalletBalances } from "@/lib/wallet"
import { getUserLedgerRow } from "@/lib/financialLedger"
import { listPayoutsForUser } from "@/lib/payoutStore"
import type { PayoutRecord } from "@/lib/payoutStore"
import type { WalletBalances } from "@/lib/walletBalances"

export const ECONOMY_FLOW_SUMMARY =
  "User buys coins → main balance → tips & unlocks → split: creator locked, referrer referral, platform → after hold, creator earning unlocks → payout request deducts earning → admin marks paid."

export type UserFinancialReport = {
  userId: string
  /** Lifetime creator/brand coins attributed (ledger) */
  totalEarnings: number
  /** Lifetime referral coins (ledger) */
  referralIncome: number
  /** Lifetime payout requests (coins) */
  payouts: number
  /** Lifetime coins purchased / plan bonuses (ledger) */
  purchaseVolume: number
  balances: WalletBalances
  payoutRequests: PayoutRecord[]
  economyFlow: string
}

export async function buildUserFinancialReport(userId: string): Promise<UserFinancialReport> {
  const [ledger, balances, payoutRequests] = await Promise.all([
    getUserLedgerRow(userId),
    getWalletBalances(userId),
    listPayoutsForUser(userId),
  ])

  return {
    userId,
    totalEarnings: ledger.creatorEarnings,
    referralIncome: ledger.referralEarnings,
    payouts: ledger.payouts,
    purchaseVolume: ledger.purchaseVolume,
    balances,
    payoutRequests,
    economyFlow: ECONOMY_FLOW_SUMMARY,
  }
}

export function reportToCsvRow(r: UserFinancialReport): string {
  const cells = [
    r.userId,
    String(r.totalEarnings),
    String(r.referralIncome),
    String(r.payouts),
    String(r.purchaseVolume),
    String(r.balances.main),
    String(r.balances.earning),
    String(r.balances.referral),
    String(r.balances.locked),
  ]
  return cells.map(csvEscape).join(",")
}

export const CSV_HEADER =
  "userId,totalEarnings,referralIncome,payouts,purchaseVolume,main,earning,referral,locked"

function csvEscape(s: string): string {
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}
