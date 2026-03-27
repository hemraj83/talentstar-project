"use client"

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** Highlights all whitespace-separated keywords in text (case-insensitive). */
export function HighlightSearch({ text, query }: { text: string; query: string }) {
  const rawTerms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 0)
  if (rawTerms.length === 0) return <>{text}</>

  const pattern = new RegExp(`(${rawTerms.map(escapeRegex).join("|")})`, "gi")
  const parts = text.split(pattern)
  return (
    <>
      {parts.map((part, i) => {
        const isMatch = rawTerms.some((t) => part.toLowerCase() === t)
        if (!isMatch) return <span key={i}>{part}</span>
        return (
          <mark
            key={i}
            className="rounded bg-amber-500/35 px-0.5 font-medium text-[var(--ts-accent-gold)]"
          >
            {part}
          </mark>
        )
      })}
    </>
  )
}
