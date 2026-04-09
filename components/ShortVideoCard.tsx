"use client"

import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react"
import { motion, useReducedMotion } from "framer-motion"
import Link from "next/link"
import { FaPause, FaPlay, FaVolumeMute, FaVolumeUp } from "react-icons/fa"
import ActionPanel from "@/components/ActionPanel"
import CommentsModal, { type ShortComment } from "@/components/CommentsModal"
import ShortsHeartBurst from "@/components/shorts/ShortsHeartBurst"
import ShortsShareSheet from "@/components/shorts/ShortsShareSheet"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { useWalletSimOptional } from "@/components/wallet/WalletSimProvider"
import { creators } from "@/data/videos"
import { formatCount } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import { getShortsSoundOn, setShortsSoundOn } from "@/lib/shortsSoundPreference"
import { isVideoSaved, toggleSavedVideo } from "@/lib/savedVideosStore"
import { instantTapSpring } from "@/lib/shortsEngagementMotion"
import { safePlayMedia } from "@/lib/uxSafe"
import TipButton from "@/components/talent/TipButton"
import TipVideoGiftOverlay from "@/components/tip/TipVideoGiftOverlay"

/** One Shorts slide: video engine + stacked overlays + action rail + comments + wallet/sim supporters. */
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
  contentType?: "solo" | "group" | "ai"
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
  /** When the active slide’s `<video>` errors, parent may auto-advance. */
  onActiveVideoError?: () => void
  onEnded?: () => void
  containerClassName?: string
  /** Full-bleed on small screens; rounded chrome from `sm` (TikTok-style main feed). */
  edgeToEdge?: boolean
}

