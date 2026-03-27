"use client"

import { useEffect, useState } from "react"
import type { TalentVideo } from "@/lib/types"
import useAnonUserId from "@/lib/useAnonUserId"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import MediumVideoCard from "@/components/home/MediumVideoCard"
import StaggerGrid from "@/components/motion/StaggerGrid"
import {
  HomeSection,
  HomeSectionHeader,
  homeVideoGridClass,
} from "@/components/home/HomeSection"

function VideoGridSkeleton() {
  return (
    <div className={homeVideoGridClass}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={`sk-${i}`} className="space-y-3">
          <div className="aspect-video w-full overflow-hidden rounded-xl ts-skeleton-shimmer ring-1 ring-white/10" />
          <div className="flex gap-3">
            <div className="h-9 w-9 shrink-0 rounded-full ts-skeleton-shimmer ring-1 ring-white/10" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-[88%] rounded ts-skeleton-shimmer" />
              <div className="h-3 w-1/2 rounded ts-skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function SubscriptionsFeed() {
  const userId = useAnonUserId()
  const [videos, setVideos] = useState<TalentVideo[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (userId == null) return

    let cancelled = false
    setLoading(true)
    ;(async () => {
      try {
        const res = await fetch(
          `/api/feed/following?userId=${encodeURIComponent(userId)}`,
          { credentials: CREDENTIALS_INCLUDE },
        )
        if (!res.ok) {
          if (process.env.NODE_ENV === "development" && res.status !== 429) {
            console.error("SubscriptionsFeed: following API failed", res.status)
          }
          if (!cancelled) setVideos([])
          return
        }
        const d = (await res.json()) as { videos?: TalentVideo[] }
        if (cancelled) return
        setVideos(Array.isArray(d.videos) ? d.videos : [])
      } catch {
        if (!cancelled) setVideos([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  const showSkeleton = userId == null || loading
  const empty = !showSkeleton && videos.length === 0

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <div className="mb-6">
        <div className="text-sm text-[var(--ts-text-2)]">Following</div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Subscriptions</h1>
      </div>

      <HomeSection className="!mt-0">
        <div className="space-y-4">
          <HomeSectionHeader
            title="Latest from your creators"
            subtitle="Newest uploads from people you follow."
          />
          {showSkeleton ? (
            <VideoGridSkeleton />
          ) : empty ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] py-16 text-center">
              <p className="max-w-md text-base text-white/65 sm:text-lg">
                Content coming soon
              </p>
            </div>
          ) : (
            <StaggerGrid className={homeVideoGridClass} layoutGroupId="subscriptions-grid">
              {videos.map((v) => (
                <MediumVideoCard key={v.id} video={v} />
              ))}
            </StaggerGrid>
          )}
        </div>
      </HomeSection>
    </div>
  )
}
