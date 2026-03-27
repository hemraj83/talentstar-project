"use client"

import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react"
import Link from "next/link"
import { FaVolumeMute, FaVolumeUp } from "react-icons/fa"
import ActionPanel from "@/components/ActionPanel"
import CommentsModal, { type ShortComment } from "@/components/CommentsModal"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { creators } from "@/data/videos"
import { formatCount } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import { safePlayMedia } from "@/lib/uxSafe"

export type ShortVideo = {
  id: string
  videoUrl: string
  user: { handle: string }
  creatorId?: string
  likes: number
  comments: number
  caption: string
  music?: string
  /** Optional: for FYP watch-session tracking */
  category?: string
  durationSeconds?: number
  contentType?: "real" | "ai"
}

const INITIAL_COMMENT_TIME_ISO = "2024-01-01T00:00:00.000Z"
const INITIAL_COMMENTS: ShortComment[] = [
  { id: "c1", user: { handle: "soundscout" }, message: "This is premium. Keep going.", createdAtISO: INITIAL_COMMENT_TIME_ISO, likes: 42 },
  { id: "c2", user: { handle: "neonpulse" }, message: "Double-tap works! Love the UX.", createdAtISO: INITIAL_COMMENT_TIME_ISO, likes: 12 },
]

type CommentErrorPayload = {
  error?: string
  retryAfterSeconds?: number
}

type ApiCommentRow = {
  id: string
  authorHandle?: string
  message: string
  createdAtISO: string
  likes?: number
}

type Props = {
  item: ShortVideo
  isActive: boolean
  shouldPreload: boolean
  nextVideoUrl?: string | null
  onEnded?: () => void
  containerClassName?: string
}

