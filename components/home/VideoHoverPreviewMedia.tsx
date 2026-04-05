"use client"

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react"
import { motion, useReducedMotion } from "framer-motion"
import { FaPlay } from "react-icons/fa"
import VideoThumbnailImage from "@/components/home/VideoThumbnailImage"
import {
  activateHoverPreviewExclusive,
  registerHoverPreview,
} from "@/lib/hoverPreviewCoordinator"
import { safePlayMediaVoid } from "@/lib/uxSafe"

const HOVER_SCALE = 1.05

export type VideoHoverPreviewState = ReturnType<typeof useVideoHoverPreview>

export function useVideoHoverPreview(
  videoUrl: string | undefined | null,
  options?: {
    /** Extra gate (e.g. tab hidden). Defaults true. */
    previewGate?: boolean
    /** Preload metadata for the next feed item (low bandwidth hint). */
    nextVideoUrl?: string | null
  },
) {
  const previewGate = options?.previewGate ?? true
  const nextVideoUrl = options?.nextVideoUrl ?? null
  const reduce = useReducedMotion()
  const instanceId = useId()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [hovering, setHovering] = useState(false)
  const [videoActive, setVideoActive] = useState(false)
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const [inViewport, setInViewport] = useState(false)
  const [touchLikeDevice, setTouchLikeDevice] = useState(false)

  const viewportRef = useCallback((el: HTMLElement | null) => {
    setContainer(el)
  }, [])

  const canPreview = useMemo(
    () =>
      typeof videoUrl === "string" &&
      videoUrl.length > 0 &&
      (/^https?:\/\//i.test(videoUrl) || videoUrl.startsWith("/")),
    [videoUrl],
  )

  const stopPlayback = useCallback(() => {
    const v = videoRef.current
    if (v) {
      v.pause()
      try {
        v.currentTime = 0
      } catch {
        /* ignore */
      }
    }
  }, [])

  useEffect(() => {
    return registerHoverPreview(instanceId, stopPlayback)
  }, [instanceId, stopPlayback])

  useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(hover: none), (pointer: coarse)")
    const update = () => setTouchLikeDevice(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])

  useEffect(() => {
    if (!container || typeof IntersectionObserver === "undefined") {
      setInViewport(false)
      return
    }
    const io = new IntersectionObserver(
      ([e]) => {
        const vis = e.isIntersecting
        setInViewport(vis)
        if (!vis) {
          stopPlayback()
          setVideoActive(false)
        }
      },
      {
        root: null,
        rootMargin: "120px 0px 160px 0px",
        threshold: [0, 0.1, 0.2],
      },
    )
    io.observe(container)
    return () => io.disconnect()
  }, [container, stopPlayback])

  const onPointerEnter = useCallback(() => {
    setHovering(true)
    if (canPreview && !reduce && previewGate && inViewport) setVideoActive(true)
  }, [canPreview, reduce, previewGate, inViewport])

  const onPointerLeave = useCallback(() => {
    setHovering(false)
    stopPlayback()
    setVideoActive(false)
  }, [stopPlayback])

  useEffect(() => {
    if (!previewGate || !inViewport) {
      stopPlayback()
      setVideoActive(false)
    }
  }, [previewGate, inViewport, stopPlayback])

  useEffect(() => {
    if (previewGate && hovering && canPreview && !reduce && inViewport) {
      setVideoActive(true)
    }
  }, [previewGate, hovering, canPreview, reduce, inViewport])

  const shouldPlay =
    (hovering || touchLikeDevice) &&
    canPreview &&
    !reduce &&
    videoActive &&
    previewGate &&
    inViewport

  useEffect(() => {
    if (!shouldPlay) {
      return
    }
    const v = videoRef.current
    if (!v) return

    activateHoverPreviewExclusive(instanceId)

    v.muted = true
    v.playsInline = true
    try {
      v.currentTime = 0
    } catch {
      /* ignore */
    }
    safePlayMediaVoid(v, { context: "hover-preview", mutedFallback: true })

    return () => {
      v.pause()
      try {
        v.currentTime = 0
      } catch {
        /* ignore */
      }
    }
  }, [shouldPlay, videoUrl, instanceId])

  return {
    videoRef,
    hovering,
    canPreview,
    reduce,
    videoActive,
    inViewport,
    viewportRef,
    nextVideoUrl,
    onPointerEnter,
    onPointerLeave,
  }
}

