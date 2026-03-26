"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

export type SmartBannerSlide = {
  id: string
  badge: string
  title: string
  subtitle: string
  cta: string
  href: string
  /** Thumbnail; omit for gradient-only slide */
  imageUrl?: string | null
  /** Tailwind classes when no image (e.g. brand gradients) */
  fallbackClass?: string
}

const ROTATE_MS = 6000

export default function SmartDynamicBanner({
  slides,
  className = "",
}: {
  slides: SmartBannerSlide[]
  className?: string
}) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)

  const n = slides.length

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setReduceMotion(mq.matches)
    apply()
    mq.addEventListener("change", apply)
    return () => mq.removeEventListener("change", apply)
  }, [])

  useEffect(() => {
    if (paused || reduceMotion || n <= 1) return
    const t = window.setInterval(() => {
      setIndex((i) => (i + 1) % n)
    }, ROTATE_MS)
    return () => window.clearInterval(t)
  }, [paused, reduceMotion, n])

  const goTo = useCallback(
    (i: number) => {
      if (n <= 0) return
      setIndex(((i % n) + n) % n)
    },
    [n],
  )

  if (n === 0) return null

  return (
    <div
      className={[
        "group/banner relative isolate flex min-h-[320px] flex-1 flex-col overflow-hidden rounded-2xl ring-1 ring-white/[0.08]",
        className,
      ].join(" ")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Background layers — crossfade */}
      {slides.map((s, idx) => {
        const active = idx === index
        return (
          <div
            key={s.id}
            aria-hidden={!active}
            className={[
              "pointer-events-none absolute inset-0 transition-opacity ease-out",
              reduceMotion ? "duration-200" : "duration-700",
              active ? "opacity-100" : "opacity-0",
            ].join(" ")}
          >
            {s.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.imageUrl}
                alt=""
                className={[
                  "h-full w-full object-cover",
                  reduceMotion
                    ? ""
                    : "scale-105 transition-transform duration-[8000ms] ease-out group-hover/banner:scale-100",
                ].join(" ")}
              />
            ) : (
              <div
                className={[
                  "h-full w-full",
                  s.fallbackClass ??
                    "bg-gradient-to-br from-[#1a0a14] via-[#0f0a12] to-[#0a0a0b]",
                ].join(" ")}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/35" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-transparent to-transparent" />
          </div>
        )
      })}

      {/* Foreground: one full-size link per slide so href + a11y stay correct */}
      {slides.map((s, idx) => {
        const active = idx === index
        return (
          <Link
            key={`link-${s.id}`}
            href={s.href}
            className={[
              "absolute inset-0 z-[1] flex flex-col justify-end p-5 sm:p-6 transition-opacity ease-out",
              reduceMotion ? "duration-200" : "duration-700",
              active ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
            ].join(" ")}
          >
            <span className="mb-2 inline-flex w-fit max-w-full rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white/90 ring-1 ring-white/15 backdrop-blur-sm">
              {s.badge}
            </span>
            <h3 className="text-xl font-bold leading-tight tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] sm:text-2xl">
              {s.title}
            </h3>
            <p className="mt-2 line-clamp-2 text-sm leading-snug text-zinc-200/95 drop-shadow-[0_1px_8px_rgba(0,0,0,0.8)]">
              {s.subtitle}
            </p>
            <span className="mt-4 inline-flex w-fit items-center justify-center rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-zinc-900 shadow-lg transition group-hover/banner:bg-zinc-100">
              {s.cta}
            </span>
          </Link>
        )
      })}

      {/* Dot indicators — outside links, manual pick */}
      {n > 1 && (
        <div
          className="absolute bottom-3 left-1/2 z-[2] flex -translate-x-1/2 gap-1.5 rounded-full bg-black/35 px-2 py-1.5 backdrop-blur-md"
          role="tablist"
          aria-label="Banner slides"
        >
          {slides.map((s, idx) => (
            <button
              key={`dot-${s.id}`}
              type="button"
              role="tab"
              aria-selected={idx === index}
              aria-label={`Show ${s.badge}`}
              onClick={(e) => {
                e.preventDefault()
                goTo(idx)
              }}
              className={[
                "h-1.5 rounded-full transition-all duration-300",
                idx === index ? "w-6 bg-white" : "w-1.5 bg-white/35 hover:bg-white/55",
              ].join(" ")}
            />
          ))}
        </div>
      )}
    </div>
  )
}
