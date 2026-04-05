"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import ShortVideoCard, { type ShortVideo } from "@/components/ShortVideoCard"

export default function ShortsRightPanelFeed({ items }: { items: ShortVideo[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  const preloadedSet = useMemo(() => new Set([activeIndex, activeIndex + 1]), [activeIndex])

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
      { root, threshold: [0.55, 0.7, 0.85] },
    )

    for (const n of nodes) io.observe(n)
    return () => io.disconnect()
  }, [items.length])

  return (
    <div
      ref={containerRef}
      className="h-[620px] w-full snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-3xl border border-white/10 bg-black/30 shadow-[0_20px_80px_rgba(0,0,0,0.6)] ts-scrollbar"
    >
      {items.map((it, idx) => (
        <div key={it.id} data-short-idx={idx} className="snap-start snap-always shrink-0">
          <ShortVideoCard
            item={it}
            isActive={idx === activeIndex}
            shouldPreload={preloadedSet.has(idx)}
            containerClassName="h-[620px]"
          />
        </div>
      ))}
    </div>
  )
}

