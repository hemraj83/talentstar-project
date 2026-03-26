/**
 * Shared wallet bucket types (client-safe; no server imports).
 */

export type WalletBalanceKey = "main" | "earning" | "referral" | "locked"

export type WalletBalances = Record<WalletBalanceKey, number>

export const EMPTY_WALLET_BALANCES: WalletBalances = {
  main: 0,
  earning: 0,
  referral: 0,
  locked: 0,
}
