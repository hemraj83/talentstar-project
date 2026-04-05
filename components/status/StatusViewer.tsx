"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import useAnonUserId from "@/lib/useAnonUserId"
import type { StatusItem } from "@/components/status/types"
import { safePlayMediaVoid } from "@/lib/uxSafe"

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n))
}

export default function StatusViewer({
  items,
  startIndex,
  onClose,
}: {
  items: StatusItem[]
  startIndex: number
  onClose: () => void
}) {
  const userId = useAnonUserId()
  const [index, setIndex] = useState(() => clamp(startIndex, 0, Math.max(0, items.length - 1)))
  const current = items[index]
  const next = items[index + 1]

  const [durationMs, setDurationMs] = useState<number>(5000)
  const [progressMs, setProgressMs] = useState(0)
  const [paused, setPaused] = useState(false)
  const [buffering, setBuffering] = useState(true)
  const [loaded, setLoaded] = useState(false)

  const rafRef = useRef<number | null>(null)
  const startedAtRef = useRef<number | null>(null)
  const lastPausedAtRef = useRef<number | null>(null)

  const currentVideoRef = useRef<HTMLVideoElement | null>(null)
  const nextVideoRef = useRef<HTMLVideoElement | null>(null)

  const touchStartRef = useRef<{ y: number; t: number } | null>(null)
  const holdStartAtRef = useRef<number | null>(null)
  const ignoreNextTapRef = useRef(false)

  const progress = durationMs > 0 ? clamp(progressMs / durationMs, 0, 1) : 0

  const segments = useMemo(() => {
    // Show progress segments per status.
    return items.map((_, i) => i)
  }, [items])

  const markViewed = useCallback(
    async (statusId: string) => {
      if (!userId) return
      try {
        await fetch("/api/status/view", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ statusId, userId }),
        })
      } catch {
        // ignore
      }
    },
    [userId],
  )

  useEffect(() => {
    if (!current) return
    void markViewed(current.id)
  }, [current?.id, markViewed])

  const stopRaf = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }, [])

  const handleNext = useCallback(() => {
    setDurationMs(5000)
    setProgressMs(0)
    setPaused(false)
    setBuffering(true)
    setLoaded(false)
    setIndex((i) => {
      const n = i + 1
      if (n >= items.length) {
        // Never call onClose (parent StatusBar setState) inside a setState updater —
        // that triggers "Cannot update StatusBar while rendering StatusViewer".
        queueMicrotask(() => {
          onClose()
        })
        return i
      }
      return n
    })
  }, [items.length, onClose])

  const handlePrev = useCallback(() => {
    setDurationMs(5000)
    setProgressMs(0)
    setPaused(false)
    setBuffering(true)
    setLoaded(false)
    setIndex((i) => Math.max(0, i - 1))
  }, [])

  const startProgress = useCallback(() => {
    if (!current) return
    if (paused) return
    if (!Number.isFinite(durationMs) || durationMs <= 0) return
    stopRaf()

    const start = Date.now() - progressMs
    startedAtRef.current = start

    const tick = () => {
      if (paused) return
      const p = Date.now() - start
      setProgressMs(clamp(p, 0, durationMs))
      if (p >= durationMs) {
        stopRaf()
        handleNext()
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [current, paused, durationMs, progressMs, stopRaf, handleNext])

  const syncPlayPause = useCallback(
    (nextPaused: boolean) => {
      const el = currentVideoRef.current
      if (!el) return
      if (nextPaused) {
        el.pause()
      } else {
        safePlayMediaVoid(el, { context: "StatusViewer", mutedFallback: true })
      }
    },
    [],
  )

  useEffect(() => {
    if (typeof window === "undefined") return
    const onOtherPlay = (event: Event) => {
      const detail = (event as CustomEvent<{ videoId?: string }>).detail
      if (!detail?.videoId || detail.videoId === current?.id) return
      currentVideoRef.current?.pause()
      setPaused(true)
    }
    window.addEventListener("ts_video_playing", onOtherPlay as EventListener)
    return () => window.removeEventListener("ts_video_playing", onOtherPlay as EventListener)
  }, [current?.id])

  useEffect(() => {
    const el = currentVideoRef.current
    if (!el || typeof window === "undefined") return
    const onPlay = () => {
      if (!current?.id) return
      window.dispatchEvent(new CustomEvent("ts_video_playing", { detail: { videoId: current.id } }))
    }
    el.addEventListener("play", onPlay)
    return () => el.removeEventListener("play", onPlay)
  }, [current?.id])

  // Start/stop progress and video based on pause+loaded.
  useEffect(() => {
    if (!loaded) return
    syncPlayPause(paused)
    startProgress()
    return () => stopRaf()
  }, [loaded, paused, startProgress, stopRaf, syncPlayPause])

  // Pause video when background tab.
  useEffect(() => {
    function onVis() {
      if (document.hidden) setPaused(true)
    }
    document.addEventListener("visibilitychange", onVis)
    return () => document.removeEventListener("visibilitychange", onVis)
  }, [])

  // Preload next status media.
  useEffect(() => {
    if (!next) return
    if (next.type === "image") {
      const img = new Image()
      img.src = next.mediaUrl
    }
  }, [next?.id, next?.type, next?.mediaUrl])

  const onPointerDownHold = useCallback(() => {
    setPaused(true)
    lastPausedAtRef.current = Date.now()
    holdStartAtRef.current = Date.now()
  }, [])

  const onPointerUpHold = useCallback(() => {
    const heldFor = holdStartAtRef.current != null ? Date.now() - holdStartAtRef.current : 0
    // If it was a long press, don't treat it like a navigation tap.
    ignoreNextTapRef.current = heldFor > 180
    holdStartAtRef.current = null
    setPaused(false)
  }, [])

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartRef.current = { y: e.touches[0]?.clientY ?? 0, t: Date.now() }
  }, [])

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const start = touchStartRef.current
      touchStartRef.current = null
      if (!start) return
      const dy = (e.changedTouches[0]?.clientY ?? start.y) - start.y
      const dt = Date.now() - start.t
      if (dt > 800) return
      if (dy > 70) onClose()
    },
    [onClose],
  )

  const onTap = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (ignoreNextTapRef.current) {
        ignoreNextTapRef.current = false
        return
      }
      const rect = e.currentTarget.getBoundingClientRect()
      const x = e.clientX - rect.left
      if (x < rect.width * 0.33) handlePrev()
      else if (x > rect.width * 0.66) handleNext()
      else handleNext()
    },
    [handleNext, handlePrev],
  )

  if (!current) return null

  return (
    <div className="fixed inset-0 z-[100] bg-black animate-in">
      {/* Top progress bar (Instagram-style) */}
      <div className="absolute left-0 right-0 top-0 z-30 px-2 pt-2 sm:px-3 sm:pt-3">
        <div className="flex items-center gap-1">
          {segments.map((i) => {
            const isPast = i < index
            const isCurrent = i === index
            const w = isPast ? 1 : isCurrent ? progress : 0
            return (
              <div key={i} className="h-0.5 flex-1 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-75 ease-linear"
                  style={{ width: `${w * 100}%` }}
                />
              </div>
            )
          })}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href={`/profile/${current.creator.handle}`} className="ts-focus-ring">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-white/5 ring-1 ring-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={current.creator.avatarUrl}
                  alt=""
                  loading="lazy"
                  className="h-9 w-9 rounded-full object-cover"
                />
              </div>
            </Link>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">
                {current.creator.displayName}
              </div>
              <div className="truncate text-xs text-white/60">@{current.creator.handle}</div>
            </div>
          </div>
          <button
            className="rounded-2xl bg-white/5 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/10 ts-focus-ring hover:bg-white/10"
            onClick={onClose}
            aria-label="Close"
          >
            Close
          </button>
        </div>
      </div>

      {/* Media — object-contain + black fill (no crop) */}
      <div
        className="absolute inset-0 z-10 flex items-center justify-center bg-black"
        onClick={onTap}
        onPointerDown={onPointerDownHold}
        onPointerUp={onPointerUpHold}
        onPointerCancel={onPointerUpHold}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="application"
      >
        {current.type === "image" ? (
          <img
            src={current.mediaUrl}
            alt=""
            className="h-full w-full object-contain"
            onLoad={() => {
              setLoaded(true)
              setBuffering(false)
            }}
            loading="eager"
          />
        ) : (
          <>
            <video
              ref={currentVideoRef}
              src={current.mediaUrl}
              className="h-full w-full object-contain"
              playsInline
              muted
              preload="auto"
              onLoadedMetadata={() => {
                const el = currentVideoRef.current
                const d = el?.duration
                if (typeof d === "number" && Number.isFinite(d) && d > 0) {
                  setDurationMs(Math.max(1500, d * 1000))
                } else {
                  setDurationMs(5000)
                }
              }}
              onCanPlay={() => {
                setBuffering(false)
                setLoaded(true)
              }}
              onWaiting={() => setBuffering(true)}
              onPlaying={() => setBuffering(false)}
            />
            {/* Preload next video element (paused) */}
            {next?.type === "video" ? (
              <video
                ref={nextVideoRef}
                src={next.mediaUrl}
                preload="metadata"
                muted
                className="hidden"
              />
            ) : null}
          </>
        )}

        {/* Loading overlay */}
        {buffering ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/10">
            <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
          </div>
        ) : null}
      </div>

      {/* Footer caption */}
      <div className="absolute bottom-0 left-0 right-0 z-20 px-4 pb-5">
        <div className="rounded-3xl border border-white/10 bg-black/35 px-4 py-3 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="rounded-full bg-white/5 px-3 py-1 text-[11px] font-semibold text-white ring-1 ring-white/10">
                {current.categoryTag}
              </span>
              <span className="text-[11px] text-white/60 tabular-nums">
                {current.viewsCount.toLocaleString()} views
              </span>
            </div>
          </div>
          {current.caption ? (
            <div className="mt-2 line-clamp-2 text-sm text-white/90">{current.caption}</div>
          ) : null}
          <div className="mt-2 text-xs text-white/60">
            Press and hold to pause • Tap left/right to navigate • Swipe down to close
          </div>
        </div>
      </div>
    </div>
  )
}

