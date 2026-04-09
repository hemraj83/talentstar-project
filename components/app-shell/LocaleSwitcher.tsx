"use client"

import { useI18n } from "@/components/providers/I18nProvider"
import { LOCALES, type Locale } from "@/lib/i18n"

const LABELS: Record<Locale, string> = {
  en: "EN",
  hi: "हि",
  gu: "ગુ",
}

export default function LocaleSwitcher() {
  const { locale, setLocale, t } = useI18n()

  return (
    <label className="flex items-center gap-1.5 text-xs text-[var(--ts-text-2)]">
      <span className="sr-only">{t("language.label")}</span>
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className="cursor-pointer rounded-[var(--ts-radius)] border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-medium text-white focus:border-[var(--ts-primary)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--ts-primary)]/20"
        aria-label={t("language.label")}
        suppressHydrationWarning
      >
        {LOCALES.map((loc) => (
          <option key={loc} value={loc}>
            {LABELS[loc]}
          </option>
        ))}
      </select>
    </label>
  )
}
