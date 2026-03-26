"use client"

import { useEffect, useState } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import type { TalentVideo } from "@/lib/types"
import VideoFeed from "@/components/talent/VideoFeed"

export default function ForYouFeed({ initialVideos }: { initialVideos: TalentVideo[] }) {
  const userId = useAnonUserId()
  const [videos, setVideos] = useState(initialVideos)

  useEffect(() => {
    setVideos(initialVideos)
  }, [initialVideos])

  // Global For You first (no personalization).
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/feed")
        if (!res.ok) return
        const data = (await res.json()) as { videos: TalentVideo[] }
        if (!cancelled && Array.isArray(data.videos)) setVideos(data.videos)
      } catch {
        // MVP: ignore network errors.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Personalize when we have an anon userId.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`/api/feed?userId=${encodeURIComponent(userId)}`)
        if (!res.ok) return
        const data = (await res.json()) as { videos: TalentVideo[] }
        if (!cancelled && Array.isArray(data.videos)) setVideos(data.videos)
      } catch {
        // ignore
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId])

  return <VideoFeed videos={videos} />
}

