/**
 * Multi-currency engine: coins ↔ USD (base) ↔ localized fiat display.
 * All monetary math uses USD internally; wallet stays integer coins only.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"
import {
  BASE_CURRENCY,
  DEFAULT_COIN_VALUE_INR,
  DEFAULT_COIN_VALUE_USD,
  MAX_COINS_INPUT,
  MAX_USD_INPUT,
  SUPPORTED_COUNTRIES,
  SUPPORTED_FIAT,
  type SupportedCountry,
  type SupportedFiat,
} from "@/lib/currencyConfig"
import { getTaxRate } from "@/lib/countryRules"

export { BASE_CURRENCY, getTaxRate }

const DATA_DIR = path.join(process.cwd(), "data")
const EXCHANGE_RATES_JSON = path.join(DATA_DIR, "exchange-rates.json")
const CURRENCY_CONFIG_JSON = path.join(DATA_DIR, "currency-config.json")

export type ExchangeRatesTable = Record<string, number>

type CurrencyConfigFile = {
  coinValueUsd?: number
  /** Rupees per 1 Star Coin (display / optional wallet math); default ₹0.01 */
  coinValueInr?: number
}

/** Rates: units of target fiat per 1 USD (e.g. INR 83 ⇒ $1 → ₹83) */
let ratesCache: { rates: ExchangeRatesTable; loadedAt: number } | null = null
const RATES_TTL_MS = 60 * 60 * 1000 // 1 hour

let coinValueCache: { value: number; loadedAt: number } | null = null
let coinValueInrCache: { value: number; loadedAt: number } | null = null
const COIN_VALUE_TTL_MS = 60 * 60 * 1000

/** Short-lived conversion memo (performance) */
const conversionMemo = new Map<string, { v: number; at: number }>()
const MEMO_TTL_MS = 60 * 1000

function memoKey(parts: (string | number)[]): string {
  return parts.join("|")
}

function now(): number {
  return Date.now()
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, n))
}

/** Coins must be non-negative integers for ledger math */
export function sanitizeCoins(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.min(MAX_COINS_INPUT, Math.floor(n))
}

export function sanitizeUsd(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw)
  if (!Number.isFinite(n) || n < 0) return 0
  return clamp(n, 0, MAX_USD_INPUT)
}

/** Server-side: only allow supported fiat; never trust client for calculations without this */
export function sanitizeFiatCurrency(raw: unknown): SupportedFiat {
  const s = String(raw ?? "")
    .trim()
    .toUpperCase()
  if (SUPPORTED_FIAT.includes(s as SupportedFiat)) return s as SupportedFiat
  return "USD"
}

export function sanitizeCountryCode(raw: unknown): string {
  const s = String(raw ?? "")
    .trim()
    .toUpperCase()
    .slice(0, 2)
  if (SUPPORTED_COUNTRIES.includes(s as SupportedCountry)) return s
  return "US"
}

export async function loadExchangeRatesTable(): Promise<ExchangeRatesTable> {
  const t = now()
  if (ratesCache && t - ratesCache.loadedAt < RATES_TTL_MS) {
    return ratesCache.rates
  }
  const parsed = await safeRead<ExchangeRatesTable>(EXCHANGE_RATES_JSON, { USD: 1 })
  const rates: ExchangeRatesTable = {}
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof k !== "string" || k.length !== 3) continue
    const num = typeof v === "number" ? v : Number(v)
    if (!Number.isFinite(num) || num <= 0) continue
    rates[k.toUpperCase()] = num
  }
  if (!rates.USD || rates.USD <= 0) rates.USD = 1
  ratesCache = { rates, loadedAt: t }
  return rates
}

export async function getCoinValueUsd(): Promise<number> {
  const t = now()
  if (coinValueCache && t - coinValueCache.loadedAt < COIN_VALUE_TTL_MS) {
    return coinValueCache.value
  }
  const file = await safeRead<CurrencyConfigFile>(CURRENCY_CONFIG_JSON, {})
  const raw = file.coinValueUsd
  const v =
    typeof raw === "number" && Number.isFinite(raw) && raw > 0
      ? raw
      : DEFAULT_COIN_VALUE_USD
  const clamped = clamp(v, 1e-9, 1)
  coinValueCache = { value: clamped, loadedAt: t }
  return clamped
}

export async function getCoinValueInr(): Promise<number> {
  const t = now()
  if (coinValueInrCache && t - coinValueInrCache.loadedAt < COIN_VALUE_TTL_MS) {
    return coinValueInrCache.value
  }
  const file = await safeRead<CurrencyConfigFile>(CURRENCY_CONFIG_JSON, {})
  const raw = file.coinValueInr
  const v =
    typeof raw === "number" && Number.isFinite(raw) && raw > 0
      ? raw
      : DEFAULT_COIN_VALUE_INR
  const clamped = clamp(v, 1e-6, 1e6)
  coinValueInrCache = { value: clamped, loadedAt: t }
  return clamped
}

/** Invalidate in-memory caches (after admin update) */
export function invalidateCurrencyCaches(): void {
  ratesCache = null
  coinValueCache = null
  conversionMemo.clear()
}

/** Decimal places for fiat rounding */
export function getFiatDecimals(currency: SupportedFiat): number {
  return 2
}

