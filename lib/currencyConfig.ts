/**
 * Base currency and supported fiat — all internal coin economics use USD base.
 */

export const BASE_CURRENCY = "USD" as const

/** Default: 1 coin = 0.001 USD (overridable via data/currency-config.json + admin) */
export const DEFAULT_COIN_VALUE_USD = 0.001

/** Default: 1 coin = ₹0.01 for INR-equivalent math when no package shelf price (config: coinValueInr) */
export const DEFAULT_COIN_VALUE_INR = 0.01

/** Fiat currencies supported for display and conversion */
export const SUPPORTED_FIAT = ["USD", "INR", "EUR", "AED"] as const
export type SupportedFiat = (typeof SUPPORTED_FIAT)[number]

/** Country codes used for tax / rules (extend as needed) */
export const SUPPORTED_COUNTRIES = ["IN", "US", "AE", "DE"] as const
export type SupportedCountry = (typeof SUPPORTED_COUNTRIES)[number]


export const MAX_COINS_INPUT = 1e15
export const MAX_USD_INPUT = 1e12
