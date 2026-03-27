"use client"

/**
 * Locale priority: saved manual choice (localStorage) → profile API → browser language → English.
 * Changing language in the header updates UI immediately and persists when signed in.
 *
 * Hydration: initial state is always DEFAULT_LOCALE; localStorage / API apply in useEffect only
 * so the first client paint matches the server (no navigator/localStorage during render).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  LOCALES,
  normalizeLocale,
  t as tFn,
  type Locale,
} from "@/lib/i18n"

type I18nContextValue = {
  locale: Locale
  setLocale: (next: Locale) => void
  t: (path: string) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const userId = useAnonUserId()
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE)

  const t = useCallback((path: string) => tFn(path, locale), [locale])

  const setLocale = useCallback(
    (next: Locale) => {
      const loc = LOCALES.includes(next) ? next : DEFAULT_LOCALE
      setLocaleState(loc)
      try {
        localStorage.setItem(LOCALE_STORAGE_KEY, loc)
      } catch {
        // ignore
      }
      if (typeof document !== "undefined") {
        document.documentElement.lang = loc
      }
      if (userId) {
        void fetch("/api/user/locale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, locale: loc }),
        }).catch(() => {})
      }
    },
    [userId],
  )

  useEffect(() => {
    if (typeof document === "undefined") return
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    if (typeof window === "undefined") return
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (stored && LOCALES.includes(stored as Locale)) {
      setLocaleState(stored as Locale)
      document.documentElement.lang = stored as Locale
      return
    }
    if (!userId) {
      const nav = normalizeLocale(
        typeof navigator !== "undefined" ? navigator.language : DEFAULT_LOCALE,
      )
      setLocaleState(nav)
      document.documentElement.lang = nav
      return
    }
    let cancelled = false
    fetch(`/api/user/locale?userId=${encodeURIComponent(userId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { locale?: string | null } | null) => {
        if (cancelled) return
        if (d?.locale && LOCALES.includes(d.locale as Locale)) {
          const loc = d.locale as Locale
          setLocaleState(loc)
          try {
            localStorage.setItem(LOCALE_STORAGE_KEY, loc)
          } catch {
            // ignore
          }
          document.documentElement.lang = loc
        } else {
          const nav = normalizeLocale(
            typeof navigator !== "undefined" ? navigator.language : DEFAULT_LOCALE,
          )
          setLocaleState(nav)
          document.documentElement.lang = nav
        }
      })
      .catch(() => {
        if (cancelled) return
        const nav = normalizeLocale(
          typeof navigator !== "undefined" ? navigator.language : DEFAULT_LOCALE,
        )
        setLocaleState(nav)
        document.documentElement.lang = nav
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider")
  }
  return ctx
}

/** Safe for components outside provider (falls back to English). */
export function useI18nOptional(): I18nContextValue | null {
  return useContext(I18nContext)
}
