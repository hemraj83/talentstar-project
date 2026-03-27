"use client"

import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { FaBolt, FaPlay, FaRobot, FaInfinity, FaBroadcastTower, FaFilm, FaBullhorn } from "react-icons/fa"
import type { ArenaBattle } from "@/lib/battleTypes"
import type { LiveStream } from "@/lib/types"
import { useAutoRotate, FEATURED_ROTATE_MS_DEFAULT } from "@/lib/autoRotate"

/** One slide inside a featured box (auto-rotating stack). */
export type FeaturedBoxSlide = {
  id: string
  title: string
  subtitle?: string
  thumbnail: string
  badge?: string
  /** Per-slide link override (e.g. battle detail, ad landing). */
  redirectUrl?: string
}

export type FeaturedBoxType = "shorts" | "live" | "ads" | "limitless" | "ai" | "battle"

export type FeaturedBoxConfig = {
  key: string
  title: string
  type: FeaturedBoxType
  icon: ReactNode
  /** Default destination when a slide has no `redirectUrl`. */
  redirectUrl: string
  accent: string
  /** Content that rotates (3–5s typical per `rotateIntervalMs`). */
  autoRotateContent: FeaturedBoxSlide[]
  /** ms between slides; default `FEATURED_ROTATE_MS_DEFAULT`. */
  rotateIntervalMs?: number
}

type VideoWithCreatorLike = {
  id: string
  title: string
  thumbnailUrl: string
  creatorName: string
}

function defaultSlide(key: string, title: string, subtitle: string): FeaturedBoxSlide {
  return {
    id: `${key}_default`,
    title,
    subtitle,
    thumbnail: "",
  }
}

async function safeJson<T>(res: Response | null): Promise<T | null> {
  if (!res?.ok) return null
  try {
    return (await res.json()) as T
  } catch {
    return null
  }
}

/**
 * Single Explore card: multiple `items` per box live in `box.autoRotateContent` (API + defaults).
 * Rotation uses `useAutoRotate` (same outcome as `useState(index)` + `setInterval` every 3–5s via
 * `rotateIntervalMs`). Renders `<h3>` / `<p>` from the active slide; thumbnail updates with it.
 * Pause while hovering (`paused: hover`); opacity fade on slide change + `transition-all duration-500`.
 */
function FeaturedTile({
  box,
  onSpotlightClick,
}: {
  box: FeaturedBoxConfig
  /** Opens interactive hero (Spotlight tile only). */
  onSpotlightClick?: () => void
}) {
  const [hover, setHover] = useState(false)
  const rotateMs = box.rotateIntervalMs ?? FEATURED_ROTATE_MS_DEFAULT

  const slides = useMemo(
    () =>
      box.autoRotateContent.length > 0
        ? box.autoRotateContent
        : [defaultSlide(box.key, box.title, "Explore on TalentStar")],
    [box.autoRotateContent, box.key, box.title],
  )

  const { current } = useAutoRotate(slides, { intervalMs: rotateMs, paused: hover })

  const thumb = (current?.thumbnail ?? "").trim()
  const isExternal = thumb.startsWith("http")
  const tileHref = current?.redirectUrl ?? box.redirectUrl

  const openSpotlightHero = box.type === "ads" && typeof onSpotlightClick === "function"

  /** Fade title / subtitle / thumbnail together when the active slide changes (Explore grid). */
  const slideKey = current?.id ?? ""
  const [contentOpacity, setContentOpacity] = useState(1)
  const skipFirstFade = useRef(true)
  useEffect(() => {
    if (skipFirstFade.current) {
      skipFirstFade.current = false
      return
    }
    setContentOpacity(0)
    const t = window.setTimeout(() => setContentOpacity(1), 140)
    return () => window.clearTimeout(t)
  }, [slideKey])

  const tileClassName = `group relative aspect-video w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900 shadow-[0_16px_48px_-16px_rgba(0,0,0,0.75)] transition-all duration-300 hover:-translate-y-1.5 hover:border-white/20 hover:shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)] ${box.accent} ${openSpotlightHero ? "block w-full cursor-pointer text-left" : "block"}`

  const fadeStyle = {
    opacity: contentOpacity,
    transitionProperty: "opacity",
    transitionDuration: "500ms",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
  } as const

  const inner = (
    <>
      <div className="absolute inset-0 z-[1] bg-gradient-to-t from-black via-black/55 to-black/20" />
      <div className="absolute inset-0 z-[1] bg-gradient-to-br from-white/[0.07] to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div className="absolute inset-0 z-0 overflow-hidden" style={fadeStyle}>
        {thumb ? (
          isExternal ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumb}
              alt=""
              className="absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-in-out group-hover:scale-[1.06]"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <Image
              src={thumb}
              alt=""
              fill
              unoptimized={thumb.endsWith(".svg")}
              className="object-cover transition-all duration-500 ease-in-out group-hover:scale-[1.06]"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              loading="lazy"
            />
          )
        ) : (
          <div
            className="absolute inset-0 bg-zinc-900 transition-all duration-500 ease-in-out group-hover:scale-[1.02]"
            aria-hidden
          />
        )}
      </div>

      <div className="absolute inset-0 z-[2] flex flex-col justify-between p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-black/55 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/95 backdrop-blur-md">
            {box.icon}
            {box.title}
          </span>
          {current?.badge ? (
            <span
              className={[
                "rounded-md px-2 py-0.5 text-[10px] font-black uppercase text-white shadow-lg transition-all duration-500 ease-in-out",
                current.badge === "LIVE"
                  ? "bg-red-600 shadow-[0_0_20px_-4px_rgba(239,68,68,0.9)]"
                  : current.badge === "AI Generated"
                    ? "bg-violet-600/95 ring-1 ring-violet-300/40"
                    : "bg-rose-600/90",
              ].join(" ")}
            >
              {current.badge}
            </span>
          ) : null}
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 flex-1" style={fadeStyle}>
            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] transition-all duration-500 ease-in-out sm:text-[15px]">
              {current?.title ?? box.title}
            </h3>
            {current?.subtitle ? (
              <p className="mt-1 line-clamp-1 text-xs font-medium text-white/70 transition-all duration-500 ease-in-out">
                {current.subtitle}
              </p>
            ) : null}
          </div>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white shadow-lg backdrop-blur-md transition-transform duration-300 group-hover:scale-110 group-hover:border-white/40">
            <FaPlay className="ml-0.5 text-base" />
          </span>
        </div>

      </div>
    </>
  )

  if (openSpotlightHero) {
    return (
      <button
        type="button"
        onClick={onSpotlightClick}
        className={tileClassName}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        {inner}
      </button>
    )
  }

  return (
    <Link
      href={tileHref}
      className={tileClassName}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {inner}
    </Link>
  )
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="aspect-video animate-pulse rounded-2xl bg-gradient-to-br from-zinc-800/90 to-zinc-950 ring-1 ring-white/5"
        />
      ))}
    </div>
  )
}

