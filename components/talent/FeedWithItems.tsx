"use client"

import VideoCard from "@/components/VideoCard"
import AdVideoCard from "@/components/ads/AdVideoCard"
import type { TalentVideo } from "@/lib/types"
import type { AdRecord } from "@/lib/ads"

export type FeedItem =
  | { type: "video"; video: TalentVideo }
  | { type: "ad"; ad: AdRecord }

export default function FeedWithItems({ items }: { items: FeedItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 [content-visibility:auto] [contain-intrinsic-size:800px]">
      {items.map((item, i) =>
        item.type === "video" ? (
          <VideoCard key={`v-${item.video.id}`} video={item.video} />
        ) : (
          <AdVideoCard key={`a-${item.ad.id}-${i}`} ad={item.ad} />
        ),
      )}
    </div>
  )
}
