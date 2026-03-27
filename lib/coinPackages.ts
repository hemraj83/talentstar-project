/**
 * Star Coin purchase packages — USD base for non-INR; INR shelf prices for Indian UX.
 * Server validates packageId on purchase; never trust client price.
 */

export type PurchasePackage = {
  id: string
  coins: number
  priceUsd: number
  /** Fixed rupee shelf price; if omitted, coins × coinValueInr is used */
  priceInr?: number
}

export const PURCHASE_PACKAGES: readonly PurchasePackage[] = [
  { id: "starter", coins: 10_000, priceUsd: 1.2, priceInr: 100 },
  { id: "value", coins: 60_000, priceUsd: 6, priceInr: 500 },
  { id: "pro", coins: 130_000, priceUsd: 13, priceInr: 1000 },
  { id: "mega", coins: 800_000, priceUsd: 80, priceInr: 5000 },
]

export type PurchasePackageId = PurchasePackage["id"]

export function getPackageById(id: string): PurchasePackage | null {
  const p = PURCHASE_PACKAGES.find((x) => x.id === id)
  return p ?? null
}

