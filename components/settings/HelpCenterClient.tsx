"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { FaChevronDown, FaSearch } from "react-icons/fa"
import { useI18n } from "@/components/providers/I18nProvider"
import { HighlightSearch } from "@/components/help/HighlightSearch"

type HelpItem = { id: string; title: string; body: string }
type HelpSection = { key: string; sectionTitle: string; items: HelpItem[] }

function normalizeSearch(s: string): string {
  return s.trim().toLowerCase()
}

export default function HelpCenterClient() {
  const { t, locale } = useI18n()
  const [query, setQuery] = useState("")
  const [sections, setSections] = useState<HelpSection[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const versionRef = useRef<number | null>(null)

  const fetchHelp = useCallback(async () => {
    try {
      const res = await fetch(`/api/help?locale=${encodeURIComponent(locale)}`)
      if (!res.ok) throw new Error("load failed")
      const data = (await res.json()) as { helpVersion?: number; sections?: HelpSection[] }
      const v = typeof data.helpVersion === "number" ? data.helpVersion : 0
      versionRef.current = v
      setSections(Array.isArray(data.sections) ? data.sections : [])
      setLoadError(null)
    } catch {
      setLoadError("offline")
    }
  }, [locale])

  useEffect(() => {
    void fetchHelp()
  }, [fetchHelp])

  useEffect(() => {
    let cancelled = false
    const tick = async () => {
      try {
        const res = await fetch("/api/help/version")
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { helpVersion?: number }
        const v = data.helpVersion
        if (typeof v !== "number") return
        const prev = versionRef.current
        if (prev !== null && v !== prev) {
          void fetchHelp()
        }
        versionRef.current = v
      } catch {
        // ignore
      }
    }
    const id = window.setInterval(tick, 30_000)
    void tick()
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [fetchHelp])

  const [open, setOpen] = useState<Record<string, boolean>>({})

  useEffect(() => {
    setOpen((prev) => {
      const next = { ...prev }
      for (const s of sections) {
        if (next[s.key] === undefined) next[s.key] = s.key === "wallet"
      }
      return next
    })
  }, [sections])

  const filtered = useMemo(() => {
    const q = normalizeSearch(query)
    if (!q) return sections
    return sections
      .map((sec) => {
        const items = sec.items.filter((it) => {
          const hay = normalizeSearch(`${it.title} ${it.body} ${sec.sectionTitle}`)
          return hay.includes(q)
        })
        const secMatch = normalizeSearch(sec.sectionTitle).includes(q)
        if (secMatch || items.length > 0) {
          return { ...sec, items: secMatch ? sec.items : items }
        }
        return null
      })
      .filter(Boolean) as HelpSection[]
  }, [sections, query])

  const toggle = (key: string) => {
    setOpen((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link
          href="/settings"
          className="text-sm font-medium text-[var(--ts-text-2)] transition hover:text-[var(--ts-primary)]"
        >
          {t("helpCenter.backToSettings")}
        </Link>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t("helpCenter.pageTitle")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ts-text-2)]">
          {t("helpCenter.pageSubtitle")}
        </p>
      </div>

      {loadError && (
        <p className="rounded-[var(--ts-radius)] border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-200/90">
          Help content could not be refreshed. Showing last loaded content if any.
        </p>
      )}

      <div className="relative">
        <FaSearch
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ts-text-2)]"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("helpCenter.searchPlaceholder")}
          className="w-full rounded-[var(--ts-radius)] border border-white/10 bg-white/5 py-3 pl-11 pr-4 text-sm text-white placeholder:text-[var(--ts-text-2)] focus:border-[var(--ts-primary)]/35 focus:outline-none focus:ring-2 focus:ring-[var(--ts-primary)]/20"
          aria-label={t("helpCenter.searchPlaceholder")}
        />
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <p className="rounded-[var(--ts-radius)] border border-white/10 bg-[var(--ts-bg-card)] px-5 py-8 text-center text-sm text-[var(--ts-text-2)]">
            {t("helpCenter.noResults")}
          </p>
        ) : (
          filtered.map((sec) => {
            const expanded = open[sec.key] ?? false
            return (
              <article
                key={sec.key}
                className="overflow-hidden rounded-[var(--ts-radius)] border border-white/10 bg-[var(--ts-bg-card)] shadow-[0_4px_24px_rgba(0,0,0,0.35)] transition-[border-color] hover:border-white/[0.12]"
              >
                <button
                  type="button"
                  onClick={() => toggle(sec.key)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-white/[0.03] ts-focus-ring"
                  aria-expanded={expanded}
                >
                  <span className="text-base font-semibold text-white">
                    <HighlightSearch text={sec.sectionTitle} query={query} />
                  </span>
                  <FaChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--ts-text-2)] transition-transform ${
                      expanded ? "rotate-180" : ""
                    }`}
                    aria-hidden
                  />
                </button>
                {expanded && (
                  <div className="border-t border-white/10 px-5 pb-5 pt-3">
                    <div className="space-y-6">
                      {sec.items.map((it) => {
                        const paragraphs = it.body.split(/\n\n+/).filter(Boolean)
                        return (
                          <div key={it.id} className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                            <h3 className="text-sm font-semibold text-white">
                              <HighlightSearch text={it.title} query={query} />
                            </h3>
                            <div className="mt-2 space-y-3 text-sm leading-relaxed text-white/80">
                              {paragraphs.map((p, i) => (
                                <p key={i}>
                                  <HighlightSearch text={p} query={query} />
                                </p>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </article>
            )
          })
        )}
      </div>
    </div>
  )
}
