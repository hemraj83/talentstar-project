"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { FaPlay } from "react-icons/fa"

const SLIDES = [
  { title: "TalentStar", desc: "Discover Global Talent" },
  { title: "Earn & Grow", desc: "Monetize your talent" },
  { title: "AI Talent", desc: "Next-gen creativity" },
  { title: "Go Live", desc: "Stream and connect with fans" },
] as const

type Props = {
  onClose: () => void
}

/**
 * Full-width hero opened from the Spotlight featured tile — branding, features, and promos rotate every 3s.
 */
export default function HeroSpotlight({ onClose }: Props) {
  const [index, setIndex] = useState(0)
  const [fade, setFade] = useState(true)
  const firstFade = useRef(true)

  useEffect(() => {
    const interval = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length)
    }, 3000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    if (firstFade.current) {
      firstFade.current = false
      return
    }
    setFade(false)
    const t = window.setTimeout(() => setFade(true), 60)
    return () => window.clearTimeout(t)
  }, [index])

  const slide = SLIDES[index]!

  return (
    <div className="relative mb-10 w-full overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-rose-950/90 via-zinc-900 to-[#070708] shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)] ring-1 ring-white/5">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_0%,rgba(244,63,94,0.22),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_100%,rgba(139,92,246,0.12),transparent_50%)]" />

      <button
        type="button"
        onClick={onClose}
        className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-black/40 text-lg text-white/90 backdrop-blur-sm transition hover:bg-white/10 ts-focus-ring"
        aria-label="Close spotlight"
      >
        ✕
      </button>

      <div className="relative z-[1] flex min-h-[min(400px,70vh)] flex-col items-center justify-center px-6 py-14 text-center sm:min-h-[320px] sm:px-10 sm:py-16">
        <div
          className={`max-w-2xl transition-opacity duration-500 ease-out ${fade ? "opacity-100" : "opacity-0"}`}
        >
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-rose-300/90">Spotlight</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{slide.title}</h2>
          <p className="mt-2 text-base text-white/70 sm:text-lg">{slide.desc}</p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/trending"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--ts-accent-2)] px-6 py-3 text-sm font-semibold text-white shadow-[0_14px_40px_rgba(255,59,92,0.35)] transition hover:translate-y-[-1px] ts-focus-ring"
          >
            <FaPlay className="text-xs" />
            Watch now
          </Link>
          <Link
            href="/brand/dashboard"
            className="rounded-full border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white/90 backdrop-blur-sm transition hover:bg-white/10 ts-focus-ring"
          >
            Partner &amp; promote
          </Link>
        </div>
      </div>
    </div>
  )
}
