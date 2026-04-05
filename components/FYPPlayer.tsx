"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import ShortVideoCard, { type ShortVideo } from "@/components/ShortVideoCard"
import useAnonUserId from "@/lib/useAnonUserId"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import { devWarn } from "@/lib/uxSafe"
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
  const activeIndexRef = useRef(0)
  const rowHRef = useRef(0)
  const rafScrollRef = useRef<number | null>(null)

  const BATCH = 12
  const KEEP_MAX = 48
  const WINDOW = 2

  const fetchMore = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    try {
      const exclude = items.map((i) => i.id).join(",")
      const params = new URLSearchParams()
      params.set("offset", String(offsetRef.current))
      params.set("limit", String(BATCH))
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
        setItems((prev) => {
          const merged = prev.concat(newShorts)
          if (merged.length <= KEEP_MAX) return merged
          const overflow = merged.length - KEEP_MAX
          const trimmed = merged.slice(overflow)
          queueMicrotask(() => {
            const el = containerRef.current
            const h = rowHRef.current
            if (!el || !h) return
            el.scrollTop = Math.max(0, el.scrollTop - overflow * h)
            setActiveIndex((x) => Math.max(0, x - overflow))
          })
          return trimmed
        })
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
    setActiveIndex(0)
    if (containerRef.current) containerRef.current.scrollTop = 0
  }, [initialVideos])

  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  useEffect(() => {
    if (items.length - activeIndex <= 2) {
      void fetchMore()
    }
  }, [activeIndex, items.length, fetchMore])

  // Scroll-based active index (cheap; no heavy observers across many nodes)
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const updateRowH = () => {
      rowHRef.current = el.clientHeight
    }
    updateRowH()

    const onScroll = () => {
      if (rafScrollRef.current) return
      rafScrollRef.current = window.requestAnimationFrame(() => {
        rafScrollRef.current = null
        const h = rowHRef.current || el.clientHeight
        if (!h) return
        const idx = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / h)))
        if (idx !== activeIndexRef.current) setActiveIndex(idx)
      })
    }

    el.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", updateRowH, { passive: true } as AddEventListenerOptions)
    return () => {
      el.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", updateRowH as EventListener)
      if (rafScrollRef.current) window.cancelAnimationFrame(rafScrollRef.current)
      rafScrollRef.current = null
    }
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
      const h = rowHRef.current || el.clientHeight
      if (!h) {
        devWarn("[ts-scroll] FYP: row height missing", { idx })
        return
      }
      el.scrollTo({ top: idx * h, behavior: "smooth" })
    },
    [items.length],
  )

  const preloadedSet = useMemo(
    () => new Set([activeIndex, activeIndex + 1, activeIndex + 2]),
    [activeIndex],
  )

  const rowH = rowHRef.current || 0
  const startIdx = Math.max(0, activeIndex - WINDOW)
  const endIdx = Math.min(items.length - 1, activeIndex + WINDOW)
  const visible = items.slice(startIdx, endIdx + 1)
  const topPad = rowH ? startIdx * rowH : 0
  const bottomPad = rowH ? Math.max(0, (items.length - (endIdx + 1)) * rowH) : 0

  return (
    <div className="relative">
      <div className="mx-auto w-full max-w-[520px]">
        <div
          ref={containerRef}
          className="h-[calc(100svh-92px)] w-full snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-3xl border border-white/10 bg-black/30 shadow-[0_20px_80px_rgba(0,0,0,0.6)] ts-scrollbar scroll-smooth [touch-action:pan-y]"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div style={{ height: topPad }} aria-hidden />
          {visible.map((it, i) => {
            const idx = startIdx + i
            return (
              <div key={it.id + idx} data-fyp-idx={idx}>
                <ShortVideoCard
                  item={it}
                  isActive={idx === activeIndex}
                  shouldPreload={preloadedSet.has(idx)}
                  onEnded={() => scrollToIndex(idx + 1)}
                />
              </div>
            )
          })}
          <div style={{ height: bottomPad }} aria-hidden />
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
