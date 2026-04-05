import { memo } from "react"
import VideoCard from "@/components/VideoCard"
import type { TalentVideo } from "@/lib/types"

function VideoFeed({ videos }: { videos: TalentVideo[] }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 [content-visibility:auto] [contain-intrinsic-size:800px]">
      {videos.map((v) => (
        <VideoCard key={v.id} video={v} />
      ))}
    </div>
  )
}

export default memo(VideoFeed)

