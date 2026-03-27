"use client"

import type { ContentTypeFilter } from "@/lib/filters"

/** Content type filter bar — ONLY updates contentType. Does NOT touch category. */
const OPTIONS: { id: ContentTypeFilter; label: string; hint: string }[] = [
  { id: "all", label: "All", hint: "Real and AI" },
  { id: "real", label: "Real", hint: "Camera & live" },
  { id: "ai", label: "AI", hint: "AI Creator Studio" },
]

export default function ContentOriginBar({
  value,
  onChange,
}: {
  value: ContentTypeFilter
  onChange: (next: ContentTypeFilter) => void
}) {
  return (
    <div className="pt-3">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-white/45">
          Content
        </span>
        <div className="flex flex-wrap gap-1.5">
          {OPTIONS.map((o) => {
            const active = o.id === value
            return (
              <button
                key={o.id}
                type="button"
                title={o.hint}
                onClick={() => onChange(o.id)}
                className={[
                  "rounded-full px-3 py-1.5 text-xs font-semibold transition ts-focus-ring",
                  active
                    ? o.id === "ai"
                      ? "bg-violet-600/90 text-white ring-1 ring-violet-400/40"
                      : "ts-btn-gradient-accent text-white shadow-[0_0_0_1px_rgba(236,72,153,0.2)]"
                    : "bg-white/5 text-white/65 hover:bg-white/10 hover:text-white",
                ].join(" ")}
              >
                {o.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
