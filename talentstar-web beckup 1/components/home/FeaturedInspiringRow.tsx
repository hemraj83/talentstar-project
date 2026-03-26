"use client"

import Link from "next/link"
import { useMemo } from "react"
import type { Creator, TalentVideo } from "@/lib/types"
import type { VideoWithCreator } from "@/lib/videoApiTypes"
import InspiringTalentCard from "@/components/home/InspiringTalentCard"
import StaggerGrid from "@/components/motion/StaggerGrid"
import { HomeSectionHeader, homeVideoGridClass } from "@/components/home/HomeSection"

export default function FeaturedInspiringRow({
  videos,
  creatorByIdMap,
}: {
  /** Pre-filtered home pool (`finalVideos`) — only inspiring-category clips are shown. */
  videos: TalentVideo[]
  creatorByIdMap: Map<string, Creator>
}) {
  const topThree = useMemo((): VideoWithCreator[] => {
    return videos
      .filter((v) => v.category === "inspiring")
      .slice(0, 3)
      .map((v) => ({
        ...v,
        creatorName: creatorByIdMap.get(v.creatorId)?.displayName ?? "TalentStar Creator",
      }))
  }, [videos, creatorByIdMap])

  return (
    <div className="space-y-4">
      <HomeSectionHeader
        emoji="✨"
        title="Featured Inspiring Talent"
        subtitle="Top inspiring program picks — ranked by engagement and watch time."
        action={
          <Link
            href="/inspiring"
            className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/90 transition hover:border-rose-500/40 hover:bg-rose-950/30 ts-focus-ring"
          >
            See All
          </Link>
        }
      />
      {topThree.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-white/55">
          No inspiring talent videos for this filter.{" "}
          <Link href="/inspiring" className="font-semibold text-rose-300 hover:underline">
            Browse inspiring hub
          </Link>
        </div>
      ) : (
        <StaggerGrid className={homeVideoGridClass} layoutGroupId="home-inspiring-featured">
          {topThree.map((v) => (
            <InspiringTalentCard
              key={v.id}
              variant="large"
              video={v}
              creator={creatorByIdMap.get(v.creatorId)}
            />
          ))}
        </StaggerGrid>
      )}
    </div>
  )
}
