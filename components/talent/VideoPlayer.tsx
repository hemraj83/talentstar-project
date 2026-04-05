"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  FaCompress,
  FaExpand,
  FaPause,
  FaPlay,
  FaRegClock,
  FaVolumeMute,
  FaVolumeUp,
} from "react-icons/fa"
import { formatDuration } from "@/lib/format"
import type { TalentCategory } from "@/lib/types"
import { saveWatchProgressLocal } from "@/lib/watchProgressLocal"
import LockedVideoOverlay from "./LockedVideoOverlay"
import { safePlayMedia, safePlayMediaVoid } from "@/lib/uxSafe"
import TipVideoGiftOverlay from "@/components/tip/TipVideoGiftOverlay"

type Props = {
  src: string
  poster?: string
  videoId: string
  /** Optional: when set, watch segments update user taste for /api/feed personalization */
  tasteUserId?: string | null
  category?: TalentCategory
  /** Paywall: first 10s free, then blur until unlock */
  isLocked?: boolean
  unlockPrice?: number
  /** Fires after watch session is reported (e.g. autoplay next). */
  onVideoEnded?: () => void
  /** Set true for NEXT_PUBLIC_VIDEO_AUTOPLAY=true — otherwise poster shows first */
  autoPlay?: boolean
}

export default function VideoPlayer({
  src,
  poster,
  videoId,
  tasteUserId,
  category,
  isLocked,
  unlockPrice,
  onVideoEnded,
  autoPlay = false,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(0.8)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const [fullscreen, setFullscreen] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [contentUnlocked, setContentUnlocked] = useState(false)
  const viewReportedRef = useRef(false)
  const watchTickTimeoutRef = useRef<number | null>(null)
  const lastTickAtRef = useRef<number | null>(null)
  const sessionWatchTimeRef = useRef(0)
  const durationRef = useRef(0)
  const sessionReportedRef = useRef(false)
  const lastProgressSaveAtRef = useRef(0)
  const onVideoEndedRef = useRef(onVideoEnded)
  useEffect(() => {
    onVideoEndedRef.current = onVideoEnded
  }, [onVideoEnded])

  const rates = useMemo(() => [0.75, 1, 1.25, 1.5, 2], [])

  async function reportView() {
    // Increment view count on actual play start (not per timeupdate).
    try {
      if (!tasteUserId) return
      const res = await fetch("/api/view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId, userId: tasteUserId }),
      })
      if (!res.ok) return
      const data = (await res.json()) as { views?: number }
      const views = typeof data.views === "number" ? data.views : null
      if (views != null && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("ts_views_update", {
            detail: { videoId, views },
          }),
        )
      }
    } catch {
      // Ignore network errors for demo.
    }
  }

  async function reportWatchSeconds(seconds: number) {
    if (!Number.isFinite(seconds) || seconds <= 0) return
    sessionWatchTimeRef.current += seconds
    try {
      await fetch("/api/watch-time", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          seconds,
          ...(tasteUserId ? { userId: tasteUserId } : {}),
          ...(category ? { category } : {}),
        }),
      })
    } catch {
      // Ignore network errors for demo.
    }
  }

  async function reportWatchSession() {
    if (sessionReportedRef.current || !tasteUserId) return
    sessionReportedRef.current = true
    const total = sessionWatchTimeRef.current
    const dur = durationRef.current || 0
    try {
      await fetch("/api/watch-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          userId: tasteUserId,
          duration: dur,
          watchTimeSeconds: total,
          ...(category ? { category } : {}),
        }),
      })
    } catch {
      // Ignore
    }
  }

  // `<video key={videoId}>` remounts the element when the clip changes; re-apply volume/mute or the new
  // instance stays at browser defaults (often silent until user toggles controls).
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    el.volume = volume
    el.muted = muted
  }, [volume, muted, videoId, src])

  useEffect(() => {
    const el = videoRef.current
    if (!el) return

    const onTime = () => setTime(el.currentTime || 0)
    const onMeta = () => {
      const d = Number.isFinite(el.duration) ? el.duration : 0
      setDuration(d)
      durationRef.current = d
      setReady(true)
    }
    const onLoadedData = () => {
      setReady(true)
    }
    const onEnded = () => {
      void reportWatchSession()
      onVideoEndedRef.current?.()
    }
    const onPlay = () => {
      setPlaying(true)
      // Hide poster overlay if playback starts before loadedmetadata (fixes audio-only / frozen poster).
      setReady(true)
      // Autoplay / first play() may be muted by policy while React state still says unmuted.
      if (videoRef.current?.muted) setMuted(true)
    }
    const onPause = () => setPlaying(false)

    el.addEventListener("timeupdate", onTime)
    el.addEventListener("loadedmetadata", onMeta)
    el.addEventListener("loadeddata", onLoadedData)
    el.addEventListener("play", onPlay)
    el.addEventListener("pause", onPause)
    el.addEventListener("ended", onEnded)

    return () => {
      el.removeEventListener("timeupdate", onTime)
      el.removeEventListener("loadedmetadata", onMeta)
      el.removeEventListener("loadeddata", onLoadedData)
      el.removeEventListener("play", onPlay)
      el.removeEventListener("pause", onPause)
      el.removeEventListener("ended", onEnded)
    }
  }, [videoId, src])

  useEffect(() => {
    const onFsChange = () => {
      const isFs = Boolean(document.fullscreenElement)
      setFullscreen(isFs)
    }
    document.addEventListener("fullscreenchange", onFsChange)
    return () => document.removeEventListener("fullscreenchange", onFsChange)
  }, [])

  useEffect(() => {
    const el = videoRef.current
    if (!el || typeof window === "undefined") return
    const onOtherPlay = (event: Event) => {
      const detail = (event as CustomEvent<{ videoId?: string }>).detail
      if (!detail?.videoId || detail.videoId === videoId) return
      if (!el.paused) el.pause()
    }
    window.addEventListener("ts_video_playing", onOtherPlay as EventListener)
    return () => window.removeEventListener("ts_video_playing", onOtherPlay as EventListener)
  }, [videoId])

  useEffect(() => {
    if (!playing || typeof window === "undefined") return
    window.dispatchEvent(new CustomEvent("ts_video_playing", { detail: { videoId } }))
  }, [playing, videoId])

  function togglePlay() {
    const el = videoRef.current
    if (!el) return
    if (el.paused) {
      void safePlayMedia(el, { context: "VideoPlayer", mutedFallback: true }).then((started) => {
        if (!started) return
        // Browser may force mute on play(); keep React state in sync so user can unmute.
        if (el.muted) setMuted(true)
      })
    } else {
      el.pause()
    }
  }

  function seekTo(next: number) {
    const el = videoRef.current
    if (!el) return
    el.currentTime = Math.min(Math.max(0, next), duration || 0)
  }

  async function toggleFullscreen() {
    const wrap = videoRef.current?.parentElement
    if (!wrap) return
    if (document.fullscreenElement) await document.exitFullscreen()
    else await wrap.requestFullscreen()
  }

  function setPlaybackRate(next: number) {
    const el = videoRef.current
    if (!el) return
    el.playbackRate = next
    setRate(next)
  }

  useEffect(() => {
    if (!playing) {
      viewReportedRef.current = false
      // Flush remaining watch time once when pausing/stopping.
      if (watchTickTimeoutRef.current) {
        window.clearTimeout(watchTickTimeoutRef.current)
        watchTickTimeoutRef.current = null
      }
      if (lastTickAtRef.current != null) {
        const now = Date.now()
        const deltaSeconds = (now - lastTickAtRef.current) / 1000
        void reportWatchSeconds(Math.max(0, deltaSeconds))
      }
      lastTickAtRef.current = null
      return
    }

    // On play start.
    if (!viewReportedRef.current) {
      viewReportedRef.current = true
      void reportView()
    }

    // Tick watch time every ~5 seconds.
    lastTickAtRef.current = Date.now()
    const tick = async () => {
      if (!lastTickAtRef.current) return
      const now = Date.now()
      const deltaSeconds = (now - lastTickAtRef.current) / 1000
      lastTickAtRef.current = now
      void reportWatchSeconds(Math.max(0, deltaSeconds))
      watchTickTimeoutRef.current = window.setTimeout(tick, 5000) as unknown as number
    }
    watchTickTimeoutRef.current = window.setTimeout(tick, 5000) as unknown as number

    return () => {
      if (watchTickTimeoutRef.current) {
        window.clearTimeout(watchTickTimeoutRef.current)
        watchTickTimeoutRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, videoId])

  useEffect(() => {
    // Cleanup on unmount: report session for behavior-driven recommendations.
    return () => {
      if (watchTickTimeoutRef.current) window.clearTimeout(watchTickTimeoutRef.current)
      watchTickTimeoutRef.current = null
      lastTickAtRef.current = null
      const el = videoRef.current
      const dur = durationRef.current
      if (el && dur > 0) {
        saveWatchProgressLocal(videoId, el.currentTime, dur)
      }
      void reportWatchSession()
    }
  }, [videoId])

  /** Persist progress for feed thumbnails (~2s throttle). */
  useEffect(() => {
    if (!videoId || duration <= 0) return
    const w = Math.max(0, Math.min(time, duration))
    const now = Date.now()
    if (now - lastProgressSaveAtRef.current < 2000) return
    lastProgressSaveAtRef.current = now
    saveWatchProgressLocal(videoId, w, duration)
  }, [time, duration, videoId])

  const showLockOverlay = Boolean(isLocked && unlockPrice && unlockPrice > 0)
  const shouldBlurAndPause = showLockOverlay && !contentUnlocked && time >= 10

  useEffect(() => {
    if (shouldBlurAndPause && playing) {
      videoRef.current?.pause()
    }
  }, [shouldBlurAndPause, playing])

  const showBigPlay =
    !videoError &&
    !playing &&
    time < 0.5 &&
    !shouldBlurAndPause

  if (!src?.trim()) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl bg-zinc-900/95 p-6 text-center text-sm text-white/85 ring-1 ring-white/10">
        Missing video source.
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border-0 bg-black ring-0">
      <div className="relative aspect-video w-full max-h-[min(85vh,960px)] bg-black">
        {shouldBlurAndPause && (
          <LockedVideoOverlay
            videoId={videoId}
            unlockPrice={unlockPrice!}
            isLocked={isLocked!}
            currentTime={time}
            onPause={() => videoRef.current?.pause()}
            onPlay={() =>
              safePlayMediaVoid(videoRef.current, { context: "VideoPlayer", mutedFallback: true })
            }
            playing={playing}
            videoRef={videoRef}
            onUnlocked={() => setContentUnlocked(true)}
          />
        )}
        {videoError ? (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-4 bg-zinc-900/95 p-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-800 ring-1 ring-white/10">
              <span className="text-3xl" aria-hidden>⚠️</span>
            </div>
            <p className="text-sm font-medium text-white/90">Video unavailable</p>
            <p className="text-xs text-white/60">This video could not be loaded.</p>
          </div>
        ) : (
        <>
        {!ready && poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- covers video until first frame / metadata
          <img
            src={poster}
            alt=""
            className="pointer-events-none absolute inset-0 z-[3] h-full w-full object-contain object-center"
            aria-hidden
          />
        ) : null}
        {!ready && !poster ? (
          <div
            className="pointer-events-none absolute inset-0 z-[3] bg-zinc-900/90 [animation:tsVidPulse_1.2s_ease-in-out_infinite]"
            aria-hidden
          />
        ) : null}
        <style>{`
          @keyframes tsVidPulse { 0%,100%{opacity:0.85} 50%{opacity:1} }
        `}</style>
        <video
          key={videoId}
          ref={videoRef}
          src={src}
          poster={poster}
          className="absolute inset-0 z-[2] h-full w-full bg-black object-contain object-center transition-[filter] duration-300"
          style={
            shouldBlurAndPause
              ? { filter: "blur(12px)" }
              : undefined
          }
          playsInline
          preload={playing ? "auto" : "metadata"}
          autoPlay={autoPlay}
          onClick={togglePlay}
          onError={() => setVideoError(true)}
        />
        </>
        )}

        {showBigPlay ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              togglePlay()
            }}
            className="absolute inset-0 z-[20] flex cursor-pointer items-center justify-center bg-black/35 transition hover:bg-black/25 ts-focus-ring"
            aria-label="Play video"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-xl text-zinc-900 shadow-xl shadow-black/40 ring-2 ring-white/30 sm:h-[72px] sm:w-[72px] sm:text-2xl">
              <FaPlay className="ml-1" />
            </span>
          </button>
        ) : null}

        {!videoError && (
          <>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            void toggleFullscreen()
          }}
          className="absolute bottom-2 right-2 z-[22] inline-flex h-10 w-10 items-center justify-center rounded-xl bg-black/55 text-white/90 shadow-lg ring-1 ring-white/20 backdrop-blur-sm transition hover:bg-black/70 ts-focus-ring"
          aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
        >
          {fullscreen ? <FaCompress className="h-4 w-4" /> : <FaExpand className="h-4 w-4" />}
        </button>
        <TipVideoGiftOverlay videoId={videoId} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              className="ts-card pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl text-white transition hover:bg-white/10 ts-focus-ring"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <FaPause /> : <FaPlay />}
            </button>

            <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-3">
              <input
                aria-label="Progress"
                type="range"
                min={0}
                max={Math.max(0, duration)}
                value={Math.min(time, duration || 0)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="w-full accent-[var(--ts-accent)]"
                disabled={!ready}
              />
              <div className="hidden shrink-0 items-center gap-2 text-xs text-white/80 sm:flex">
                <span className="tabular-nums">{formatDuration(time)}</span>
                <span className="text-white/35">/</span>
                <span className="tabular-nums text-white/60">
                  {formatDuration(duration)}
                </span>
              </div>
            </div>

            <div className="pointer-events-auto hidden items-center gap-2 sm:flex">
              <button
                onClick={() => setMuted((m) => !m)}
                className="ts-card inline-flex h-11 w-11 items-center justify-center rounded-2xl text-white/85 transition hover:bg-white/10 ts-focus-ring"
                aria-label={muted ? "Unmute" : "Mute"}
              >
                {muted || volume === 0 ? <FaVolumeMute /> : <FaVolumeUp />}
              </button>
              <input
                aria-label="Volume"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-28 accent-[var(--ts-accent)]"
              />

              <div className="relative">
                <div className="ts-card inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-xs text-white/80 ring-1 ring-white/10">
                  <FaRegClock className="text-white/60" />
                  <select
                    value={rate}
                    onChange={(e) => setPlaybackRate(Number(e.target.value))}
                    className="bg-transparent text-xs text-white/85 focus:outline-none"
                    aria-label="Playback speed"
                  >
                    {rates.map((r) => (
                      <option key={r} value={r}>
                        {r}x
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-xs text-white/60 sm:hidden">
            <span className="tabular-nums">{formatDuration(time)}</span>
            <span className="tabular-nums">{formatDuration(duration)}</span>
          </div>

          <div className="mt-2 hidden text-[11px] text-white/45 sm:block">
            Quality: Auto (demo) • Speed: {rate}x
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  )
}