function ShortVideoCardComponent({
  item,
  isActive,
  shouldPreload,
  onActiveVideoError,
  onEnded,
  containerClassName,
  edgeToEdge = false,
}: Props) {
  // Refs & state span playback, overlays, action rail, comments, and wallet.
  // Section headers below mark where each domain’s logic continues (order follows hooks rules).
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const lastTapRef = useRef<number>(0)
  /** Debounce single tap vs double-tap (like). */
  const playbackTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const chromeHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveBumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const likeBumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const muteIconTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const volumeBeforeMuteRef = useRef<number>(0.8)

  const [liked, setLiked] = useState(false)
  const [likes, setLikes] = useState(item.likes)
  /** false until after mount — localStorage in useState breaks SSR/client hydration match. */
  const [saved, setSaved] = useState(false)
  const [saveBump, setSaveBump] = useState(false)
  const [likeBump, setLikeBump] = useState(false)
  /** true until after mount — matches server; real preference from localStorage in useEffect. */
  const [muted, setMuted] = useState(true)
  const [progress, setProgress] = useState(0)
  const [heartBurstKey, setHeartBurstKey] = useState<number | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [commentsCount, setCommentsCount] = useState(item.comments)
  const [commentsList, setCommentsList] = useState<ShortComment[]>(INITIAL_COMMENTS)
  const [buffering, setBuffering] = useState(true)
  const [mediaReady, setMediaReady] = useState(false)
  const [showMuteIcon, setShowMuteIcon] = useState(false)
  /** Mirrors `<video>` play state for paused overlay (events are source of truth). */
  const [playing, setPlaying] = useState(false)
  /** Transient play/pause + mute pill (auto-hide). */
  const [showPlaybackChrome, setShowPlaybackChrome] = useState(false)
  const [videoError, setVideoError] = useState(false)
  /* Support rail: `handleSupport` + feedback state are implemented but `ActionPanel` is called with
   * `onSupport={undefined}` (product choice). Fetch + handlers stay for future wiring. */
  /* eslint-disable @typescript-eslint/no-unused-vars -- first tuple element unread until rail enabled */
  const [showStarBurst, setShowStarBurst] = useState(false)
  const [insufficientAlert, setInsufficientAlert] = useState(false)
  const [supportCount, setSupportCount] = useState<number>(0)
  const [supportLoading, setSupportLoading] = useState(false)
  /* eslint-enable @typescript-eslint/no-unused-vars */
  const reduceMotion = useReducedMotion()
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const walletSim = useWalletSimOptional()
  const supporters = walletSim ? walletSim.getTopSupporters(item.id, 3) : []

  const lastWatchTickAtRef = useRef<number | null>(null)
  const watchTickTimeoutRef = useRef<number | null>(null)
  const sessionWatchTimeRef = useRef(0)
  const durationRef = useRef(0)
  const sessionReportedRef = useRef(false)
  const mutedRef = useRef(muted)
  const isActiveRef = useRef(isActive)
  const progressTickRef = useRef<{ lastEmit: number; raf: number | null }>({ lastEmit: 0, raf: null })
  const heartSeqRef = useRef(0)
  /** Ignore tap/double-tap after vertical/drag slop (scroll vs tap). */
  const videoPointerOriginRef = useRef<{ x: number; y: number } | null>(null)
  const videoSlopExceededRef = useRef(false)

  // ---------------------------------------------------------------------------
  // LIKES — server sync when slide is active; in-flight guard.
  // ---------------------------------------------------------------------------
  const likeInFlightRef = useRef(false)
  const didHydrateLikeForVideoRef = useRef<string | null>(null)

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current)
      if (muteIconTimerRef.current) clearTimeout(muteIconTimerRef.current)
      if (playbackTapTimerRef.current) clearTimeout(playbackTapTimerRef.current)
      if (chromeHideTimerRef.current) clearTimeout(chromeHideTimerRef.current)
      if (saveBumpTimerRef.current) clearTimeout(saveBumpTimerRef.current)
      if (likeBumpTimerRef.current) clearTimeout(likeBumpTimerRef.current)
    }
  }, [])

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  useEffect(() => {
    isActiveRef.current = isActive
  }, [isActive])

  // ---------------------------------------------------------------------------
  // VIDEO PLAYBACK (effects) — mute↔element, active-slide play/pause, single-
  // player coordination (`ts_video_playing`), progress, buffering.
  // ---------------------------------------------------------------------------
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

  useEffect(() => {
    setSaved(isVideoSaved(item.id))
  }, [item.id])

  useEffect(() => {
    setMuted(!getShortsSoundOn())
  }, [])

  useEffect(() => {
    const onSavedChanged = () => setSaved(isVideoSaved(item.id))
    window.addEventListener("ts_saved_videos_changed", onSavedChanged)
    return () => window.removeEventListener("ts_saved_videos_changed", onSavedChanged)
  }, [item.id])

  // Play when active, pause when not; sync UI if browser forces muted autoplay
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    if (!isActive) {
      el.pause()
      return
    }
    let cancelled = false
    void (async () => {
      await safePlayMedia(el, { context: "ShortVideoCard", mutedFallback: true })
      if (cancelled) return
      if (!mutedRef.current && el.muted) setMuted(true)
    })()
    return () => {
      cancelled = true
    }
  }, [isActive])

  /** Do NOT strip `src` when inactive — neighbors stay mounted in Shorts WINDOW; removing `src`
   *  breaks the next slide (black screen + spinner forever). Pause only. */
  useEffect(() => {
    const el = videoRef.current
    if (!el || isActive) return
    el.pause()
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

  // Progress: inactive slides skip updates; throttle to limit re-renders while scrubbing time.
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const flush = () => {
      progressTickRef.current.raf = null
      if (!isActiveRef.current) return
      if (!Number.isFinite(el.duration) || el.duration <= 0) return
      setProgress(el.currentTime / el.duration)
    }
    const onTimeUpdate = () => {
      if (!isActiveRef.current) return
      const now = performance.now()
      if (now - progressTickRef.current.lastEmit < 130) {
        if (progressTickRef.current.raf == null) {
          progressTickRef.current.raf = requestAnimationFrame(flush)
        }
        return
      }
      progressTickRef.current.lastEmit = now
      flush()
    }
    el.addEventListener("timeupdate", onTimeUpdate)
    return () => {
      el.removeEventListener("timeupdate", onTimeUpdate)
      if (progressTickRef.current.raf != null) {
        cancelAnimationFrame(progressTickRef.current.raf)
        progressTickRef.current.raf = null
      }
    }
  }, [item.id, item.videoUrl])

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
  }, [item.id, item.videoUrl])

  // `playing` for paused-state UI (play/pause events only — no polling).
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    el.addEventListener("play", onPlay)
    el.addEventListener("pause", onPause)
    setPlaying(!el.paused && !el.ended)
    return () => {
      el.removeEventListener("play", onPlay)
      el.removeEventListener("pause", onPause)
    }
  }, [item.id, item.videoUrl])

  useEffect(() => {
    if (!isActive) {
      setShowPlaybackChrome(false)
      if (chromeHideTimerRef.current) {
        clearTimeout(chromeHideTimerRef.current)
        chromeHideTimerRef.current = null
      }
    }
  }, [isActive])

  // ---------------------------------------------------------------------------
  // UI OVERLAY (video surface) — play/pause, mute, auto-hide chrome; heart burst;
  // tap / double-tap / long-press handlers wired to `<video>`.
  // ---------------------------------------------------------------------------
  const bumpPlaybackChrome = useCallback((hideAfterMs = 2600) => {
    setShowPlaybackChrome(true)
    if (chromeHideTimerRef.current) clearTimeout(chromeHideTimerRef.current)
    chromeHideTimerRef.current = setTimeout(() => {
      setShowPlaybackChrome(false)
      chromeHideTimerRef.current = null
    }, hideAfterMs)
  }, [])

  const togglePlayPause = useCallback(() => {
    const el = videoRef.current
    if (!el || !isActive || videoError) return
    if (el.paused || el.ended) {
      void safePlayMedia(el, { context: "ShortVideoCard", mutedFallback: true })
    } else {
      el.pause()
    }
    bumpPlaybackChrome()
  }, [isActive, videoError, bumpPlaybackChrome])

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const nextMuted = !m
      if (!m) volumeBeforeMuteRef.current = videoRef.current?.volume ?? 0.8
      setShortsSoundOn(!nextMuted)
      return nextMuted
    })
    setShowMuteIcon(true)
    if (muteIconTimerRef.current) clearTimeout(muteIconTimerRef.current)
    muteIconTimerRef.current = setTimeout(() => {
      setShowMuteIcon(false)
      muteIconTimerRef.current = null
    }, 800)
  }, [])

  const triggerHeart = useCallback(() => {
    heartSeqRef.current += 1
    setHeartBurstKey(heartSeqRef.current)
  }, [])

  const onHeartBurstComplete = useCallback((id: number) => {
    setHeartBurstKey((cur) => (cur === id ? null : cur))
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

  // ---------------------------------------------------------------------------
  // VIDEO PLAYBACK (continued) — watch-time ticks + session POST while active;
  // duration from `loadedmetadata`.
  // ---------------------------------------------------------------------------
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
  }, [item.id, item.videoUrl])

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

  // ---------------------------------------------------------------------------
  // ACTION RAIL — like toggle (panel + double-tap); uses `syncLike` above.
  // ---------------------------------------------------------------------------
  const pulseLikeButton = useCallback(() => {
    setLikeBump(true)
    if (likeBumpTimerRef.current) clearTimeout(likeBumpTimerRef.current)
    likeBumpTimerRef.current = setTimeout(() => {
      setLikeBump(false)
      likeBumpTimerRef.current = null
    }, 450)
  }, [])

  const like = useCallback(() => {
    if (liked) return
    setLiked(true)
    setLikes((n) => n + 1)
    triggerHeart()
    pulseLikeButton()
    void syncLike(true)
  }, [liked, syncLike, triggerHeart, pulseLikeButton])

  const DOUBLE_TAP_MS = 380
  const SINGLE_TAP_MS = 300

  /** Single tap → play/pause (debounced); double tap → like. */
  const onVideoTap = useCallback(() => {
    if (!isActive) return
    if (videoSlopExceededRef.current) {
      videoSlopExceededRef.current = false
      return
    }
    const now = Date.now()
    const delta = now - lastTapRef.current
    lastTapRef.current = now
    if (delta > 0 && delta < DOUBLE_TAP_MS) {
      if (playbackTapTimerRef.current) {
        clearTimeout(playbackTapTimerRef.current)
        playbackTapTimerRef.current = null
      }
      like()
      return
    }
    if (playbackTapTimerRef.current) clearTimeout(playbackTapTimerRef.current)
    playbackTapTimerRef.current = setTimeout(() => {
      playbackTapTimerRef.current = null
      togglePlayPause()
    }, SINGLE_TAP_MS)
  }, [isActive, like, togglePlayPause])

  const onVideoDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (videoSlopExceededRef.current) {
        videoSlopExceededRef.current = false
        return
      }
      if (playbackTapTimerRef.current) {
        clearTimeout(playbackTapTimerRef.current)
        playbackTapTimerRef.current = null
      }
      like()
    },
    [like],
  )

  const onPlayPauseControlClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      togglePlayPause()
    },
    [togglePlayPause],
  )

  const onMuteControlClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      toggleMute()
      bumpPlaybackChrome()
    },
    [toggleMute, bumpPlaybackChrome],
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

  const onVideoPointerDown = useCallback(
    (e: React.PointerEvent<HTMLVideoElement>) => {
      onPressStart()
      videoPointerOriginRef.current = { x: e.clientX, y: e.clientY }
      videoSlopExceededRef.current = false
    },
    [onPressStart],
  )

  const onVideoPointerMove = useCallback((e: React.PointerEvent<HTMLVideoElement>) => {
    const o = videoPointerOriginRef.current
    if (!o || videoSlopExceededRef.current) return
    const dx = e.clientX - o.x
    const dy = e.clientY - o.y
    if (dx * dx + dy * dy > 12 * 12) {
      videoSlopExceededRef.current = true
      if (playbackTapTimerRef.current) {
        clearTimeout(playbackTapTimerRef.current)
        playbackTapTimerRef.current = null
      }
    }
  }, [])

  const onVideoPointerUpLeave = useCallback(() => {
    onPressEnd()
    videoPointerOriginRef.current = null
  }, [onPressEnd])

  const handleLike = useCallback(() => {
    const next = !liked
    if (next) {
      triggerHeart()
      pulseLikeButton()
    }
    setLiked(next)
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)))
    void syncLike(next)
  }, [liked, syncLike, triggerHeart, pulseLikeButton])

  const handleComment = useCallback(() => setCommentsOpen(true), [])
  const handleCloseComments = useCallback(() => setCommentsOpen(false), [])

  // ---------------------------------------------------------------------------
  // COMMENTS — POST/list via `/api/comments`; modal + quick composer state.
  // ---------------------------------------------------------------------------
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

  // Load comments when the full comments modal opens (`commentsOpen`).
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

  // ---------------------------------------------------------------------------
  // WALLET / SUPPORTERS — support count API; `WalletProvider` + `WalletSim` tip
  // rail; coin transfer on support; top-supporters UI from sim.
  // ---------------------------------------------------------------------------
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

  // Supporters leaderboard is now derived from WalletSim state (single source of truth).

  const supportInFlightRef = useRef(false)
  const starBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const insufficientTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- not passed to `ActionPanel` yet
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

  // ---------------------------------------------------------------------------
  // ACTION RAIL — share & save (`ActionPanel`); not wallet/tip (see WALLET).
  // ---------------------------------------------------------------------------
  const handleShare = useCallback(() => setShareOpen(true), [])
  const handleCloseShare = useCallback(() => setShareOpen(false), [])
  const handleSave = useCallback(() => {
    const next = toggleSavedVideo(item.id)
    setSaved(next)
    setSaveBump(true)
    if (saveBumpTimerRef.current) clearTimeout(saveBumpTimerRef.current)
    saveBumpTimerRef.current = setTimeout(() => {
      setSaveBump(false)
      saveBumpTimerRef.current = null
    }, 450)
  }, [item.id])

  const creator = useMemo(
    () => creators.find((c) => c.handle === item.user.handle),
    [item.user.handle],
  )

  const creatorProfileHref = useMemo(() => {
    if (item.creatorId) return `/creator/${encodeURIComponent(item.creatorId)}`
    if (item.user.handle === "you") return "/creator/upload"
    return `/profile/${encodeURIComponent(item.user.handle)}`
  }, [item.creatorId, item.user.handle])

  const [shareUrl, setShareUrl] = useState("")
  useEffect(() => {
    if (typeof window === "undefined") return
    setShareUrl(`${window.location.origin}/video/${encodeURIComponent(item.id)}`)
  }, [item.id])

  const containerClass = useMemo(() => {
    const base = "relative w-full overflow-hidden bg-black"
    if (edgeToEdge) {
      const chrome =
        "h-full min-h-0 max-h-full rounded-none border-0 shadow-none ring-0 sm:rounded-3xl sm:border sm:border-white/[0.09] sm:shadow-[0_28px_90px_-28px_rgba(0,0,0,0.92)] sm:ring-1 sm:ring-white/[0.06]"
      return [base, chrome, containerClassName].filter(Boolean).join(" ")
    }
    const chrome =
      "snap-start rounded-3xl border border-white/[0.09] shadow-[0_28px_90px_-28px_rgba(0,0,0,0.92)] ring-1 ring-white/[0.06]"
    const sizing =
      containerClassName ?? "min-h-[var(--ts-shorts-viewport-h)] h-[var(--ts-shorts-viewport-h)]"
    return [base, chrome, sizing].join(" ")
  }, [edgeToEdge, containerClassName])

  return (
    <div className={containerClass}>
      {/* VIDEO PLAYBACK — error fallback, loading pulse, `<video>` */}
      {videoError ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-5 bg-gradient-to-b from-zinc-900/98 to-black p-8 text-center">
          <div className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-2xl bg-zinc-800/90 shadow-lg ring-1 ring-white/[0.08]">
            <span className="text-3xl" aria-hidden>⚠️</span>
          </div>
          <p className="text-sm font-semibold tracking-tight text-white/95">Video unavailable</p>
          <p className="max-w-[16rem] text-xs leading-relaxed text-white/55">This video could not be loaded.</p>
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
          className="h-full w-full object-cover transition-opacity duration-300 ease-out"
          style={{ opacity: isActive ? 1 : 0.92 }}
          playsInline
          muted={muted}
          preload={shouldPreload ? "auto" : "metadata"}
          {...(isActive ? { fetchPriority: "high" as const } : shouldPreload ? { fetchPriority: "low" as const } : {})}
          onLoadedData={() => setMediaReady(true)}
          onCanPlay={() => setMediaReady(true)}
          onError={() => {
            setVideoError(true)
            if (isActive) onActiveVideoError?.()
          }}
          onEnded={() => {
            if (!isActive) return
            void reportWatchSession()
            onEnded?.()
          }}
          onPointerDown={onVideoPointerDown}
          onPointerMove={onVideoPointerMove}
          onPointerUp={onVideoPointerUpLeave}
          onPointerCancel={onVideoPointerUpLeave}
          onPointerLeave={onVideoPointerUpLeave}
          onClick={onVideoTap}
          onDoubleClick={onVideoDoubleClick}
          aria-label={`Short by @${item.user.handle}. Tap to play or pause; double-tap to like.`}
        />
        </>
      )}

      {/* UI OVERLAY — scrim, buffering spinner, progress, heart, mute icon, sound hint, AI badge */}
      {/* Gradient overlay (hide when video error) */}
      {!videoError && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/25" />
      )}

      {/* Loading spinner when buffering (hide when video error) */}
      {!videoError && isActive && buffering && mediaReady && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/20 border-t-white" aria-hidden />
        </div>
      )}

      {/* Minimal progress (thin; no extra listeners) */}
      {!videoError && (
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-[16] h-[2px] bg-black/40">
          <div
            className="h-full bg-white/75 transition-[width] duration-100 ease-linear"
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
      )}

      {/* Paused state hint (active slide only; tap-to-play still on video) */}
      {!videoError && isActive && mediaReady && !playing ? (
        <div
          className="pointer-events-none absolute inset-0 z-[12] flex items-center justify-center"
          aria-hidden
        >
          <div className="rounded-full bg-black/30 p-4 ring-1 ring-white/12 backdrop-blur-[2px] sm:p-5">
            <FaPlay className="ml-0.5 h-9 w-9 text-white/90 sm:h-10 sm:w-10" aria-hidden />
          </div>
        </div>
      ) : null}

      {/* Auto-hide play/pause + mute (mobile-first hit targets) */}
      {!videoError && isActive ? (
        <div
          className={[
            "absolute inset-x-0 z-[15] flex justify-center px-3",
            "bottom-[max(0.5rem,env(safe-area-inset-bottom,0px))] mb-[3px]",
            "transition-opacity duration-300 ease-out",
            showPlaybackChrome ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
          ].join(" ")}
        >
          <div className="flex items-center gap-2 rounded-full border border-white/[0.12] bg-black/50 px-2 py-1.5 shadow-lg backdrop-blur-md ring-1 ring-white/[0.06]">
            <motion.button
              type="button"
              onClick={onPlayPauseControlClick}
              whileTap={reduceMotion ? undefined : { scale: 0.92, opacity: 0.93 }}
              transition={reduceMotion ? { duration: 0.01 } : instantTapSpring}
              className="flex h-11 min-w-11 touch-manipulation items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/16 active:bg-white/22 ts-focus-ring"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? (
                <FaPause className="h-4 w-4" aria-hidden />
              ) : (
                <FaPlay className="ml-0.5 h-4 w-4" aria-hidden />
              )}
            </motion.button>
            <motion.button
              type="button"
              onClick={onMuteControlClick}
              whileTap={reduceMotion ? undefined : { scale: 0.92, opacity: 0.93 }}
              transition={reduceMotion ? { duration: 0.01 } : instantTapSpring}
              className="flex h-11 min-w-11 touch-manipulation items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/16 active:bg-white/22 ts-focus-ring"
              aria-label={muted ? "Unmute" : "Mute"}
            >
              {muted ? (
                <FaVolumeMute className="h-4 w-4" aria-hidden />
              ) : (
                <FaVolumeUp className="h-4 w-4" aria-hidden />
              )}
            </motion.button>
          </div>
        </div>
      ) : null}

      {/* Double-tap like — Framer burst (keyed for rapid repeats) */}
      {heartBurstKey !== null ? (
        <ShortsHeartBurst
          key={heartBurstKey}
          burstId={heartBurstKey}
          onComplete={onHeartBurstComplete}
        />
      ) : null}

      {/* Mute / Unmute icon (visible on tap, then fades) */}
      <div
        className={[
          "pointer-events-none absolute left-1/2 top-1/2 z-[18] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/50 p-4 transition-opacity duration-300",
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

      {/* WALLET / GIFTS — floating tip UI for this `videoId` */}
      <TipVideoGiftOverlay videoId={item.id} />

      {/* Muted hint — sound via control pill or long-press on video */}
      {muted ? (
        <div className="pointer-events-none absolute left-3 top-3 z-[13] flex max-w-[min(100%,17rem)] flex-col gap-1 rounded-2xl bg-black/50 px-3 py-2 text-left ring-1 ring-white/12 backdrop-blur-sm sm:left-4 sm:px-3.5 sm:py-2.5">
          <div className="flex items-center gap-2 text-[11px] font-bold text-white sm:text-xs">
            <FaVolumeMute className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden />
            <span>Sound off</span>
          </div>
          <p className="text-[10px] font-medium leading-snug text-white/80 sm:text-[11px]">
            Tap: play/pause · Bar: sound · Double-tap: like · Long-press: sound
          </p>
        </div>
      ) : null}

      {item.contentType === "ai" ? (
        <div className="pointer-events-none absolute right-4 top-14 rounded-full bg-violet-600/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white ring-1 ring-violet-300/40">
          AI Generated
        </div>
      ) : null}

      {/* UI OVERLAY (continued) — creator row, caption, music; top-supporter chip uses WALLET data */}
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
          {supporters[0]?.userId ? (
            <span className="pointer-events-none inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-100">
              👑 Top Supporter
            </span>
          ) : null}
          <Link
            href={creatorProfileHref}
            className="pointer-events-auto rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/10 hover:bg-white/15 ts-focus-ring"
          >
            Profile
          </Link>
        </div>
        <p className="mt-2 line-clamp-2 text-sm text-white/90">{item.caption}</p>
        <p className="mt-2 text-xs text-white/70">{item.music ?? "♪ Original audio"}</p>
      </div>

      {/* ACTION RAIL — like, comment entry, share, save; gift slot = TipButton */}
      <ActionPanel
        profileHref={creatorProfileHref}
        creatorHandle={item.user.handle}
        liked={liked}
        likes={likes}
        comments={commentsCount}
        saved={saved}
        saveBump={saveBump}
        likeBump={likeBump}
        onLike={handleLike}
        onComment={handleComment}
        onShare={handleShare}
        onSave={handleSave}
        giftSlot={
          item.creatorId ? (
            <TipButton
              variant="rail"
              toUserId={item.creatorId}
              videoId={item.id}
              creatorHandle={item.user.handle}
            />
          ) : null
        }
        onSupport={undefined}
      />

      {/* WALLET / SUPPORTERS — leaderboard from WalletSim */}
      {supporters.length ? (
        <div className="pointer-events-none absolute right-3 top-[22%] z-20 w-[9.5rem] rounded-2xl border border-white/10 bg-black/40 p-2 backdrop-blur">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-white/70">
            Top supporters
          </div>
          <div className="mt-1 space-y-1">
            {supporters.map((s, i) => (
              <div
                key={s.userId}
                className={[
                  "flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px]",
                  i === 0 ? "bg-amber-500/15 ring-1 ring-amber-400/25" : "bg-white/5",
                ].join(" ")}
              >
                <span className="min-w-0 truncate font-semibold text-white/90">
                  {i === 0 ? "👑 " : ""}
                  {s.userId.slice(0, 8)}…
                </span>
                <span className="shrink-0 font-bold text-[var(--ts-accent)]">
                  ⭐{s.coinsSpent.toLocaleString()}
                </span>
              </div>
            ))}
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

      <ShortsShareSheet
        open={shareOpen}
        onClose={handleCloseShare}
        url={shareUrl}
        title={item.caption || "TalentStar"}
        caption={item.caption}
      />
    </div>
  )
}

const ShortVideoCard = memo(ShortVideoCardComponent)
export default ShortVideoCard
