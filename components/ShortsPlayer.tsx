"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import ShortVideoCard, { type ShortVideo } from "@/components/ShortVideoCard"
import { devWarn, safeScrollIntoView } from "@/lib/uxSafe"

export default function ShortsPlayer({
  initialItems,
}: {
  initialItems: ShortVideo[]
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const activeIndexRef = useRef(0)
  const [items, setItems] = useState<ShortVideo[]>(initialItems)
  const [activeIndex, setActiveIndex] = useState(0)
  const wheelLockRef = useRef(false)

  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  // Infinite scroll: when near end, append more.
  useEffect(() => {
    if (items.length - activeIndex > 3) return
    setItems((prev) => [...prev, ...cloneWithNewIds(initialItems, prev.length)])
  }, [activeIndex, items.length, initialItems])

  const scrollToIndex = useCallback((next: number) => {
    const el = containerRef.current
    if (!el) return
    const idx = Math.max(0, Math.min(next, items.length - 1))
    const node = el.querySelector<HTMLElement>(`[data-short-idx="${idx}"]`)
    if (!node) {
      devWarn("[ts-scroll] Shorts: target row missing", { idx })
      return
    }
    safeScrollIntoView(node, { behavior: "smooth", block: "start" }, { maxRetries: 2, delayMs: 48 })
  }, [items.length])

  // Mouse wheel: move one short at a time (vertical “TV” navigation)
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
      scrollToIndex(activeIndexRef.current + dir)
    },
    [scrollToIndex],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [onWheel])

  // Keyboard: ↑↓ / jk between shorts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return
      if (e.key === "ArrowDown" || e.key === "j" || e.key === "J") {
        e.preventDefault()
        scrollToIndex(activeIndexRef.current + 1)
      } else if (e.key === "ArrowUp" || e.key === "k" || e.key === "K") {
        e.preventDefault()
        scrollToIndex(activeIndexRef.current - 1)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [scrollToIndex])

  // IntersectionObserver: whichever clip is most visible plays (auto-advance on scroll)
  useEffect(() => {
    const root = containerRef.current
    if (!root) return

    const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-short-idx]"))
    if (!nodes.length) return

    const io = new IntersectionObserver(
      (entries) => {
        const best = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => (b.intersectionRatio ?? 0) - (a.intersectionRatio ?? 0))[0]
        const idx = best?.target
          ? Number((best.target as HTMLElement).dataset.shortIdx)
          : NaN
        if (!Number.isNaN(idx)) setActiveIndex(idx)
      },
      { root, threshold: [0.45, 0.55, 0.7, 0.85] },
    )

    for (const n of nodes) io.observe(n)
    return () => io.disconnect()
  }, [items.length])

  // Touch: swipe up/down between shorts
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
    if (dt > 700) return
    if (Math.abs(dy) < 48) return
    scrollToIndex(activeIndexRef.current + (dy < 0 ? 1 : -1))
  }

  /** Current + next 2: buffer decode for smooth playback and lookahead */
  const preloadIndexSet = useMemo(
    () => new Set([activeIndex, activeIndex + 1, activeIndex + 2]),
    [activeIndex],
  )

  return (
    <div className="relative">
      <div className="mx-auto w-full max-w-[520px]">
        <div
          ref={containerRef}
          className="h-[calc(100svh-92px)] w-full snap-y snap-mandatory overflow-y-scroll overscroll-y-contain rounded-3xl border border-white/10 bg-black/30 shadow-[0_20px_80px_rgba(0,0,0,0.6)] ts-scrollbar [scrollbar-gutter:stable] scroll-smooth [touch-action:pan-y]"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {items.map((it, idx) => (
            <div
              key={`${it.id}_${idx}`}
              data-short-idx={idx}
              className="snap-start snap-always [scroll-snap-stop:always]"
            >
              <ShortVideoCard
                item={it}
                isActive={idx === activeIndex}
                shouldPreload={preloadIndexSet.has(idx)}
                nextVideoUrl={items[idx + 1]?.videoUrl ?? null}
                onEnded={() => scrollToIndex(idx + 1)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function cloneWithNewIds(base: ShortVideo[], offset: number): ShortVideo[] {
  void offset
  return base.map((v) => ({ ...v }))
}