type VideoHoverPreviewFrameProps = {
  preview: VideoHoverPreviewState
  thumbnailUrl: string
  videoUrl: string
  className?: string
  imageClassName?: string
  loading?: "eager" | "lazy"
  priority?: boolean
  /** 0–1 from local watch progress (thumbnail progress bar). */
  watchProgressRatio?: number
  /** Absolute overlays (badges). Use z-[5]+; play uses z-[6]; progress z-[4] */
  children?: React.ReactNode
}

/**
 * Thumb layer: IntersectionObserver (via `preview.viewportRef`) gates playback;
 * only one preview plays at a time. Attach pointer handlers on the wrapping `<Link>`.
 */
export function VideoHoverPreviewFrame({
  preview,
  thumbnailUrl,
  videoUrl,
  className = "",
  imageClassName = "",
  loading = "lazy",
  priority = false,
  watchProgressRatio,
  children,
}: VideoHoverPreviewFrameProps) {
  const {
    videoRef,
    hovering,
    canPreview,
    reduce,
    videoActive,
    inViewport,
    viewportRef,
    nextVideoUrl,
  } = preview

  const showProgress =
    typeof watchProgressRatio === "number" &&
    watchProgressRatio > 0.02 &&
    watchProgressRatio < 0.999

  const showPreviewLayer =
    canPreview && videoActive && !reduce && hovering && inViewport

  return (
    <motion.div
      ref={viewportRef}
      className={`relative aspect-video w-full overflow-hidden bg-zinc-900 ${className}`}
      initial={false}
      animate={
        reduce
          ? {}
          : {
              scale: hovering ? HOVER_SCALE : 1,
              boxShadow: hovering
                ? "0 24px 48px -12px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.12)"
                : "0 8px 24px -8px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.08)",
            }
      }
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <VideoThumbnailImage
        src={thumbnailUrl}
        alt=""
        loading={loading}
        priority={priority}
        className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${
          showPreviewLayer ? "opacity-0" : "opacity-100"
        } ${imageClassName}`}
      />
      {showPreviewLayer ? (
        <video
          ref={videoRef}
          src={videoUrl}
          className="absolute inset-0 z-[1] h-full w-full object-cover"
          muted
          playsInline
          preload="metadata"
          loop
          aria-hidden
        />
      ) : null}

      {nextVideoUrl &&
      inViewport &&
      typeof nextVideoUrl === "string" &&
      nextVideoUrl.length > 0 ? (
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

      {showProgress ? (
        <div
          className="pointer-events-none absolute bottom-0 left-0 right-0 z-[4] h-1 bg-black/55"
          aria-hidden
        >
          <div
            className="h-full bg-gradient-to-r from-white/90 to-white/70"
            style={{ width: `${Math.min(100, Math.max(0, watchProgressRatio! * 100))}%` }}
          />
        </div>
      ) : null}

      {children}

      <div className="pointer-events-none absolute inset-0 z-[6] flex items-center justify-center">
        <motion.span
          className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white shadow-lg ring-2 ring-white/35 backdrop-blur-sm"
          initial={false}
          animate={{
            opacity: hovering && !showPreviewLayer ? 1 : 0,
            scale: hovering && !showPreviewLayer ? 1 : 0.92,
          }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <FaPlay className="ml-1 h-6 w-6" aria-hidden />
        </motion.span>
      </div>
    </motion.div>
  )
}