function ShortVideoCardComponent({
  item,
  isActive,
  shouldPreload,
  nextVideoUrl,
  onEnded,
  containerClassName,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const lastTapRef = useRef<number>(0)
  const muteTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const muteIconTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const volumeBeforeMuteRef = useRef<number>(0.8)

  const [liked, setLiked] = useState(false)
  const [likes, setLikes] = useState(item.likes)
  const [saved, setSaved] = useState(false)
  const [muted, setMuted] = useState(true)
  const [progress, setProgress] = useState(0)
  const [showHeart, setShowHeart] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [commentsCount, setCommentsCount] = useState(item.comments)
  const [commentsList, setCommentsList] = useState<ShortComment[]>(INITIAL_COMMENTS)
  const [buffering, setBuffering] = useState(true)
  const [mediaReady, setMediaReady] = useState(false)
  const [showMuteIcon, setShowMuteIcon] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [showStarBurst, setShowStarBurst] = useState(false)
  const [insufficientAlert, setInsufficientAlert] = useState(false)
  const [supportCount, setSupportCount] = useState<number>(0)
  const [supportLoading, setSupportLoading] = useState(false)
  const [quickCommentOpen, setQuickCommentOpen] = useState(false)
  const [quickCommentDraft, setQuickCommentDraft] = useState("")
  const [quickCommentSubmitting, setQuickCommentSubmitting] = useState(false)

  const userId = useAnonUserId()
  const wallet = useWalletOptional()

  const lastWatchTickAtRef = useRef<number | null>(null)
  const watchTickTimeoutRef = useRef<number | null>(null)
  const sessionWatchTimeRef = useRef(0)
  const durationRef = useRef(0)
  const sessionReportedRef = useRef(false)

  const likeInFlightRef = useRef(false)
  const didHydrateLikeForVideoRef = useRef<string | null>(null)

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current)
      if (muteIconTimerRef.current) clearTimeout(muteIconTimerRef.current)
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current)
      if (muteTapTimerRef.current) clearTimeout(muteTapTimerRef.current)
    }
  }, [])

  // Sync muted state to video element (single source of truth)
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    el.muted = muted
    if (!muted) el.volume = volumeBeforeMuteRef.current
  }, [muted])

  useEffect(() => {
    setMediaReady(false)
  }, [item.id])

  // Play when active, pause when not; smooth behavior
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    if (isActive) {
      void safePlayMedia(el, { context: "ShortVideoCard", mutedFallback: true })
    } else {
      el.pause()
    }
  }, [isActive])

  useEffect(() => {
    if (typeof window === "undefined") return
    const onOtherPlay = (event: Event) => {
      const detail = (event as CustomEvent<{ videoId?: string }>).detail
      if (!detail?.videoId || detail.videoId === item.id) return
      videoRef.current?.pause()
    }
    window.addEventListener("ts_video_playing", onOtherPlay as EventListener)
    return () => window.removeEventListener("ts_video_playing", onOtherPlay as EventListener)
  }, [item.id])

  useEffect(() => {
    const el = videoRef.current
    if (!el || typeof window === "undefined") return
    const onPlay = () => {
      window.dispatchEvent(new CustomEvent("ts_video_playing", { detail: { videoId: item.id } }))
    }
    el.addEventListener("play", onPlay)
    return () => el.removeEventListener("play", onPlay)
  }, [item.id])

  // Progress (throttle via requestAnimationFrame or single listener)
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const onTimeUpdate = () => {
      if (!Number.isFinite(el.duration) || el.duration <= 0) return
      setProgress(el.currentTime / el.duration)
    }
    el.addEventListener("timeupdate", onTimeUpdate)
    return () => el.removeEventListener("timeupdate", onTimeUpdate)
  }, [])

  // Buffering / loading state
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const onWaiting = () => setBuffering(true)
    const onCanPlay = () => setBuffering(false)
    const onPlaying = () => setBuffering(false)
    const onStalled = () => setBuffering(true)
    el.addEventListener("waiting", onWaiting)
    el.addEventListener("canplay", onCanPlay)
    el.addEventListener("playing", onPlaying)
    el.addEventListener("stalled", onStalled)
    return () => {
      el.removeEventListener("waiting", onWaiting)
      el.removeEventListener("canplay", onCanPlay)
      el.removeEventListener("playing", onPlaying)
      el.removeEventListener("stalled", onStalled)
    }
  }, [])

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      if (!m) volumeBeforeMuteRef.current = videoRef.current?.volume ?? 0.8
      return !m
    })
    setShowMuteIcon(true)
    if (muteIconTimerRef.current) clearTimeout(muteIconTimerRef.current)
    muteIconTimerRef.current = setTimeout(() => {
      setShowMuteIcon(false)
      muteIconTimerRef.current = null
    }, 800)
  }, [])

  const triggerHeart = useCallback(() => {
    if (heartTimerRef.current) clearTimeout(heartTimerRef.current)
    setShowHeart(true)
    heartTimerRef.current = setTimeout(() => {
      setShowHeart(false)
      heartTimerRef.current = null
    }, 520)
  }, [])

  const reportWatchSeconds = useCallback(
    async (seconds: number) => {
      if (!Number.isFinite(seconds) || seconds <= 0) return
      sessionWatchTimeRef.current += seconds
      try {
        const body: Record<string, unknown> = {
          videoId: item.id,
          seconds,
        }
        if (userId) body.userId = userId
        if (item.category) body.category = item.category
        await fetch("/api/watch-time", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      } catch {
        // ignore network errors
      }
    },
    [item.id, item.category, userId],
  )

  const reportWatchSession = useCallback(async () => {
    if (sessionReportedRef.current || !userId) return
    sessionReportedRef.current = true
    const total = sessionWatchTimeRef.current
    const dur = durationRef.current || item.durationSeconds || 0
    try {
      await fetch("/api/watch-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId: item.id,
          userId,
          duration: dur,
          watchTimeSeconds: total,
          ...(item.category ? { category: item.category } : {}),
        }),
      })
    } catch {
      // ignore
    }
  }, [item.id, item.category, item.durationSeconds, userId])

  // Set duration from video element
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const onMeta = () => {
      durationRef.current = Number.isFinite(el.duration) ? el.duration : 0
    }
    if (el.duration && Number.isFinite(el.duration)) durationRef.current = el.duration
    el.addEventListener("loadedmetadata", onMeta)
    return () => el.removeEventListener("loadedmetadata", onMeta)
  }, [])

  // Reset session when card becomes active; report when user swipes away
  useEffect(() => {
    if (isActive) {
      sessionReportedRef.current = false
      sessionWatchTimeRef.current = 0
      return
    }
    void reportWatchSession()
  }, [isActive, reportWatchSession])

  // Tick watch time while the card is active.
  useEffect(() => {
    if (!isActive) return
    const el = videoRef.current
    if (!el) return

    lastWatchTickAtRef.current = Date.now()

    const tick = async () => {
      const activeEl = videoRef.current
      const lastAt = lastWatchTickAtRef.current
      if (!activeEl || !lastAt) return
      if (activeEl.paused || activeEl.ended) return

      const now = Date.now()
      const deltaSeconds = Math.max(0, (now - lastAt) / 1000)
      lastWatchTickAtRef.current = now
      void reportWatchSeconds(deltaSeconds)

      watchTickTimeoutRef.current = window.setTimeout(tick, 5000) as unknown as number
    }

    watchTickTimeoutRef.current = window.setTimeout(tick, 5000) as unknown as number

    return () => {
      if (watchTickTimeoutRef.current) window.clearTimeout(watchTickTimeoutRef.current)
      watchTickTimeoutRef.current = null

      const lastAt = lastWatchTickAtRef.current
      lastWatchTickAtRef.current = null
      if (lastAt) {
        const deltaSeconds = Math.max(0, (Date.now() - lastAt) / 1000)
        void reportWatchSeconds(deltaSeconds)
      }
    }
  }, [isActive, reportWatchSeconds])

  const syncLike = useCallback(
    async (nextLiked: boolean) => {
      if (!userId) return
      if (likeInFlightRef.current) return
      likeInFlightRef.current = true
      try {
        const action = nextLiked ? "like" : "unlike"
        const res = await fetch("/api/like", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoId: item.id,
            userId,
            action,
            ...(item.category ? { category: item.category } : {}),
          }),
        })
        if (!res.ok) return
        const data = (await res.json()) as { liked: boolean; likes: number }
        setLiked(Boolean(data.liked))
        if (typeof data.likes === "number") setLikes(data.likes)
      } catch {
        // ignore network errors
      } finally {
        likeInFlightRef.current = false
      }
    },
    [item.id, item.category, userId],
  )

  // Hydrate like state when this card becomes active.
  useEffect(() => {
    if (!isActive) return
    if (!userId) return
    if (didHydrateLikeForVideoRef.current === item.id) return
    didHydrateLikeForVideoRef.current = item.id

    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(
          `/api/like?videoId=${encodeURIComponent(item.id)}&userId=${encodeURIComponent(userId)}`,
        )
        if (!res.ok) return
        const data = (await res.json()) as { liked: boolean; likes: number }
        if (cancelled) return
        setLiked(Boolean(data.liked))
        if (typeof data.likes === "number") setLikes(data.likes)
      } catch {
        // ignore network errors
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isActive, item.id, userId])

  const like = useCallback(() => {
    if (liked) return
    setLiked(true)
    setLikes((n) => n + 1)
    triggerHeart()
    void syncLike(true)
  }, [liked, syncLike, triggerHeart])

  const DOUBLE_TAP_MS = 380

  const scheduleMuteToggle = useCallback(() => {
    if (muteTapTimerRef.current) clearTimeout(muteTapTimerRef.current)
    muteTapTimerRef.current = setTimeout(() => {
      toggleMute()
      muteTapTimerRef.current = null
    }, 300)
  }, [toggleMute])

  /** Single tap → mute (delayed); two taps within window → like (TikTok-style). */
  const onVideoTap = useCallback(() => {
    const now = Date.now()
    const delta = now - lastTapRef.current
    lastTapRef.current = now
    if (delta > 0 && delta < DOUBLE_TAP_MS) {
      if (muteTapTimerRef.current) {
        clearTimeout(muteTapTimerRef.current)
        muteTapTimerRef.current = null
      }
      like()
      return
    }
    scheduleMuteToggle()
  }, [like, scheduleMuteToggle])

  const onVideoDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (muteTapTimerRef.current) {
        clearTimeout(muteTapTimerRef.current)
        muteTapTimerRef.current = null
      }
      like()
    },
    [like],
  )

  const onPressStart = useCallback(() => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current)
    longPressTimerRef.current = setTimeout(() => toggleMute(), 400)
  }, [toggleMute])

  const onPressEnd = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }, [])

  const handleLike = useCallback(() => {
    const next = !liked
    if (next) triggerHeart()
    setLiked(next)
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)))
    void syncLike(next)
  }, [liked, syncLike, triggerHeart])

  const handleComment = useCallback(() => setQuickCommentOpen((v) => !v), [])
  const handleCloseComments = useCallback(() => setCommentsOpen(false), [])

  const addComment = useCallback(
    async (message: string): Promise<ShortComment | null> => {
      if (!userId) throw new Error("You need to be logged in to comment.")

      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: item.id, message, userId }),
      })

      if (!res.ok) {
        let payload: CommentErrorPayload | null = null
        try {
          payload = (await res.json()) as CommentErrorPayload
        } catch {
          // ignore
        }
        if (res.status === 429 && typeof payload?.retryAfterSeconds === "number") {
          throw new Error(`Rate limited. Try again in ${payload.retryAfterSeconds}s.`)
        }
        throw new Error(payload?.error ?? "Failed to add comment.")
      }

      const data = (await res.json()) as { comment: ApiCommentRow }
      const c = data.comment
      const short: ShortComment = {
        id: c.id,
        user: { handle: c.authorHandle ?? "you" },
        message: c.message,
        createdAtISO: c.createdAtISO,
        likes: typeof c.likes === "number" ? c.likes : 0,
      }
      setCommentsCount((n) => n + 1)
      return short
    },
    [item.id, userId],
  )

  // Load comments when the quick comment popup opens.
  useEffect(() => {
    if (!commentsOpen) return

    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(
          `/api/comments?videoId=${encodeURIComponent(item.id)}`,
        )
        if (!res.ok) return
        const data = (await res.json()) as { comments: ApiCommentRow[] }
        if (cancelled) return

        const mapped: ShortComment[] = Array.isArray(data.comments)
          ? data.comments.map((c: ApiCommentRow) => ({
              id: c.id,
              user: { handle: c.authorHandle ?? "you" },
              message: c.message,
              createdAtISO: c.createdAtISO,
              likes: typeof c.likes === "number" ? c.likes : 0,
            }))
          : []

        setCommentsList(mapped.length ? mapped : INITIAL_COMMENTS)
        setCommentsCount(mapped.length ? mapped.length : item.comments)
      } catch {
        // ignore
      }
    })()

    return () => {
      cancelled = true
    }
  }, [commentsOpen, item.id, item.comments])

  // Fetch support count when card becomes active
  useEffect(() => {
    if (!isActive || !item.creatorId) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(
          `/api/transactions/video?videoId=${encodeURIComponent(item.id)}`,
        )
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { supportCount?: number }
        if (!cancelled && typeof data.supportCount === "number") {
          setSupportCount(data.supportCount)
        }
      } catch {
        // ignore
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isActive, item.id, item.creatorId])

  const supportInFlightRef = useRef(false)
  const starBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const insufficientTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleSupport = useCallback(async () => {
    if (!userId || !item.creatorId || supportInFlightRef.current || !wallet) return
    const balance = wallet.balance
    if (typeof balance !== "number" || balance < 100) {
      setInsufficientAlert(true)
      if (insufficientTimerRef.current) clearTimeout(insufficientTimerRef.current)
      insufficientTimerRef.current = setTimeout(() => {
        setInsufficientAlert(false)
        insufficientTimerRef.current = null
      }, 2500)
      return
    }
    supportInFlightRef.current = true
    setSupportLoading(true)
    wallet.optimisticDeduct(100)
    setShowStarBurst(true)
    if (starBurstTimerRef.current) clearTimeout(starBurstTimerRef.current)
    starBurstTimerRef.current = setTimeout(() => {
      setShowStarBurst(false)
      starBurstTimerRef.current = null
    }, 450)
    try {
      const res = await fetch("/api/coin/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          toUserId: item.creatorId,
          videoId: item.id,
          type: "support",
        }),
      })
      if (res.ok) {
        void wallet.refresh()
        setSupportCount((c) => c + 1)
      } else {
        wallet.revertDeduct(100)
      }
    } catch {
      wallet.revertDeduct(100)
    } finally {
      supportInFlightRef.current = false
      setSupportLoading(false)
    }
  }, [userId, item.creatorId, item.id, wallet])

  useEffect(() => {
    return () => {
      if (starBurstTimerRef.current) clearTimeout(starBurstTimerRef.current)
      if (insufficientTimerRef.current) clearTimeout(insufficientTimerRef.current)
    }
  }, [])

  const handleShare = useCallback(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    const url = `${origin}/video/${item.id}`
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: item.caption || "TalentStar", text: item.caption, url })
      return
    }
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url)
    }
  }, [item.id, item.caption])
  const handleSave = useCallback(() => setSaved((v) => !v), [])

  const submitQuickComment = useCallback(async () => {
    const message = quickCommentDraft.trim()
    if (!message || quickCommentSubmitting) return
    setQuickCommentSubmitting(true)
    try {
      await addComment(message)
      setQuickCommentDraft("")
      setQuickCommentOpen(false)
      setCommentsOpen(true)
    } finally {
      setQuickCommentSubmitting(false)
    }
  }, [addComment, quickCommentDraft, quickCommentSubmitting])

  const creator = useMemo(
    () => creators.find((c) => c.handle === item.user.handle),
    [item.user.handle],
  )

  const containerClass = useMemo(
    () =>
      [
        "relative w-full snap-start overflow-hidden rounded-3xl border border-white/10 bg-black ring-1 ring-white/5",
        containerClassName ?? "h-[calc(100svh-92px)] min-h-[calc(100svh-92px)]",
      ].join(" "),
    [containerClassName],
  )

  return (
    <div className={containerClass}>
      {videoError ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-zinc-900/95 p-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-800 ring-1 ring-white/10">
            <span className="text-3xl" aria-hidden>⚠️</span>
          </div>
          <p className="text-sm font-medium text-white/90">Video unavailable</p>
          <p className="text-xs text-white/60">This video could not be loaded.</p>
        </div>
      ) : (
        <>
        {isActive && !mediaReady && !videoError ? (
          <div
            className="pointer-events-none absolute inset-0 z-[1] bg-zinc-900/80 [animation:tsShortPulse_1s_ease-in-out_infinite]"
            aria-hidden
          />
        ) : null}
        <style>{`
          @keyframes tsShortPulse { 0%,100%{opacity:0.75} 50%{opacity:1} }
        `}</style>
        <video
          ref={videoRef}
          src={item.videoUrl}
          className="h-full w-full object-cover transition-opacity duration-200"
          style={{ opacity: isActive ? 1 : 0.94 }}
          playsInline
          muted={muted}
          preload={shouldPreload ? "auto" : "metadata"}
          onLoadedData={() => setMediaReady(true)}
          onError={() => setVideoError(true)}
          onEnded={() => {
            if (!isActive) return
            void reportWatchSession()
            onEnded?.()
          }}
          onPointerDown={onPressStart}
          onPointerUp={onPressEnd}
          onPointerCancel={onPressEnd}
          onPointerLeave={onPressEnd}
          onClick={onVideoTap}
          onDoubleClick={onVideoDoubleClick}
          aria-label={`Short by @${item.user.handle}`}
        />
        </>
      )}
      {shouldPreload && nextVideoUrl ? (
        <video
          src={nextVideoUrl}
          className="pointer-events-none fixed left-[-9999px] top-0 h-px w-px opacity-0"
          muted
          playsInline
          preload="metadata"
          aria-hidden
          tabIndex={-1}
        />
      ) : null}

      {/* Gradient overlay (hide when video error) */}
      {!videoError && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/0 to-black/15" />
      )}

      {/* Loading spinner when buffering (hide when video error) */}
      {!videoError && buffering && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/20 border-t-white" aria-hidden />
        </div>
      )}

      {/* Progress bar (hide when video error) */}
      {!videoError && (
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 bg-white/10">
          <div
            className="h-full bg-[var(--ts-accent)] transition-[width] duration-150"
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
      )}

      {/* Heart animation (double-tap) */}
      {showHeart && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="text-7xl opacity-0 [animation:tsHeart_520ms_ease-out_forwards]">❤️</span>
        </div>
      )}

      {/* Mute / Unmute icon (visible on tap, then fades) */}
      <div
        className={[
          "pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/50 p-4 transition-opacity duration-300",
          showMuteIcon ? "opacity-100" : "opacity-0",
        ].join(" ")}
        aria-hidden
      >
        {muted ? (
          <FaVolumeMute className="h-10 w-10 text-white" />
        ) : (
          <FaVolumeUp className="h-10 w-10 text-white" />
        )}
      </div>

      {/* Persistent mute hint (top) */}
      <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/50 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/10">
        {muted ? <FaVolumeMute className="h-3.5 w-3.5" /> : <FaVolumeUp className="h-3.5 w-3.5 text-[var(--ts-accent)]" />}
        <span>{muted ? "Tap to unmute" : "Tap to mute"}</span>
      </div>

      {item.contentType === "ai" ? (
        <div className="pointer-events-none absolute right-4 top-14 rounded-full bg-violet-600/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white ring-1 ring-violet-300/40">
          AI Generated
        </div>
      ) : null}

      <style>{`
        @keyframes tsHeart {
          0% { transform: scale(0.6); opacity: 0; }
          20% { opacity: 1; }
          60% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1.5); opacity: 0; }
        }
      `}</style>

      {/* Creator overlay */}
      <div className="pointer-events-none absolute bottom-6 left-4 right-[4.75rem] max-w-[min(100%,calc(100%-5.5rem))]">
        <div className="flex items-center gap-2">
          {creator ? (
            <div className="h-7 w-7 shrink-0 overflow-hidden rounded-full ring-1 ring-white/10">
              <ImageWithFallback
                src={creator.avatarUrl}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          ) : null}
          <span className="text-sm font-semibold text-white">@{item.user.handle}</span>
          {creator ? (
            <span className="text-xs text-white/65">{formatCount(creator.followers)} followers</span>
          ) : null}
          <Link
            href={`/profile/${item.user.handle}`}
            className="pointer-events-auto rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/10 hover:bg-white/15 ts-focus-ring"
          >
            Profile
          </Link>
        </div>
        <p className="mt-2 line-clamp-2 text-sm text-white/90">{item.caption}</p>
        <p className="mt-2 text-xs text-white/70">{item.music ?? "♪ Original audio"}</p>
      </div>

      <ActionPanel
        creatorHandle={item.user.handle}
        liked={liked}
        likes={likes}
        comments={commentsCount}
        saved={saved}
        onLike={handleLike}
        onComment={handleComment}
        onShare={handleShare}
        onSave={handleSave}
        onSupport={item.creatorId && wallet ? handleSupport : undefined}
        supportDisabled={!item.creatorId || !wallet || supportLoading}
        supportLoading={supportLoading}
        balance={wallet?.balance ?? null}
        supportCount={supportCount}
        showStarBurst={showStarBurst}
        insufficientAlert={insufficientAlert}
      />

      {quickCommentOpen ? (
        <div className="absolute bottom-24 left-4 right-4 z-[25] rounded-2xl border border-white/15 bg-black/75 p-2 backdrop-blur">
          <div className="flex items-center gap-2">
            <input
              value={quickCommentDraft}
              onChange={(e) => setQuickCommentDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void submitQuickComment()
              }}
              placeholder="Quick comment..."
              className="w-full rounded-xl bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/45 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void submitQuickComment()}
              disabled={quickCommentSubmitting}
              className="rounded-xl bg-[var(--ts-accent-2)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              Send
            </button>
          </div>
        </div>
      ) : null}

      <CommentsModal
        open={commentsOpen}
        onClose={handleCloseComments}
        caption={item.caption}
        initialComments={commentsList}
        onAddComment={addComment}
      />
    </div>
  )
}

const ShortVideoCard = memo(ShortVideoCardComponent)
export default ShortVideoCard
