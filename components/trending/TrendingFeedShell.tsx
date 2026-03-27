"use client"

import { useState } from "react"
import type { TalentVideo } from "@/lib/types"
import type { OriginFilter } from "@/lib/contentOriginFilter"
import ContentOriginBar from "@/components/home/ContentOriginBar"
import InfiniteVideoFeed from "@/components/talent/InfiniteVideoFeed"
import type { FeedItem } from "@/components/talent/FeedWithItems"

export default function TrendingFeedShell({
  initialItems,
  initialVideos,
  limit = 12,
}: {
  initialItems: FeedItem[]
  initialVideos: TalentVideo[]
  limit?: number
}) {
  const [origin, setOrigin] = useState<OriginFilter>("all")

  return (
    <div className="space-y-3">
      <ContentOriginBar value={origin} onChange={setOrigin} />
      <InfiniteVideoFeed
        endpoint="/api/trending-feed"
        initialItems={initialItems}
        initialVideos={initialVideos}
        limit={limit}
        origin={origin}
      />
    </div>
  )
}
