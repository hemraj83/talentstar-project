/**
 * Single source of truth for Star Coin ↔ INR at purchase.
 * ₹1 = INR_TO_COINS coins → ₹100 = 10,000 coins.
 */

export const COIN_CONFIG = {
  INR_TO_COINS: 100,
} as const

/** Coins granted for a rupee shelf price, plus optional bonus (promotions). */
export function coinsForRupees(rupees: number, bonusCoins = 0): number {
  const r = Math.floor(Number(rupees) || 0)
  const b = Math.max(0, Math.floor(Number(bonusCoins) || 0))
  if (!Number.isFinite(r) || r < 0) return b
  return r * COIN_CONFIG.INR_TO_COINS + b
}
