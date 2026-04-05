"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import useAnonUserId from "@/lib/useAnonUserId"
import type { StatusItem } from "@/components/status/types"

import StatusViewer from "@/components/status/StatusViewer"

const AVATAR_PX = 60
const INNER_IMG = 52

export default function StatusBar() {
  const userId = useAnonUserId()
  const [items, setItems] = useState<StatusItem[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [startIndex, setStartIndex] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    ;(async () => {
      try {
        const p = new URLSearchParams()
        if (userId) p.set("userId", userId)
        const res = await fetch(`/api/status/feed?${p.toString()}`)
        if (!res.ok) return
        const data = (await res.json()) as { statuses: StatusItem[] }
        if (cancelled) return
        setItems(Array.isArray(data.statuses) ? data.statuses : [])
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId])

  useEffect(() => {
    if (open) return
    let cancelled = false
    setLoading(true)
    ;(async () => {
      try {
        const p = new URLSearchParams()
        if (userId) p.set("userId", userId)
        const res = await fetch(`/api/status/feed?${p.toString()}`)
        if (!res.ok) return
        const data = (await res.json()) as { statuses: StatusItem[] }
        if (cancelled) return
        setItems(Array.isArray(data.statuses) ? data.statuses : [])
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, userId])

  const ordered = useMemo(() => items.slice(0, 20), [items])
  const unseenItems = ordered

  if (open) {
    return (
      <StatusViewer
        key={`status_viewer_${startIndex}`}
        items={unseenItems}
        startIndex={startIndex}
        onClose={() => setOpen(false)}
      />
    )
  }

  return (
    <div className="border-b border-white/[0.06] py-2">
      <div className="flex items-center gap-1 overflow-x-auto overscroll-contain ts-scrollbar pb-0.5 [-ms-overflow-style:none] [scrollbar-width:thin]">
        <Link
          href="/status/upload"
          className="group flex shrink-0 flex-col items-center gap-1.5 ts-focus-ring"
          aria-label="Add Status"
          style={{ width: AVATAR_PX }}
        >
          <div
            className="grid place-items-center rounded-full bg-zinc-800/80 ring-2 ring-dashed ring-white/15 transition group-hover:bg-zinc-800 group-hover:ring-white/25"
            style={{ width: AVATAR_PX, height: AVATAR_PX }}
          >
            <span className="text-xl font-bold text-[var(--ts-primary)]">+</span>
          </div>
          <span className="max-w-[60px] truncate text-center text-[10px] font-semibold text-zinc-400">
            Add
          </span>
        </Link>

        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex shrink-0 flex-col items-center gap-1.5" style={{ width: AVATAR_PX }}>
                <div
                  className="rounded-full ts-skeleton ring-1 ring-[var(--ts-border-card)]"
                  style={{ width: AVATAR_PX, height: AVATAR_PX }}
                />
              </div>
            ))
          : ordered.map((it, idx) => {
              const ringOuter = it.seen
                ? "bg-zinc-600/40 ring-2 ring-zinc-600/50"
                : "bg-gradient-to-br from-[#ec4899] to-[#a855f7] p-[3px] ring-0"
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => {
                    setStartIndex(idx)
                    setOpen(true)
                  }}
                  className="group flex shrink-0 flex-col items-center gap-1.5 ts-focus-ring"
                  style={{ width: AVATAR_PX }}
                >
                  <div
                    className={[
                      "rounded-full transition",
                      ringOuter,
                      !it.seen ? "group-hover:scale-[1.02]" : "opacity-90 group-hover:opacity-100",
                    ].join(" ")}
                    style={{ width: AVATAR_PX, height: AVATAR_PX }}
                  >
                    <div className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-[var(--ts-bg)] p-[3px]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={it.creator.avatarUrl}
                        alt=""
                        loading="lazy"
                        className="rounded-full object-cover"
                        style={{ width: INNER_IMG, height: INNER_IMG }}
                      />
                    </div>
                  </div>
                  <span className="max-w-[60px] truncate text-center text-[10px] font-semibold text-zinc-400">
                    {it.creator.handle}
                  </span>
                </button>
              )
            })}
      </div>
    </div>
  )
}
