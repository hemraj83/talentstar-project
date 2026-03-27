"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import ShortVideoCard, { type ShortVideo } from "@/components/ShortVideoCard"
import useAnonUserId from "@/lib/useAnonUserId"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import { devWarn, safeScrollIntoView } from "@/lib/uxSafe"
import { creators } from "@/data/videos"
import type { TalentVideo } from "@/lib/types"

function talentToShort(v: TalentVideo): ShortVideo {
  const creator = creators.find((c) => c.id === v.creatorId)
  return {
    id: v.id,
    videoUrl: v.videoUrl,
    user: { handle: creator?.handle ?? "creator" },
    likes: v.stats.likes,
    comments: v.stats.comments,
    caption: v.title,
    music: "♪ Original audio",
    category: v.category,
    durationSeconds: v.durationSeconds,
    contentType: v.contentType,
  }
}

export default function FYPPlayer({ initialVideos }: { initialVideos: TalentVideo[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const userId = useAnonUserId()
  const [items, setItems] = useState<ShortVideo[]>(() => initialVideos.map(talentToShort))
  const [activeIndex, setActiveIndex] = useState(0)
  const [loading, setLoading] = useState(false)
  const offsetRef = useRef(initialVideos.length)
  const loadingRef = useRef(false)

  const fetchMore = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    try {
      const exclude = items.map((i) => i.id).join(",")
      const params = new URLSearchParams()
      params.set("offset", String(offsetRef.current))
      params.set("limit", "5")
      if (userId) params.set("userId", userId)
      if (exclude) params.set("exclude", exclude)

      const res = await fetch(`/api/feed/for-you?${params.toString()}`, {
        cache: "no-store",
        credentials: CREDENTIALS_INCLUDE,
      })
      if (!res.ok) return
      const data = (await res.json()) as { videos?: TalentVideo[]; hasMore?: boolean }
      const list = Array.isArray(data.videos) ? data.videos : []
      const newShorts = list.map(talentToShort)
      if (newShorts.length) {
        setItems((prev) => [...prev, ...newShorts])
        offsetRef.current += newShorts.length
      }
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [items, userId])

  useEffect(() => {
    setItems(initialVideos.map(talentToShort))
    offsetRef.current = initialVideos.length
  }, [initialVideos])

  useEffect(() => {
    if (items.length - activeIndex <= 2) {
      void fetchMore()
    }
  }, [activeIndex, items.length, fetchMore])

  useEffect(() => {
    const root = containerRef.current
    if (!root) return

    const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-fyp-idx]"))
    if (!nodes.length) return

    const io = new IntersectionObserver(
      (entries) => {
        const best = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => (b.intersectionRatio ?? 0) - (a.intersectionRatio ?? 0))[0]
        const idx = best?.target ? Number((best.target as HTMLElement).dataset.fypIdx) : NaN
        if (!Number.isNaN(idx)) setActiveIndex(idx)
      },
      { root, threshold: [0.55, 0.7, 0.85] },
    )

    for (const n of nodes) io.observe(n)
    return () => io.disconnect()
  }, [items.length])

  const touchRef = useRef<{ y: number; t: number } | null>(null)
  function onTouchStart(e: React.TouchEvent) {
    touchRef.current = { y: e.touches[0]?.clientY ?? 0, t: Date.now() }
  }
  function onTouchEnd(e: React.TouchEvent) {
    const start = touchRef.current
    touchRef.current = null
    if (!start) return
    const endY = e.changedTouches[0]?.clientY ?? start.y
    const dy = endY - start.y
    const dt = Date.now() - start.t
    if (dt > 600) return
    if (Math.abs(dy) < 70) return
    scrollToIndex(activeIndex + (dy < 0 ? 1 : -1))
  }

  const scrollToIndex = useCallback(
    (next: number) => {
      const el = containerRef.current
      if (!el) return
      const idx = Math.max(0, Math.min(next, items.length - 1))
      const node = el.querySelector<HTMLElement>(`[data-fyp-idx="${idx}"]`)
      if (!node) {
        devWarn("[ts-scroll] FYP: target row missing", { idx })
        return
      }
      safeScrollIntoView(node, { behavior: "smooth", block: "start" }, { maxRetries: 2, delayMs: 48 })
    },
    [items.length],
  )

  const preloadedSet = useMemo(
    () => new Set([activeIndex, activeIndex + 1, activeIndex + 2]),
    [activeIndex],
  )

  return (
    <div className="relative">
      <div className="mx-auto w-full max-w-[520px]">
        <div
          ref={containerRef}
          className="h-[calc(100svh-92px)] w-full snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-3xl border border-white/10 bg-black/30 shadow-[0_20px_80px_rgba(0,0,0,0.6)] ts-scrollbar scroll-smooth [touch-action:pan-y]"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {items.map((it, idx) => (
            <div key={it.id + idx} data-fyp-idx={idx}>
              <ShortVideoCard
                item={it}
                isActive={idx === activeIndex}
                shouldPreload={preloadedSet.has(idx)}
                nextVideoUrl={items[idx + 1]?.videoUrl ?? null}
                onEnded={() => scrollToIndex(idx + 1)}
              />
            </div>
          ))}
          {loading && items.length > 0 && (
            <div className="flex h-32 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
