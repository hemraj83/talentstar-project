"use client"

import dynamic from "next/dynamic"
import type { TalentCategory } from "@/lib/types"

const VideoPlayerWatch = dynamic(() => import("@/components/video/VideoPlayerWatch"), {
  ssr: false,
  loading: () => (
    <div className="aspect-video w-full rounded-xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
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

