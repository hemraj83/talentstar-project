"use client"

/**
 * Compact grid tile — thumbnail / video-frame fallback; hover preview; click play; double-click watch.
 */
import { useCallback, useEffect, useRef, useState, memo } from "react"
import { useRouter } from "next/navigation"
import { FaComment, FaEye, FaHeart, FaShare } from "react-icons/fa"
import type { TalentVideo } from "@/lib/types"
import { creators } from "@/data/videos"
import { formatCount, formatDuration } from "@/lib/format"
import { safePlayMediaVoid } from "@/lib/uxSafe"
import TipButton from "@/components/talent/TipButton"

const CLICK_DELAY_MS = 260

function VideoCard({ video }: { video: TalentVideo }) {
  const router = useRouter()
  const creator = creators.find((c) => c.id === video.creatorId)
  const creatorHandle = creator?.handle ?? (video.username || "creator")
  const toUserId = (video.uid ?? video.creatorId ?? "").trim()

  const [isHover, setIsHover] = useState(false)
  const [inlinePlaying, setInlinePlaying] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const inlineRef = useRef<HTMLVideoElement | null>(null)
  const posterFrameRef = useRef<HTMLVideoElement | null>(null)
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const thumb = video.thumbnailUrl?.trim() ?? ""
  const hasThumb = thumb.length > 0
  const videoSrc = video.videoUrl?.trim() ?? ""

  useEffect(() => {
    if (!inlinePlaying) return
    const el = inlineRef.current
    if (!el) return
    el.muted = false
    safePlayMediaVoid(el, { context: "VideoCard-inline", mutedFallback: false })
  }, [inlinePlaying])

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current)
    }
  }, [])

  const toggleInlinePlayback = useCallback(() => {
    const el = inlineRef.current
    if (!inlinePlaying) {
      setIsHover(false)
      setInlinePlaying(true)
      return
    }
    if (!el) return
    if (el.paused) {
      el.muted = false
      safePlayMediaVoid(el, { context: "VideoCard-toggle", mutedFallback: false })
    } else {
      el.pause()
    }
  }, [inlinePlaying])

  const scheduleSingleClick = useCallback(() => {
    if (clickTimerRef.current) clearTimeout(clickTimerRef.current)
    clickTimerRef.current = setTimeout(() => {
      clickTimerRef.current = null
      toggleInlinePlayback()
    }, CLICK_DELAY_MS)
  }, [toggleInlinePlayback])

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current)
        clickTimerRef.current = null
      }
      router.push(`/video/${video.id}`)
    },
    [router, video.id],
  )

  const onEnter = useCallback(() => {
    if (!inlinePlaying) setIsHover(true)
    router.prefetch(`/video/${video.id}`)
  }, [inlinePlaying, router, video.id])

  const onLeave = useCallback(() => {
    setIsHover(false)
    const h = videoRef.current
    if (h) {
      try {
        h.pause()
        h.currentTime = 0
      } catch {
        /* ignore */
      }
    }
  }, [])

  return (
    <div className="ts-card group overflow-hidden rounded-[var(--ts-radius)] ts-focus-ring">
      <div
        className="group group/media relative cursor-pointer overflow-hidden"
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        onClick={scheduleSingleClick}
        onDoubleClick={handleDoubleClick}
        role="button"
        tabIndex={0}
        aria-label={`Play ${video.title}. Double-click for full page.`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            scheduleSingleClick()
          }
        }}
      >
        <div className="relative aspect-video w-full overflow-hidden rounded-t-[var(--ts-radius)] bg-black ring-1 ring-white/10">
          {inlinePlaying && videoSrc ? (
            <video
              ref={inlineRef}
              src={videoSrc}
              className="absolute inset-0 z-[14] h-full w-full object-cover"
              playsInline
              muted={false}
              controls={false}
            />
          ) : isHover && videoSrc ? (
            <video
              ref={videoRef}
              src={videoSrc}
              className="absolute inset-0 z-[10] h-full w-full object-cover"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
            />
          ) : hasThumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumb}
              alt={video.title}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
              decoding="async"
            />
          ) : videoSrc ? (
            <video
              ref={posterFrameRef}
              src={videoSrc}
              className="absolute inset-0 h-full w-full object-cover"
              muted
              playsInline
              preload="metadata"
              onLoadedMetadata={(e) => {
                const v = e.currentTarget
                const dur = v.duration
                if (Number.isFinite(dur) && dur > 0) {
                  const t = Math.min(Math.max(0.25, dur * 0.12), Math.max(0, dur - 0.05))
                  v.currentTime = t
                }
              }}
              onSeeked={(e) => {
                e.currentTarget.pause()
              }}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-black text-xs text-white/45">
              No video source
            </div>
          )}

          {video.contentType === "ai" ? (
            <div className="absolute left-2 top-2 z-[11] rounded bg-violet-600/95 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ring-1 ring-violet-300/40">
              AI
            </div>
          ) : null}
          <div className="absolute bottom-2 left-2 z-[11] inline-flex items-center rounded-lg bg-black/60 px-2 py-1 text-[11px] font-semibold text-white ring-1 ring-white/10">
            {video.category}
          </div>
          <div className="absolute bottom-2 right-2 z-[11] inline-flex items-center rounded-lg bg-black/55 px-2 py-1 text-[11px] font-semibold text-white ring-1 ring-white/10">
            {formatDuration(video.durationSeconds)}
          </div>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5 ring-1 ring-white/10">
            <span className="text-xs font-semibold text-white">
              {(creator?.displayName ?? "TS")
                .split(" ")
                .slice(0, 2)
                .map((s) => s[0])
                .join("")}
            </span>
          </div>

          <div className="min-w-0">
            <div className="line-clamp-2 text-sm font-semibold leading-snug text-white">
              {video.title}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ts-text-2)]">
              <span className="truncate">@{creator?.handle ?? "creator"}</span>
              <span className="h-1 w-1 rounded-full bg-white/20" />
              <span className="inline-flex items-center gap-1">
                <FaEye className="text-[10px]" /> {formatCount(video.stats.views)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-white/75">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <FaHeart className="text-[11px] text-[var(--ts-primary)]" />{" "}
              {formatCount(video.stats.likes)}
            </span>
            <span className="inline-flex items-center gap-1">
              <FaComment className="text-[11px]" /> {formatCount(video.stats.comments)}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-white/70">
            <FaShare className="text-[11px]" /> {formatCount(video.stats.shares)}
          </span>
        </div>

        {toUserId ? (
          <div className="mt-4">
            <TipButton
              toUserId={toUserId}
              videoId={video.id}
              creatorHandle={creatorHandle}
              label="Tip"
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default memo(VideoCard)