/**
 * Explore TalentStar — 6 cards (2×3 on lg). Each card cycles `autoRotateContent` every 3–5s
 * (see `rotateIntervalMs`); `useAutoRotate` + hover pauses rotation. Title, subtitle, and
 * thumbnail update per slide with a short opacity fade.
 */
export default function FeaturedGrid({ onSpotlightClick }: { onSpotlightClick?: () => void }) {
  const [loading, setLoading] = useState(true)
  const [boxes, setBoxes] = useState<FeaturedBoxConfig[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const cache = "force-cache" as RequestCache
      const [shortsR, liveR, adsR, limR, aiR, battleR] = await Promise.all([
        fetch("/api/videos?type=shorts", { cache }).catch(() => null),
        fetch("/api/live/list", { cache }).catch(() => null),
        fetch("/api/ads/feed", { cache }).catch(() => null),
        fetch("/api/videos?category=limitless", { cache }).catch(() => null),
        fetch("/api/videos?type=ai", { cache }).catch(() => null),
        fetch("/api/battle/live-all", { cache }).catch(() => null),
      ])

      const shortsData = await safeJson<{ videos?: VideoWithCreatorLike[] }>(shortsR)
      const liveData = await safeJson<{ sessions?: unknown[] }>(liveR)
      const adsData = await safeJson<{ ads?: unknown[] }>(adsR)
      const limData = await safeJson<{ videos?: VideoWithCreatorLike[] }>(limR)
      const aiData = await safeJson<{ videos?: VideoWithCreatorLike[] }>(aiR)
      const battleData = await safeJson<{ battles?: ArenaBattle[] }>(battleR)

      const shortsSlides: FeaturedBoxSlide[] = (shortsData?.videos ?? []).map((v) => ({
        id: v.id,
        title: v.title,
        subtitle: v.creatorName,
        thumbnail: v.thumbnailUrl?.trim() ?? "",
      }))

      const sessions = (liveData?.sessions ?? []) as (LiveStream & { creatorDisplayName?: string })[]
      const liveSlides: FeaturedBoxSlide[] = sessions.map((s) => ({
        id: s.id,
        title: s.title,
        subtitle: s.creatorDisplayName ?? "Live now",
        thumbnail: s.thumbnailUrl?.trim() ?? "",
        badge: "LIVE",
      }))

      type AdRow = { id: string; title: string; thumbnail: string; redirectUrl: string }
      const ads = (adsData?.ads ?? []) as AdRow[]
      const adSlides: FeaturedBoxSlide[] = ads.map((a) => ({
        id: a.id,
        title: a.title,
        subtitle: "Sponsored",
        thumbnail: a.thumbnail?.trim() ?? "",
        badge: "Promo",
        redirectUrl: a.redirectUrl,
      }))

      const limSlides: FeaturedBoxSlide[] = (limData?.videos ?? []).map((v) => ({
        id: v.id,
        title: v.title,
        subtitle: v.creatorName,
        thumbnail: v.thumbnailUrl?.trim() ?? "",
      }))

      const aiSlides: FeaturedBoxSlide[] = (aiData?.videos ?? []).map((v) => ({
        id: v.id,
        title: v.title,
        subtitle: v.creatorName,
        thumbnail: v.thumbnailUrl?.trim() ?? "",
        badge: "AI Generated",
      }))

      const battles = battleData?.battles ?? []
      const battleSlides: FeaturedBoxSlide[] = battles.map((b) => ({
        id: b.battleId,
        title: `${b.mode.toUpperCase()} · ${b.category}`,
        subtitle: `Score ${Math.round(b.scores.sideA)} — ${Math.round(b.scores.sideB)}`,
        thumbnail: "",
        badge: b.status === "live" ? "LIVE" : "Arena",
        redirectUrl: `/battle/${encodeURIComponent(b.battleId)}`,
      }))

      const next: FeaturedBoxConfig[] = [
        {
          key: "shorts",
          title: "Shorts",
          type: "shorts",
          icon: <FaFilm className="text-amber-300" />,
          redirectUrl: "/shorts",
          accent: "ring-1 ring-amber-500/20",
          rotateIntervalMs: 3000,
          autoRotateContent: shortsSlides,
        },
        {
          key: "live",
          title: "Live",
          type: "live",
          icon: <FaBroadcastTower className="text-red-400" />,
          redirectUrl: "/live",
          accent: "ring-1 ring-red-500/25",
          rotateIntervalMs: 3500,
          autoRotateContent: liveSlides,
        },
        {
          key: "ads",
          title: "Spotlight",
          type: "ads",
          icon: <FaBullhorn className="text-violet-300" />,
          redirectUrl: ads[0]?.redirectUrl ?? "/brand/dashboard",
          accent: "ring-1 ring-violet-500/20",
          rotateIntervalMs: 5000,
          autoRotateContent:
            adSlides.length > 0
              ? adSlides
              : [defaultSlide("ads", "Brand & creator spotlight", "Partner with TalentStar")],
        },
        {
          key: "limitless",
          title: "Limitless",
          type: "limitless",
          icon: <FaInfinity className="text-cyan-300" />,
          redirectUrl: "/limitless",
          accent: "ring-1 ring-cyan-500/20",
          rotateIntervalMs: 4200,
          autoRotateContent:
            limSlides.length > 0
              ? limSlides
              : [defaultSlide("limitless", "Limitless Talent", "Stories from the program")],
        },
        {
          key: "ai",
          title: "AI Talent",
          type: "ai",
          icon: <FaRobot className="text-fuchsia-300" />,
          redirectUrl: "/ai",
          accent: "ring-1 ring-fuchsia-500/20",
          rotateIntervalMs: 4500,
          autoRotateContent:
            aiSlides.length > 0
              ? aiSlides
              : [defaultSlide("ai", "AI-assisted talent", "Explore AI performances")],
        },
        {
          key: "battle",
          title: "Battles",
          type: "battle",
          icon: <FaBolt className="text-amber-400" />,
          redirectUrl: "/battle",
          accent: "ring-1 ring-rose-500/20",
          rotateIntervalMs: 3800,
          autoRotateContent:
            battleSlides.length > 0
              ? battleSlides
              : [defaultSlide("battle", "Arena battles", "Quick match & pro duels")],
        },
      ]

      setBoxes(next)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const heading = useMemo(
    () => (
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">Explore TalentStar</h2>
          <p className="mt-1.5 max-w-2xl text-xs text-white/50 sm:text-sm">
            Six discovery lanes — shorts, live, partners, Limitless, AI, and arena battles. Rotates every few
            seconds; hover to pause.
          </p>
        </div>
      </div>
    ),
    [],
  )

  if (loading) {
    return (
      <section className="mb-10" aria-busy="true">
        {heading}
        <SkeletonGrid />
      </section>
    )
  }

  return (
    <section className="mb-10">
      {heading}
      {/* Mobile: 1 col · sm/md: 2 cols · lg+: 3 cols (2×3) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {boxes.map((box) => (
          <FeaturedTile key={box.key} box={box} onSpotlightClick={onSpotlightClick} />
        ))}
      </div>
    </section>
  )
}
