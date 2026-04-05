"use client"

import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react"
import Link from "next/link"
import { FaVolumeMute, FaVolumeUp } from "react-icons/fa"
import ActionPanel from "@/components/ActionPanel"
import CommentsModal, { type ShortComment } from "@/components/CommentsModal"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { useWalletSimOptional } from "@/components/wallet/WalletSimProvider"
import { creators } from "@/data/videos"
import { formatCount } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import { getShortsSoundOn, setShortsSoundOn } from "@/lib/shortsSoundPreference"
import { isVideoSaved, toggleSavedVideo } from "@/lib/savedVideosStore"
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
  /** When the active slide’s `<video>` errors, parent may auto-advance. */
  onActiveVideoError?: () => void
  onEnded?: () => void
  containerClassName?: string
}

function ShortVideoCardComponent({
  item,
  isActive,
  shouldPreload,
  onActiveVideoError,
  onEnded,
  containerClassName,
}: Props) {
  // Refs & state span playback, overlays, action rail, comments, and wallet.
  // Section headers below mark where each domain’s logic continues (order follows hooks rules).
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const lastTapRef = useRef<number>(0)
  const muteTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveBumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const likeBumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const muteIconTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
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
  const [showHeart, setShowHeart] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [commentsCount, setCommentsCount] = useState(item.comments)
  const [commentsList, setCommentsList] = useState<ShortComment[]>(INITIAL_COMMENTS)
  const [buffering, setBuffering] = useState(true)
  const [mediaReady, setMediaReady] = useState(false)
  const [showMuteIcon, setShowMuteIcon] = useState(false)
  const [videoError, setVideoError] = useState(false)
  /* Support rail: `handleSupport` + feedback state are implemented but `ActionPanel` is called with
   * `onSupport={undefined}` (product choice). Fetch + handlers stay for future wiring. */
  /* eslint-disable @typescript-eslint/no-unused-vars -- first tuple element unread until rail enabled */
  const [showStarBurst, setShowStarBurst] = useState(false)
  const [insufficientAlert, setInsufficientAlert] = useState(false)
  const [supportCount, setSupportCount] = useState<number>(0)
  const [supportLoading, setSupportLoading] = useState(false)
  /* eslint-enable @typescript-eslint/no-unused-vars */
  const [quickCommentOpen, setQuickCommentOpen] = useState(false)
  const [quickCommentDraft, setQuickCommentDraft] = useState("")
  const [quickCommentSubmitting, setQuickCommentSubmitting] = useState(false)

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
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current)
      if (muteTapTimerRef.current) clearTimeout(muteTapTimerRef.current)
      if (saveBumpTimerRef.current) clearTimeout(saveBumpTimerRef.current)
      if (likeBumpTimerRef.current) clearTimeout(likeBumpTimerRef.current)
    }
  }, [])

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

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

  // ---------------------------------------------------------------------------
  // UI OVERLAY (video surface) — mute toggle + transient mute icon; heart burst;
  // tap / double-tap / long-press handlers wired to `<video>`.
  // ---------------------------------------------------------------------------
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
    if (next) {
      triggerHeart()
      pulseLikeButton()
    }
    setLiked(next)
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)))
    void syncLike(next)
  }, [liked, syncLike, triggerHeart, pulseLikeButton])

  const handleComment = useCallback(() => setQuickCommentOpen((v) => !v), [])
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

  // COMMENTS (continued) — submit quick composer then open full modal.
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

  const creatorProfileHref = useMemo(() => {
    if (item.creatorId) return `/creator/${encodeURIComponent(item.creatorId)}`
    if (item.user.handle === "you") return "/creator/upload"
    return `/profile/${encodeURIComponent(item.user.handle)}`
  }, [item.creatorId, item.user.handle])

  const containerClass = useMemo(
    () =>
      [
        "relative w-full snap-start overflow-hidden rounded-3xl border border-white/[0.09] bg-black shadow-[0_28px_90px_-28px_rgba(0,0,0,0.92)] ring-1 ring-white/[0.06]",
        containerClassName ?? "h-[calc(100svh-92px)] min-h-[calc(100svh-92px)]",
      ].join(" "),
    [containerClassName],
  )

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
          className="h-full w-full object-cover transition-opacity duration-200"
          style={{ opacity: isActive ? 1 : 0.94 }}
          playsInline
          muted={muted}
          preload={shouldPreload ? "auto" : "metadata"}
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

      {/* WALLET / GIFTS — floating tip UI for this `videoId` */}
      <TipVideoGiftOverlay videoId={item.id} />

      {/* TikTok-style: only show hint while muted; tap video anywhere to toggle */}
      {muted ? (
        <div className="pointer-events-none absolute left-4 top-4 flex max-w-[min(100%,18rem)] flex-col gap-1 rounded-2xl bg-black/55 px-3.5 py-2.5 text-left ring-1 ring-white/15 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <FaVolumeMute className="h-4 w-4 shrink-0" aria-hidden />
            <span>Sound off</span>
          </div>
          <p className="text-[11px] font-medium leading-snug text-white/85">Tap video to turn sound on</p>
        </div>
      ) : null}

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

      {/* COMMENTS — inline quick composer + modal */}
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
