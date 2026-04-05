"use client"

/**
 * Home feed — real thumbnail when present; otherwise first video frame;
 * hover = muted looping preview; single click = play with sound; double click = watch page.
 */
import { useCallback, useEffect, useRef, useState, memo } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import type { TalentVideo } from "@/lib/types"
import { creators } from "@/data/videos"
import { formatCount, formatDuration } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import VideoEngagementOverlay from "@/components/video/VideoEngagementOverlay"
import { useWatchProgressRatio } from "@/hooks/useWatchProgressRatio"
import { safePlayMediaVoid } from "@/lib/uxSafe"
import { useAuthOptional } from "@/components/providers/AuthProvider"
import { getClientFirestore } from "@/lib/firebase/client"
import { followUser, getFollowState, unfollowUser } from "@/lib/firebase/profile"

const CLICK_DELAY_MS = 260

function MediumVideoCard({
  video,
  showNotInterested,
  onNotInterested,
  nextVideoUrl: _nextVideoUrl,
}: {
  video: TalentVideo
  showNotInterested?: boolean
  onNotInterested?: (videoId: string) => void
  nextVideoUrl?: string | null
}) {
  const router = useRouter()
  const auth = useAuthOptional()
  const creator = creators.find((c) => c.id === video.creatorId)
  const handle = (video.username ?? creator?.handle ?? (video.creatorId === "upload" ? "you" : "creator")).trim()
  const displayName = creator?.displayName ?? `@${handle}`
  const targetUid = (video.uid ?? video.creatorId ?? "").trim()
  const canFollow = Boolean(auth?.user?.userId && targetUid && auth.user.userId !== targetUid)
  const profileHref = handle ? `/profile/${encodeURIComponent(handle)}` : "#"

  const [isHover, setIsHover] = useState(false)
  const [inlinePlaying, setInlinePlaying] = useState(false)
  const [following, setFollowing] = useState(false)
  const [followBusy, setFollowBusy] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const inlineRef = useRef<HTMLVideoElement | null>(null)
  const posterFrameRef = useRef<HTMLVideoElement | null>(null)
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const watchProgressRatio = useWatchProgressRatio(video.id, video.durationSeconds)
  const thumb = video.thumbnailUrl?.trim() ?? ""
  const hasThumb = thumb.length > 0
  const videoSrc = video.videoUrl?.trim() ?? ""

  const showProgress =
    typeof watchProgressRatio === "number" &&
    watchProgressRatio > 0.02 &&
    watchProgressRatio < 0.999

  useEffect(() => {
    if (!inlinePlaying) return
    const el = inlineRef.current
    if (!el) return
    el.muted = false
    safePlayMediaVoid(el, { context: "MediumVideoCard-inline", mutedFallback: false })
  }, [inlinePlaying])

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!canFollow || !auth?.user?.userId) return
    void (async () => {
      try {
        const isFollowing = await getFollowState(getClientFirestore(), auth.user!.userId, targetUid)
        if (!cancelled) setFollowing(isFollowing)
      } catch {
        if (!cancelled) setFollowing(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [auth?.user?.userId, canFollow, targetUid])

  const handleFollowToggle = useCallback(async () => {
    if (!canFollow || !auth?.user?.userId || followBusy) return
    const prev = following
    setFollowBusy(true)
    setFollowing(!prev)
    try {
      const db = getClientFirestore()
      if (prev) {
        await unfollowUser(db, auth.user.userId, targetUid)
      } else {
        await followUser(db, auth.user.userId, targetUid)
      }
    } catch {
      setFollowing(prev)
    } finally {
      setFollowBusy(false)
    }
  }, [auth?.user?.userId, canFollow, followBusy, following, targetUid])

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
      safePlayMediaVoid(el, { context: "MediumVideoCard-inline-toggle", mutedFallback: false })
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

  const handleMouseEnter = useCallback(() => {
    if (!inlinePlaying) setIsHover(true)
    router.prefetch(`/video/${video.id}`)
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ts_preview_focus", { detail: { video } }))
    }
  }, [inlinePlaying, router, video])

  const handleMouseLeave = useCallback(() => {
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

  const handleMediaKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        scheduleSingleClick()
      }
    },
    [scheduleSingleClick],
  )

  const stopPropagationClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
  }, [])

  const onPosterLoadedMetadata = useCallback((e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget
    const dur = v.duration
    if (Number.isFinite(dur) && dur > 0) {
      const t = Math.min(Math.max(0.25, dur * 0.12), Math.max(0, dur - 0.05))
      v.currentTime = t
    }
  }, [])

  const onPosterSeeked = useCallback((e: React.SyntheticEvent<HTMLVideoElement>) => {
    e.currentTarget.pause()
  }, [])

  const handleNotInterestedClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      onNotInterested?.(video.id)
    },
    [onNotInterested, video.id],
  )

  const handleFollowButtonClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      void handleFollowToggle()
    },
    [handleFollowToggle],
  )

  return (
    <div className="relative">
      {showNotInterested && onNotInterested ? (
        <button
          type="button"
          className="absolute right-2 top-2 z-[20] rounded-lg bg-black/80 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/90 ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-black/90 ts-focus-ring"
          onClick={handleNotInterestedClick}
        >
          Not interested
        </button>
      ) : null}

      <article className="group overflow-hidden rounded-xl border border-white/5 bg-white/[0.01] transition duration-200 hover:scale-[1.02] hover:border-white/15 hover:bg-white/[0.03] hover:shadow-[0_18px_40px_-28px_rgba(0,0,0,0.65)]">
        <div
          className="group group/media relative cursor-pointer overflow-hidden rounded-xl"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onClick={scheduleSingleClick}
          onDoubleClick={handleDoubleClick}
          onKeyDown={handleMediaKeyDown}
          role="button"
          tabIndex={0}
          aria-label={`Play ${video.title}. Double-click to open full page.`}
        >
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black ring-1 ring-white/[0.06]">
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
              thumb.startsWith("/") ? (
                <Image
                  src={thumb}
                  alt={video.title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  loading="lazy"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumb}
                  alt={video.title}
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              )
            ) : videoSrc ? (
              <video
                ref={posterFrameRef}
                src={videoSrc}
                className="absolute inset-0 h-full w-full object-cover"
                muted
                playsInline
                preload="metadata"
                onLoadedMetadata={onPosterLoadedMetadata}
                onSeeked={onPosterSeeked}
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-black text-xs text-white/45">
                No video source
              </div>
            )}

            {showProgress ? (
              <div
                className="pointer-events-none absolute bottom-0 left-0 right-0 z-[8] h-0.5 bg-black/40"
                aria-hidden
              >
                <div
                  className="h-full bg-white/85"
                  style={{ width: `${Math.min(100, Math.max(0, watchProgressRatio! * 100))}%` }}
                />
              </div>
            ) : null}

            <div className="absolute bottom-2 right-2 z-[11] rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white shadow-sm">
              {formatDuration(video.durationSeconds)}
            </div>
            <Link
              href={profileHref}
              className="absolute left-2 top-2 z-[11] flex items-center gap-2 rounded-full bg-black/60 px-1.5 py-1 ring-1 ring-white/10 backdrop-blur"
              onClick={stopPropagationClick}
            >
              <div className="h-6 w-6 overflow-hidden rounded-full ring-1 ring-white/20">
                <ImageWithFallback
                  src={video.userProfilePic || creator?.avatarUrl || "/avatars/placeholder.svg"}
                  alt={handle}
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="max-w-[110px] truncate text-[10px] font-semibold text-white/90">@{handle}</span>
            </Link>
            {canFollow ? (
              <button
                type="button"
                onClick={handleFollowButtonClick}
                disabled={followBusy}
                className="absolute right-2 top-2 z-[12] rounded-full bg-white/90 px-2 py-1 text-[10px] font-semibold text-black transition hover:bg-white disabled:opacity-70"
              >
                {following ? "Following" : "Follow"}
              </button>
            ) : null}
            {video.contentType === "ai" ? (
              <div className="absolute right-2 top-2 z-[11] rounded bg-violet-600/95 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ring-1 ring-violet-300/40">
                AI
              </div>
            ) : null}
            {video.stats?.likes != null ? (
              <div className="absolute bottom-2 left-2 z-[11] rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white/90">
                ♥ {formatCount(video.stats.likes)}
              </div>
            ) : null}
          </div>

          <VideoEngagementOverlay videoId={video.id} />
        </div>

        <div className="mt-2 flex gap-3 px-0.5 pb-1">
          <Link
            href={profileHref}
            className="relative mt-0.5 h-9 w-9 shrink-0 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/10"
            onClick={stopPropagationClick}
          >
            <ImageWithFallback
              src={video.userProfilePic || creator?.avatarUrl || "/avatars/placeholder.svg"}
              alt={handle}
              className="h-full w-full object-cover"
            />
          </Link>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white group-hover:text-white">
              {video.title}
            </h3>
            <Link
              href={profileHref}
              className="mt-1 block truncate text-xs font-semibold text-zinc-300 hover:text-white"
              onClick={stopPropagationClick}
            >
              {video.username ? `@${video.username}` : displayName}
            </Link>
            <p className="mt-0.5 text-xs font-normal text-zinc-500">
              {formatCount(video.stats.views)} views
            </p>
          </div>
        </div>
      </article>
    </div>
  )
}

export default memo(MediumVideoCard)
