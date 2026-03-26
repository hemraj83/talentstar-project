"use client"

import dynamic from "next/dynamic"
import type { TalentCategory } from "@/lib/types"

const VideoPlayerWatch = dynamic(() => import("@/components/video/VideoPlayerWatch"), {
  ssr: false,
  loading: () => (
    <div className="aspect-video w-full animate-pulse rounded-xl bg-zinc-900/80 ring-1 ring-white/10" />
  ),
})

type Props = {
  src: string
  poster?: string
  videoId: string
  category: TalentCategory
  isLocked?: boolean
  unlockPrice?: number
  nextVideoId: string | null
}

export default function WatchPlayerClient(props: Props) {
  return <VideoPlayerWatch {...props} />
}

