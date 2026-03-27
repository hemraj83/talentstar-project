/**
 * User profile: userType (free | pro | elite)
 * data/userProfiles.json
 */

import path from "path"
import { promises as fs } from "fs"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { withFileLock } from "@/lib/fileLock"
import type { SupportedFiat } from "@/lib/currencyConfig"
import { sanitizeCountryCode, sanitizeFiatCurrency } from "@/lib/currency"
import type { Locale } from "@/lib/i18n"
import { LOCALES, normalizeLocale } from "@/lib/i18n"

const DATA_DIR = path.join(process.cwd(), "data")
const USER_PROFILES_JSON = path.join(DATA_DIR, "userProfiles.json")

export type UserType = "free" | "pro" | "elite"

export type UserProfile = {
  userId: string
  userType: UserType
  isPremium?: boolean
  /** Display / conversion fiat (default USD) */
  userCurrency?: SupportedFiat
  /** ISO 3166-1 alpha-2 (default US) */
  countryCode?: string
  /** UI guidance language (en | hi | gu) */
  locale?: Locale
}

/** Map: userId -> UserProfile */
type Store = Record<string, UserProfile>

async function load(): Promise<Store> {
  const parsed = await safeRead<unknown>(USER_PROFILES_JSON, {})
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
  const store: Store = {}
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof k === "string" && v && typeof v === "object") {
      const p = v as {
        userType?: string
        isPremium?: boolean
        userCurrency?: string
        countryCode?: string
        locale?: string
      }
      const userType = p.userType === "pro" || p.userType === "elite" ? p.userType : "free"
      const userCurrency = p.userCurrency
        ? sanitizeFiatCurrency(p.userCurrency)
        : undefined
      const countryCode = p.countryCode ? sanitizeCountryCode(p.countryCode) : undefined
      const localeRaw = p.locale ? normalizeLocale(p.locale) : undefined
      const locale =
        localeRaw && LOCALES.includes(localeRaw as Locale) ? (localeRaw as Locale) : undefined
      store[k] = {
        userId: k,
        userType,
        isPremium: p.isPremium ?? userType === "elite",
        ...(userCurrency ? { userCurrency } : {}),
        ...(countryCode ? { countryCode } : {}),
        ...(locale ? { locale } : {}),
      }
    }
  }
  return store
}

async function save(store: Store): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
  await safeWrite(USER_PROFILES_JSON, store)
}

async function mutateStore<T>(fn: (store: Store) => T | Promise<T>): Promise<T> {
  return withFileLock(`${USER_PROFILES_JSON}:txn`, async () => {
    const store = await load()
    const result = await fn(store)
    await save(store)
    return result
  })
}

/** Get user profile. Defaults to free. */
export async function getUserProfile(userId: string): Promise<UserProfile> {
  const store = await load()
  const p = store[userId]
  if (p) return normalizeProfile(p)
  return { userId, userType: "free", userCurrency: "INR", countryCode: "IN" }
}

function normalizeProfile(p: UserProfile): UserProfile {
  const loc = p.locale ? normalizeLocale(p.locale) : undefined
  const locale = loc && LOCALES.includes(loc as Locale) ? (loc as Locale) : undefined
  const out: UserProfile = {
    ...p,
    userCurrency: p.userCurrency ?? "INR",
    countryCode: p.countryCode ? sanitizeCountryCode(p.countryCode) : "IN",
  }
  if (locale) out.locale = locale
  else delete out.locale
  return out
}

/** Get userType. Defaults to free. */
export async function getUserType(userId: string): Promise<UserType> {
  const p = await getUserProfile(userId)
  return p.userType
}

/** Upgrade user to pro or elite. */
export async function upgradeUser(userId: string, plan: "pro" | "elite"): Promise<UserProfile> {
  return mutateStore(async (store) => {
    const current = normalizeProfile(store[userId] ?? { userId, userType: "free" as UserType })
    const next: UserProfile = {
      ...current,
      userType: plan,
      isPremium: plan === "elite" ? true : (current.isPremium ?? false),
    }
    store[userId] = next
    return next
  })
}

/** Update currency preferences (validated server-side). */
export async function setUserCurrencyPreferences(
  userId: string,
  prefs: { userCurrency: SupportedFiat; countryCode: string },
): Promise<UserProfile> {
  return mutateStore(async (store) => {
    const current = normalizeProfile(store[userId] ?? { userId, userType: "free" as UserType })
    const next: UserProfile = {
      ...current,
      userCurrency: sanitizeFiatCurrency(prefs.userCurrency),
      countryCode: sanitizeCountryCode(prefs.countryCode),
    }
    store[userId] = next
    return next
  })
}

/** Persist UI locale (guidance language). */
export async function setUserLocale(userId: string, locale: string): Promise<UserProfile> {
  const loc = normalizeLocale(locale)
  return mutateStore(async (store) => {
    const current = normalizeProfile(store[userId] ?? { userId, userType: "free" as UserType })
    const next: UserProfile = { ...current, locale: loc }
    store[userId] = next
    return next
  })
}