export function roundFiatAmount(amount: number, currency: SupportedFiat): number {
  const d = getFiatDecimals(currency)
  const f = 10 ** d
  return Math.round(amount * f) / f
}

/**
 * 1 coin = coinValue USD (default 0.001).
 */
export async function convertCoinsToUSD(coins: number): Promise<number> {
  const c = sanitizeCoins(coins)
  const cv = await getCoinValueUsd()
  const usd = c * cv
  return roundFiatAmount(sanitizeUsd(usd), "USD")
}

/**
 * Convert USD amount to target fiat using rate table (units of fiat per 1 USD).
 * Missing or invalid rate → fallback: return USD amount as-if currency were USD (no crash).
 */
export async function convertUSDToCurrency(
  usd: number,
  currency: SupportedFiat,
): Promise<number> {
  const u = sanitizeUsd(usd)
  const cur = sanitizeFiatCurrency(currency)
  if (cur === "USD") return roundFiatAmount(u, "USD")

  const rates = await loadExchangeRatesTable()
  const rate = rates[cur]
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    return roundFiatAmount(u, "USD")
  }
  return roundFiatAmount(u * rate, cur)
}

export async function convertCoinsToCurrency(
  coins: number,
  currency: SupportedFiat,
): Promise<number> {
  const cur = sanitizeFiatCurrency(currency)
  const c = sanitizeCoins(coins)
  if (cur === "INR") {
    const cvInr = await getCoinValueInr()
    const memoK = memoKey(["cc-inr", c, cvInr])
    const t = now()
    const hit = conversionMemo.get(memoK)
    if (hit && t - hit.at < MEMO_TTL_MS) return hit.v
    const out = roundFiatAmount(c * cvInr, "INR")
    conversionMemo.set(memoK, { v: out, at: t })
    return out
  }
  const cv = await getCoinValueUsd()
  const memoK = memoKey(["cc", c, cur, cv])
  const t = now()
  const hit = conversionMemo.get(memoK)
  if (hit && t - hit.at < MEMO_TTL_MS) return hit.v

  const usd = await convertCoinsToUSD(coins)
  const out = await convertUSDToCurrency(usd, cur)
  conversionMemo.set(memoK, { v: out, at: t })
  return out
}

const SYMBOL_FALLBACK: Partial<Record<SupportedFiat, string>> = {
  USD: "$",
  INR: "₹",
  EUR: "€",
  AED: "AED ",
}

/**
 * Localized display: never throws; falls back to USD-style on error.
 */
export function formatCurrency(amount: number, currency: SupportedFiat): string {
  const cur = sanitizeFiatCurrency(currency)
  const safe = roundFiatAmount(sanitizeUsd(amount), cur)
  try {
    if (cur === "INR") {
      const whole = Math.round(safe)
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(whole)
    }
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: cur,
      minimumFractionDigits: getFiatDecimals(cur),
      maximumFractionDigits: getFiatDecimals(cur),
    }).format(safe)
  } catch {
    const sym = SYMBOL_FALLBACK[cur] ?? "$"
    return `${sym}${safe.toFixed(getFiatDecimals(cur))}`
  }
}

export async function formatCoinsAsCurrency(
  coins: number,
  currency: SupportedFiat,
): Promise<string> {
  try {
    const v = await convertCoinsToCurrency(coins, currency)
    return formatCurrency(v, currency)
  } catch {
    const usd = await convertCoinsToUSD(coins).catch(() => 0)
    return formatCurrency(usd, "USD")
  }
}

/** Persist rates (admin). Merges with file; USD must be 1; invalid keys skipped. */
export async function saveExchangeRatesTable(incoming: ExchangeRatesTable): Promise<void> {
  const existing = await safeRead<ExchangeRatesTable>(EXCHANGE_RATES_JSON, { USD: 1 })
  const merged = { ...existing, ...incoming }
  const next: ExchangeRatesTable = { USD: 1 }
  for (const c of SUPPORTED_FIAT) {
    const v = merged[c]
    const num = typeof v === "number" ? v : Number(v)
    if (!Number.isFinite(num) || num <= 0) continue
    next[c] = c === "USD" ? 1 : num
  }
  next.USD = 1
  await safeWrite(EXCHANGE_RATES_JSON, next)
  invalidateCurrencyCaches()
}

export async function saveCoinValueUsd(value: number): Promise<void> {
  const v = clamp(typeof value === "number" ? value : Number(value), 1e-9, 1)
  if (!Number.isFinite(v) || v <= 0) throw new Error("INVALID_COIN_VALUE")
  const existing = await safeRead<CurrencyConfigFile>(CURRENCY_CONFIG_JSON, {})
  await safeWrite(CURRENCY_CONFIG_JSON, { ...existing, coinValueUsd: v })
  invalidateCurrencyCaches()
}

export async function saveCoinValueInr(value: number): Promise<void> {
  const v = clamp(typeof value === "number" ? value : Number(value), 1e-6, 1e6)
  if (!Number.isFinite(v) || v <= 0) throw new Error("INVALID_COIN_VALUE_INR")
  const existing = await safeRead<CurrencyConfigFile>(CURRENCY_CONFIG_JSON, {})
  await safeWrite(CURRENCY_CONFIG_JSON, { ...existing, coinValueInr: v })
  invalidateCurrencyCaches()
}
