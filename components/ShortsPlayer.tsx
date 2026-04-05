"use client"

import type { MutableRefObject } from "react"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import ShortVideoCard, { type ShortVideo } from "@/components/ShortVideoCard"
import { devWarn, scrollBehaviorForFeed } from "@/lib/uxSafe"

const BATCH = 12
const KEEP_MAX = 42
const WINDOW = 2

function pullBatch(src: ShortVideo[], cursorRef: MutableRefObject<number>, count: number): ShortVideo[] {
  if (!src.length) return []
  const out: ShortVideo[] = []
  for (let i = 0; i < count; i++) {
    const idx = cursorRef.current % src.length
    out.push(src[idx]!)
    cursorRef.current += 1
  }
  return out
}

function firstBatchFromSource(src: ShortVideo[], count: number): ShortVideo[] {
  if (!src.length) return []
  const out: ShortVideo[] = []
  for (let i = 0; i < count; i++) {
    out.push(src[i % src.length]!)
  }
  return out
}

export default function ShortsPlayer({
  initialItems,
}: {
  initialItems: ShortVideo[]
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const activeIndexRef = useRef(0)
  const itemsRef = useRef<ShortVideo[]>([])
  const sourceRef = useRef<ShortVideo[]>(initialItems)
  const cursorRef = useRef(0)
  const lastNeighborBoostKeyRef = useRef("")

  const [items, setItems] = useState<ShortVideo[]>(() =>
    firstBatchFromSource(Array.isArray(initialItems) ? initialItems : [], BATCH),
  )
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  const appendNextBatch = useCallback(() => {
    const src = sourceRef.current
    if (!src.length) return
    const next = pullBatch(src, cursorRef, BATCH)
    setItems((prev) => {
      const merged = prev.concat(next)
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
  }, [])

  const wheelLockRef = useRef(false)
  const rowHRef = useRef(0)
  /** Mirrors `rowHRef` for layout math during render (ref alone trips `react-hooks/refs`). */
  const [rowH, setRowH] = useState(0)
  const rafScrollRef = useRef<number | null>(null)

  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  // Reset virtualized list when the Shorts source set changes (must stay layout: scroll snap).
  /* eslint-disable react-hooks/set-state-in-effect -- single sync reset from props, not cascading UI */
  useLayoutEffect(() => {
    sourceRef.current = Array.isArray(initialItems) ? initialItems : []
    cursorRef.current = 0
    const src = sourceRef.current
    if (!src.length) {
      setItems([])
      setActiveIndex(0)
      activeIndexRef.current = 0
      return
    }
    const first = pullBatch(src, cursorRef, BATCH)
    setItems(first)
    setActiveIndex(0)
    activeIndexRef.current = 0
  }, [initialItems])
  /* eslint-enable react-hooks/set-state-in-effect */

  const scrollToIndex = useCallback((next: number, opts?: { instant?: boolean }) => {
    const el = containerRef.current
    if (!el) return
    const idx = Math.max(0, Math.min(next, itemsRef.current.length - 1))
    const h = rowHRef.current || el.clientHeight
    if (!h) {
      devWarn("[ts-scroll] Shorts: row height missing", { idx })
      return
    }
    el.scrollTo({ top: idx * h, behavior: scrollBehaviorForFeed(opts) })
  }, [])

  const handleActiveVideoError = useCallback(
    (idx: number) => {
      if (idx !== activeIndexRef.current) return
      const list = itemsRef.current
      const id = list[idx]?.id
      devWarn("[Shorts] skipped broken video", { index: idx, id })
      const next = idx + 1
      if (next < list.length) {
        queueMicrotask(() => scrollToIndex(next, { instant: true }))
      }
    },
    [scrollToIndex],
  )

  const onWheel = useCallback(
    (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 24) return
      e.preventDefault()
      if (wheelLockRef.current) return
      wheelLockRef.current = true
      window.setTimeout(() => {
        wheelLockRef.current = false
      }, 450)
      const dir = e.deltaY > 0 ? 1 : -1
      scrollToIndex(activeIndexRef.current + dir, { instant: true })
    },
    [scrollToIndex],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [onWheel])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return
      if (e.key === "ArrowDown" || e.key === "j" || e.key === "J") {
        e.preventDefault()
        scrollToIndex(activeIndexRef.current + 1, { instant: false })
      } else if (e.key === "ArrowUp" || e.key === "k" || e.key === "K") {
        e.preventDefault()
        scrollToIndex(activeIndexRef.current - 1, { instant: false })
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [scrollToIndex])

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
  const onTouchStart = useCallback((e: React.TouchEvent) => {
    touchRef.current = { y: e.touches[0]?.clientY ?? 0, t: Date.now() }
  }, [])
  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const start = touchRef.current
      touchRef.current = null
      if (!start) return
      const endY = e.changedTouches[0]?.clientY ?? start.y
      const dy = endY - start.y
      const dt = Date.now() - start.t
      if (dt > 700) return
      if (Math.abs(dy) < 48) return
      scrollToIndex(activeIndexRef.current + (dy < 0 ? 1 : -1), { instant: false })
    },
    [scrollToIndex],
  )

  /** React preload: active ±2 (bounded) — next/prev clips warm faster */
  const heavyPreloadSet = useMemo(() => {
    const s = new Set<number>()
    for (let o = -2; o <= 2; o++) {
      const i = activeIndex + o
      if (i >= 0) s.add(i)
    }
    return s
  }, [activeIndex])

  // DOM load(): neighbors only, once per activeIndex (avoid thrash)
  useEffect(() => {
    const root = containerRef.current
    if (!root || items.length === 0) return
    const boostKey = `${activeIndex}|${items.length}`
    if (lastNeighborBoostKeyRef.current === boostKey) return
    lastNeighborBoostKeyRef.current = boostKey

    const boost = (slideIdx: number) => {
      if (slideIdx < 0 || slideIdx >= items.length || slideIdx === activeIndex) return
      const wrap = root.querySelector(`[data-short-idx="${slideIdx}"]`)
      const v = wrap?.querySelector("video") as HTMLVideoElement | null
      if (!v) return
      try {
        v.preload = "auto"
        v.load()
      } catch (e) {
        devWarn("[Shorts] neighbor preload failed", { slideIdx, e })
      }
    }
    boost(activeIndex - 2)
    boost(activeIndex - 1)
    boost(activeIndex + 1)
    boost(activeIndex + 2)
  }, [activeIndex, items.length])

  useEffect(() => {
    const root = containerRef.current
    if (!root || items.length === 0) return
    const targets = [activeIndex + 2, activeIndex + 3, activeIndex - 2].filter(
      (t) => t >= 0 && t < items.length && t !== activeIndex,
    )
    if (!targets.length) return

    const run = () => {
      for (const target of targets) {
        const wrap = root.querySelector(`[data-short-idx="${target}"]`)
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

  useEffect(() => {
    if (items.length === 0) return
    if (items.length - activeIndex > 4) return
    appendNextBatch()
  }, [activeIndex, items.length, appendNextBatch])

  const startIdx = Math.max(0, activeIndex - WINDOW)
  const endIdx = Math.min(items.length - 1, activeIndex + WINDOW)
  const visible = useMemo(() => items.slice(startIdx, endIdx + 1), [items, startIdx, endIdx])
  const topPad = rowH ? startIdx * rowH : 0
  const bottomPad = rowH ? Math.max(0, (items.length - (endIdx + 1)) * rowH) : 0

  const slideHeightClass =
    "h-[var(--ts-shorts-viewport-h)] min-h-[var(--ts-shorts-viewport-h)] shrink-0"

  return (
    <div className="relative">
      <div className="mx-auto w-full max-w-full sm:max-w-[min(100%,540px)]">
        <div
          ref={containerRef}
          className="h-[var(--ts-shorts-viewport-h)] w-full snap-y snap-mandatory overflow-y-scroll overscroll-y-contain rounded-none border-0 bg-black shadow-none ring-0 [-webkit-overflow-scrolling:touch] scroll-smooth sm:rounded-3xl sm:border sm:border-white/[0.09] sm:shadow-[0_28px_90px_-24px_rgba(0,0,0,0.88)] sm:ring-1 sm:ring-white/[0.05] ts-scrollbar [scrollbar-gutter:stable] [touch-action:pan-y]"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div style={{ height: topPad }} aria-hidden />
          {items.length === 0 ? (
            <div
              className={`flex items-center justify-center ${slideHeightClass} rounded-none bg-gradient-to-b from-zinc-950 to-black px-4 text-center text-sm font-medium text-white/50 sm:rounded-3xl`}
            >
              No Shorts available yet.
            </div>
          ) : (
            visible.map((it, i) => {
              const idx = startIdx + i
              return (
                <div
                  key={`${it.id}_${idx}`}
                  data-short-idx={idx}
                  className={`snap-start snap-always [scroll-snap-stop:always] ${slideHeightClass}`}
                >
                  <ShortVideoCard
                    edgeToEdge
                    item={it}
                    isActive={idx === activeIndex}
                    shouldPreload={heavyPreloadSet.has(idx)}
                    onActiveVideoError={() => handleActiveVideoError(idx)}
                    onEnded={() => scrollToIndex(idx + 1, { instant: false })}
                  />
                </div>
              )
            })
          )}
          <div style={{ height: bottomPad }} aria-hidden />
        </div>
      </div>
    </div>
  )
}
