"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import ShortVideoCard, { type ShortVideo } from "@/components/ShortVideoCard"
import useAnonUserId from "@/lib/useAnonUserId"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import { devWarn, scrollBehaviorForFeed } from "@/lib/uxSafe"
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
  const itemsRef = useRef(items)
  const rowHRef = useRef(0)
  const [rowH, setRowH] = useState(0)
  const rafScrollRef = useRef<number | null>(null)
  const lastNeighborBoostKeyRef = useRef("")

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
    itemsRef.current = items
  }, [items])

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
      const h = el.clientHeight
      rowHRef.current = h
      setRowH(h)
    }
    updateRowH()

    const onScroll = () => {
      if (rafScrollRef.current) return
      rafScrollRef.current = window.requestAnimationFrame(() => {
        rafScrollRef.current = null
        const h = rowHRef.current || el.clientHeight
        if (!h) return
        const len = itemsRef.current.length
        if (len === 0) return
        const idx = Math.max(0, Math.min(len - 1, Math.round(el.scrollTop / h)))
        if (idx !== activeIndexRef.current) {
          activeIndexRef.current = idx
          setActiveIndex(idx)
        }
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
    scrollToIndex(activeIndexRef.current + (dy < 0 ? 1 : -1), { instant: false })
  }

  const scrollToIndex = useCallback((next: number, opts?: { instant?: boolean }) => {
    const el = containerRef.current
    if (!el) return
    const idx = Math.max(0, Math.min(next, itemsRef.current.length - 1))
    const h = rowHRef.current || el.clientHeight
    if (!h) {
      devWarn("[ts-scroll] FYP: row height missing", { idx })
      return
    }
    el.scrollTo({ top: idx * h, behavior: scrollBehaviorForFeed(opts) })
  }, [])

  const preloadedSet = useMemo(() => {
    const s = new Set<number>()
    for (let o = -2; o <= 2; o++) {
      const i = activeIndex + o
      if (i >= 0) s.add(i)
    }
    return s
  }, [activeIndex])

  useEffect(() => {
    const root = containerRef.current
    const list = itemsRef.current
    if (!root || list.length === 0) return
    const boostKey = `${activeIndex}|${list.length}`
    if (lastNeighborBoostKeyRef.current === boostKey) return
    lastNeighborBoostKeyRef.current = boostKey

    const boost = (slideIdx: number) => {
      if (slideIdx < 0 || slideIdx >= list.length || slideIdx === activeIndex) return
      const wrap = root.querySelector(`[data-fyp-idx="${slideIdx}"]`)
      const v = wrap?.querySelector("video") as HTMLVideoElement | null
      if (!v) return
      try {
        v.preload = "auto"
        v.load()
      } catch (e) {
        devWarn("[FYP] neighbor preload failed", { slideIdx, e })
      }
    }
    boost(activeIndex - 2)
    boost(activeIndex - 1)
    boost(activeIndex + 1)
    boost(activeIndex + 2)
  }, [activeIndex, items.length])

  useEffect(() => {
    const root = containerRef.current
    const list = itemsRef.current
    if (!root || list.length === 0) return
    const targets = [activeIndex + 2, activeIndex + 3, activeIndex - 2].filter(
      (t) => t >= 0 && t < list.length && t !== activeIndex,
    )
    if (!targets.length) return

    const run = () => {
      for (const target of targets) {
        const wrap = root.querySelector(`[data-fyp-idx="${target}"]`)
        const v = wrap?.querySelector("video") as HTMLVideoElement | null
        if (!v) continue
        try {
          v.preload = "auto"
          v.load()
        } catch {
          /* noop */
        }
      }
    }

    let cancel: (() => void) | undefined
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 900 })
      cancel = () => window.cancelIdleCallback(id)
    } else {
      const tid = window.setTimeout(run, 320)
      cancel = () => window.clearTimeout(tid)
    }
    return () => cancel?.()
  }, [activeIndex, items.length])
  const startIdx = Math.max(0, activeIndex - WINDOW)
  const endIdx = Math.min(items.length - 1, activeIndex + WINDOW)
  const visible = items.slice(startIdx, endIdx + 1)
  const topPad = rowH ? startIdx * rowH : 0
  const bottomPad = rowH ? Math.max(0, (items.length - (endIdx + 1)) * rowH) : 0

  const slideHeightClass =
    "h-[var(--ts-shorts-viewport-h)] min-h-[var(--ts-shorts-viewport-h)] shrink-0"

  return (
    <div className="relative">
      <div className="mx-auto w-full max-w-full sm:max-w-[min(100%,540px)]">
        <div
          ref={containerRef}
          className="h-[var(--ts-shorts-viewport-h)] w-full snap-y snap-mandatory overflow-y-auto overscroll-y-contain rounded-none border-0 bg-black/40 shadow-none [-webkit-overflow-scrolling:touch] scroll-smooth sm:rounded-3xl sm:border sm:border-white/10 sm:shadow-[0_20px_80px_rgba(0,0,0,0.6)] ts-scrollbar [touch-action:pan-y]"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div style={{ height: topPad }} aria-hidden />
          {visible.map((it, i) => {
            const idx = startIdx + i
            return (
              <div
                key={it.id + idx}
                data-fyp-idx={idx}
                className={`snap-start snap-always [scroll-snap-stop:always] ${slideHeightClass}`}
              >
                <ShortVideoCard
                  edgeToEdge
                  item={it}
                  isActive={idx === activeIndex}
                  shouldPreload={preloadedSet.has(idx)}
                  onEnded={() => scrollToIndex(idx + 1, { instant: false })}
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
