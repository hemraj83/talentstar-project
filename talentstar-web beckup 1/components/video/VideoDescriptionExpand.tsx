"use client"

import { useLayoutEffect, useRef, useState } from "react"

const COLLAPSED_LINES = 3

export default function VideoDescriptionExpand({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false)
  const [clampable, setClampable] = useState(false)
  const measureRef = useRef<HTMLParagraphElement>(null)

  useLayoutEffect(() => {
    const el = measureRef.current
    if (!el) return
    const full = el.scrollHeight
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 20
    const maxH = lineHeight * COLLAPSED_LINES + 2
    setClampable(full > maxH)
  }, [text])

  if (!text.trim()) return null

  return (
    <div className="mt-1">
      <p
        ref={measureRef}
        className={`text-sm text-[var(--ts-text-2)] ${!expanded && clampable ? "line-clamp-3" : ""}`}
      >
        {text}
      </p>
      {clampable ? (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 text-xs font-semibold text-[var(--ts-primary)] hover:underline ts-focus-ring"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
    </div>
  )
}
