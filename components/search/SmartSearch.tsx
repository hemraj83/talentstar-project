"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useMounted } from "@/hooks/useMounted"
import { useRouter } from "next/navigation"
import { FaMicrophone, FaSearch } from "react-icons/fa"

const RECENT_KEY = "talentstar-search-recent"
const DEBOUNCE_MS = 300

const TRENDING = ["Singing", "Dance", "AI Studio", "Live", "Shorts", "Limitless"]
const MOCK_SUGGESTIONS = [
  "trending creators",
  "live streams tonight",
  "AI generated dance",
  "limitless talent stories",
  "upload vertical short",
]

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string").slice(0, 8) : []
  } catch {
    return []
  }
}

function saveRecent(q: string) {
  const t = q.trim()
  if (t.length < 2) return
  try {
    const prev = loadRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())
    localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...prev].slice(0, 8)))
  } catch {
    /* ignore */
  }
}

export default function SmartSearch() {
  const router = useRouter()
  const mounted = useMounted()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [debounced, setDebounced] = useState("")
  const [recent, setRecent] = useState<string[]>([])
  const [hi, setHi] = useState(0)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    if (!mounted || !open) return
    setRecent(loadRecent())
  }, [open, mounted])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onDoc)
    return () => document.removeEventListener("mousedown", onDoc)
  }, [])

  const suggestions = useMemo(() => {
    const base = [...MOCK_SUGGESTIONS]
    if (debounced.trim().length > 0) {
      base.unshift(
        ...TRENDING.filter((k) => k.toLowerCase().includes(debounced.toLowerCase())).map(
          (k) => `Search ${k}`,
        ),
      )
    }
    return [...new Set(base)].slice(0, 8)
  }, [debounced])

  /** Flat keyboard list: recent rows then suggestion rows (matches visual order below trending chips). */
  const navList = useMemo(
    () => [...recent.map((r) => ({ kind: "recent" as const, label: r })), ...suggestions.map((s) => ({ kind: "suggest" as const, label: s }))],
    [recent, suggestions],
  )

  useEffect(() => {
    setHi(0)
  }, [debounced, open, navList.length])

  const go = useCallback(
    (term: string) => {
      const t = term.trim()
      if (t.length < 1) return
      saveRecent(t.replace(/^Search /, ""))
      setOpen(false)
      router.push(`/categories`)
    },
    [router],
  )

  const panelOpen = mounted && open

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setOpen(true)
      setHi((i) => Math.min(i + 1, Math.max(navList.length - 1, 0)))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setOpen(true)
      setHi((i) => Math.max(i - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      const row = navList[hi]
      if (row) go(row.kind === "suggest" ? row.label.replace(/^Search /, "") : row.label)
      else go(q)
    } else if (e.key === "Escape") {
      setOpen(false)
    }
  }

  return (
    <div
      ref={rootRef}
      className={`relative w-full flex-1 transition-all duration-300 ${panelOpen ? "max-w-2xl" : "max-w-xl"}`}
    >
      <div
        className={[
          "flex w-full items-center gap-3 rounded-[var(--ts-radius)] border border-white/[0.1] bg-white/[0.05] px-4 py-2.5 shadow-[0_12px_40px_-22px_rgba(0,0,0,0.85)] backdrop-blur-xl backdrop-saturate-150 transition",
          panelOpen
            ? "border-[var(--ts-primary)]/45 ring-2 ring-[var(--ts-primary)]/22 shadow-[0_20px_50px_-18px_rgba(236,72,153,0.45)]"
            : "focus-within:border-[var(--ts-primary)]/32 focus-within:ring-2 focus-within:ring-[var(--ts-primary)]/18",
        ].join(" ")}
      >
        <FaSearch className="h-4 w-4 shrink-0 text-[var(--ts-text-2)]" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="w-full bg-transparent text-sm text-white placeholder:text-[var(--ts-text-2)] focus:outline-none"
          placeholder="Search creators, talents, categories..."
          aria-label="Search"
          autoComplete="off"
          role="combobox"
          aria-expanded={panelOpen}
          suppressHydrationWarning
        />
        <button
          type="button"
          title="Voice search (coming soon)"
          className="shrink-0 rounded-lg p-1.5 text-white/40 transition hover:bg-white/10 hover:text-white/80"
          aria-label="Voice search"
          onClick={() => setOpen(true)}
          suppressHydrationWarning
        >
          <FaMicrophone className="h-4 w-4" />
        </button>
      </div>

      {panelOpen ? (
        <div
          className="absolute left-0 right-0 top-full z-[60] mt-2 max-h-[min(70vh,420px)] overflow-auto rounded-xl border border-white/[0.1] bg-[color-mix(in_srgb,var(--ts-bg-2)_88%,transparent)] py-2 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.75)] backdrop-blur-2xl backdrop-saturate-150"
          role="listbox"
        >
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
            Trending keywords
          </div>
          <div className="flex flex-wrap gap-1.5 px-3 pb-2">
            {TRENDING.map((k) => (
              <button
                key={k}
                type="button"
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/80 transition hover:border-[var(--ts-primary)]/30 hover:bg-white/10"
                onClick={() => go(k)}
              >
                {k}
              </button>
            ))}
          </div>
          {recent.length > 0 ? (
            <>
              <div className="px-3 pb-2 pt-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
                Recent
              </div>
              <ul className="px-1">
                {recent.map((r, i) => (
                  <li key={r}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={hi === i}
                      className={`flex w-full rounded-lg px-3 py-2 text-left text-sm ${
                        hi === i ? "bg-white/10 text-white" : "text-white/80 hover:bg-white/5"
                      }`}
                      onClick={() => go(r)}
                    >
                      {r}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <div className="px-3 pb-2 pt-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
            Suggestions
          </div>
          <ul className="px-1 pb-2">
            {suggestions.map((s, j) => {
              const idx = recent.length + j
              return (
                <li key={s}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={hi === idx}
                    className={`flex w-full rounded-lg px-3 py-2 text-left text-sm ${
                      hi === idx ? "bg-white/10 text-white" : "text-white/80 hover:bg-white/5"
                    }`}
                    onClick={() => go(s.replace(/^Search /, ""))}
                  >
                    {s}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="border-t border-white/5 px-3 py-2 text-[10px] text-white/35">
            ↑↓ Enter · Esc close · Results open Categories hub (API-ready)
          </div>
        </div>
      ) : null}
    </div>
  )
}
