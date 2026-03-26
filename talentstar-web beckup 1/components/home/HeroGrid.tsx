"use client"

import VideoLink from "@/components/routing/VideoLink"
import Image from "next/image"
import { useMemo, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import type { TalentVideo } from "@/lib/types"
import { useAutoRotate } from "@/lib/autoRotate"

const ROTATE_MS = 5000
const heroFrameClass = "relative h-[34vh] min-h-[240px] max-h-[450px] w-full overflow-hidden"
const heroShellClass =
  "relative w-full overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-[0_28px_90px_-34px_rgba(0,0,0,0.9)]"

export default function HeroGrid({ videos }: { videos: TalentVideo[] }) {
  const reducePref = useReducedMotion()
  const reduceMotion = reducePref === true
  const slides = useMemo(() => videos.slice(0, 5), [videos])
  const [hover, setHover] = useState(false)
  const { current, index, jump } = useAutoRotate(slides, {
    intervalMs: ROTATE_MS,
    paused: hover || reduceMotion,
  })

  if (slides.length === 0) {
    return (
      <div className={heroShellClass}>
        <div
          className={`${heroFrameClass} flex items-center justify-center px-4 text-center text-xs text-white/50 md:text-sm`}
        >
          Discovery hero — add videos to populate this slot.
        </div>
      </div>
    )
  }

  const v = current ?? slides[0]
  const thumb = v.thumbnailUrl
  const external = thumb.startsWith("http")

  return (
    <div className={heroShellClass}>
      <div
        className={heroFrameClass}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={v.id}
            className="absolute inset-0"
            initial={reduceMotion ? false : { opacity: 0, scale: 1.08, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 1.04, filter: "blur(6px)" }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            {external ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb} alt="" className="h-full w-full object-cover object-center" />
            ) : (
              <Image
                src={thumb}
                alt=""
                fill
                className="object-cover object-center"
                sizes="(max-width: 800px) 100vw, 800px"
                priority
              />
            )}
          </motion.div>
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-black/32 to-black/12" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />

        <div className="absolute inset-0 z-[1] flex items-end px-5 py-7 sm:px-7 md:px-10 md:py-10">
          <div className="flex min-w-0 max-w-[min(100%,56rem)] flex-col items-start gap-3">
            <div className="min-w-0 text-left">
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.1] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/90 backdrop-blur-sm">
                TalentStar Originals
              </div>
              <h2 className="line-clamp-2 text-2xl font-extrabold leading-tight tracking-tight text-white drop-shadow-md sm:text-3xl md:text-4xl">
                {v.title}
              </h2>
              <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed text-white/75 sm:text-base">
                {v.description?.slice(0, 180) ??
                  "Premium talent picks with editorial curation and personalized momentum ranking."}
              </p>
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <VideoLink
                href={`/video/${v.id}`}
                videoId={v.id}
                className="inline-flex items-center justify-center rounded-xl ts-btn-gradient ts-pressable px-5 py-2.5 text-sm font-bold text-white shadow-lg ring-1 ring-white/15 transition hover:opacity-95"
              >
                Watch
              </VideoLink>
              <VideoLink
                href="/categories"
                videoId={v.id}
                className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-black/35 px-4 py-2.5 text-sm font-semibold text-white/90 backdrop-blur transition hover:bg-black/45"
              >
                Explore
              </VideoLink>
            </div>
          </div>
        </div>

        <div className="absolute bottom-5 left-5 z-[2] flex items-center gap-2">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Slide ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-8 bg-white" : "w-3 bg-white/35 hover:bg-white/55"
              }`}
              onClick={() => jump(i)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
