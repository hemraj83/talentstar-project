/**
 * Star Coin purchase packages — coins always derived from INR shelf price × COIN_CONFIG.
 * Server validates packageId; amounts stay in sync with WalletSim / navbar.
 */

import { coinsForRupees } from "@/lib/coinConfig"

export type PurchasePackageDef = {
  id: string
  /** INR charged (Razorpay / display). */
  rupees: number
  priceUsd: number
  /** Extra coins on top of rupees × INR_TO_COINS (promos). */
  bonusCoins?: number
}

const PACKAGE_DEFS: readonly PurchasePackageDef[] = [
  { id: "starter", rupees: 100, priceUsd: 1.2 },
  { id: "value", rupees: 500, priceUsd: 6 },
  { id: "pro", rupees: 1000, priceUsd: 12 },
  { id: "mega", rupees: 5000, priceUsd: 60 },
] as const

export type PurchasePackage = {
  id: string
  coins: number
  rupees: number
  priceUsd: number
  priceInr: number
  bonusCoins: number
}

function buildPackage(def: PurchasePackageDef): PurchasePackage {
  const bonus = def.bonusCoins ?? 0
  const coins = coinsForRupees(def.rupees, bonus)
  return {
    id: def.id,
    rupees: def.rupees,
    priceUsd: def.priceUsd,
    priceInr: def.rupees,
    bonusCoins: bonus,
    coins,
  }
}

export const PURCHASE_PACKAGES: readonly PurchasePackage[] = PACKAGE_DEFS.map(buildPackage)

export type PurchasePackageId = (typeof PURCHASE_PACKAGES)[number]["id"]

export function getPackageById(id: string): PurchasePackage | null {
  const p = PURCHASE_PACKAGES.find((x) => x.id === id)
  return p ?? null
}

/** Navbar / sim: same rows as server packages. */
export const COIN_PACK_ROWS: readonly PurchasePackage[] = PURCHASE_PACKAGES
