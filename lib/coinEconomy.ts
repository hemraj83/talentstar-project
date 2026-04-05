/**
 * Safe virtual coin economy (TalentStar).
 *
 * BUY (user purchases coins):   uses lib/coinConfig (₹1 → 100 coins)
 * WITHDRAW / payout basis:      1 coin → ₹0.005
 *
 * Implied “value” when buying: 100 coins cost ₹1 → ₹0.01 per coin.
 * Cash-out value is lower (₹0.005 per coin), so the platform keeps a margin
 * and users are never cashed out at the same rate they bought in at.
 */

import { COIN_CONFIG } from "@/lib/coinConfig"

export const COIN_ECONOMY = {
  /** How many coins one rupee buys (₹1 = 100 coins). */
  COINS_PER_INR: COIN_CONFIG.INR_TO_COINS,
  /** INR value of one coin when withdrawing or for creator payout basis (1 coin = ₹0.005). */
  INR_PER_COIN_WITHDRAW: 0.005,
} as const

/** Implied INR per coin at purchase (for comparisons / UI copy only). */
export const IMPLIED_INR_PER_COIN_AT_BUY = 1 / COIN_ECONOMY.COINS_PER_INR

/**
 * Convert a rupee amount to coins at the **buy** rate.
 * ₹1 = 100 coins → multiply rupees by 100.
 */
export function convertRupeeToCoins(amount: number): number {
  const r = Number(amount)
  if (!Number.isFinite(r) || r < 0) return 0
  return r * COIN_CONFIG.INR_TO_COINS
}

/**
 * Convert coins to INR at the **withdraw** rate (lower than buy-implied value).
 * 1 coin = ₹0.005
 */
export function convertCoinsToRupee(coins: number): number {
  const c = Number(coins)
  if (!Number.isFinite(c) || c < 0) return 0
  return c * COIN_ECONOMY.INR_PER_COIN_WITHDRAW
}

/**
 * Creator-facing payout in INR for a given coin amount (same withdraw basis).
 * Keeps payout aligned with the lower cash-out rate, preserving platform margin.
 */
export function calculateCreatorPayout(coins: number): number {
  return convertCoinsToRupee(coins)
}
