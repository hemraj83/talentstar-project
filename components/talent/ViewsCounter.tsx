"use client"

import { useEffect, useState } from "react"
import { formatCount } from "@/lib/format"

export default function ViewsCounter({
  videoId,
  initialViews,
}: {
  videoId: string
  initialViews: number
}) {
  const [views, setViews] = useState(initialViews)

  useEffect(() => {
    function onUpdate(e: Event) {
      const ce = e as CustomEvent
      const detail = ce.detail as { videoId?: string; views?: number } | undefined
      if (!detail) return
      if (detail.videoId !== videoId) return
      if (typeof detail.views !== "number") return
      setViews(detail.views)
    }

    window.addEventListener("ts_views_update", onUpdate)
    return () => window.removeEventListener("ts_views_update", onUpdate)
  }, [videoId])

  return <span>{formatCount(views)} views</span>
}

