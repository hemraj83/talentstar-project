"use client"

import { useCallback, memo } from "react"
import { useRouter } from "next/navigation"
import { FaComment, FaCoins, FaHeart, FaShare } from "react-icons/fa"

function VideoEngagementOverlay({ videoId }: { videoId: string }) {
  const router = useRouter()

  const onLike = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      router.push(`/video/${videoId}`)
    },
    [router, videoId],
  )

  const onComments = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      router.push(`/video/${videoId}#comments`)
    },
    [router, videoId],
  )

  const onShare = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      router.push(`/video/${videoId}?share=1`)
    },
    [router, videoId],
  )

  const onTip = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      router.push(`/video/${videoId}?tip=1`)
    },
    [router, videoId],
  )

  return (
    <div className="pointer-events-none absolute bottom-1.5 left-1.5 right-1.5 z-[4] flex items-center justify-between gap-1 opacity-0 transition duration-200 group-hover:pointer-events-auto group-hover:opacity-100">
      <div className="flex gap-1">
        <button
          type="button"
          className="pointer-events-auto rounded-full bg-black/60 p-2 text-rose-300 shadow-lg ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-black/75"
          aria-label="Like"
          onClick={onLike}
        >
          <FaHeart className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className="pointer-events-auto rounded-full bg-black/60 p-2 text-cyan-200 shadow-lg ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-black/75"
          aria-label="Comments"
          onClick={onComments}
        >
          <FaComment className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className="pointer-events-auto rounded-full bg-black/60 p-2 text-white shadow-lg ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-black/75"
          aria-label="Share"
          onClick={onShare}
        >
          <FaShare className="h-3.5 w-3.5" />
        </button>
      </div>
      <button
        type="button"
        className="pointer-events-auto flex items-center gap-1 rounded-full bg-amber-500/25 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/35 backdrop-blur-sm transition hover:bg-amber-500/35"
        aria-label="Tip"
        onClick={onTip}
      >
        <FaCoins className="h-3 w-3" />
        Tip
      </button>
    </div>
  )
}

export default memo(VideoEngagementOverlay)
