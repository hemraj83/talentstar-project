"use client"

import type { TalentCategory } from "@/lib/types"
import useAnonUserId from "@/lib/useAnonUserId"
import VideoPlayer from "@/components/talent/VideoPlayer"

type Props = {
  src: string
  poster?: string
  videoId: string
  category: TalentCategory
  isLocked?: boolean
  unlockPrice?: number
  onVideoEnded?: () => void
  /** When true, starts playback immediately (set NEXT_PUBLIC_VIDEO_AUTOPLAY=true). */
  autoPlay?: boolean
}

/** Wraps VideoPlayer with anon user id for For You / taste signals (watch history). */
export default function VideoPlayerWithTaste({
  src,
  poster,
  videoId,
  category,
  isLocked,
  unlockPrice,
  onVideoEnded,
  autoPlay = false,
}: Props) {
  const userId = useAnonUserId()
  return (
    <VideoPlayer
      src={src}
      poster={poster}
      videoId={videoId}
      tasteUserId={userId}
      category={category}
      isLocked={isLocked}
      unlockPrice={unlockPrice}
      onVideoEnded={onVideoEnded}
      autoPlay={autoPlay}
    />
  )
}
