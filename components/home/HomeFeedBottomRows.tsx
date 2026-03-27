"use client"

import { useMemo } from "react"
import Link from "next/link"
import VideoLink from "@/components/routing/VideoLink"
import StaggerGrid from "@/components/motion/StaggerGrid"
import MediumVideoCard from "@/components/home/MediumVideoCard"
import type { Creator, TalentCategory, TalentVideo } from "@/lib/types"
import type { VideoWithCreator } from "@/lib/videoApiTypes"
import { categoryDisplayLabel } from "@/lib/categoryLabels"
import { formatCount } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import {
  useVideoHoverPreview,
  VideoHoverPreviewFrame,
} from "@/components/home/VideoHoverPreviewMedia"
import { buildCategorySpotlight, sortShortsByPopular } from "@/lib/homeDiscoveryRanking"
import { FaPlay } from "react-icons/fa"
import { HomeSection, HomeSectionHeader, homeVideoGridClass } from "@/components/home/HomeSection"

type SpotlightRow = { category: TalentCategory; video: VideoWithCreator }

function formatCategoryLabel(c: TalentCategory): string {
  return categoryDisplayLabel(c)
}

function withCreatorName(v: TalentVideo, map: Map<string, Creator>): VideoWithCreator {
  return {
    ...v,
    creatorName: map.get(v.creatorId)?.displayName ?? "TalentStar Creator",
  }
}

function ShortTile({ video }: { video: VideoWithCreator }) {
  return (
    <Link
      href="/shorts"
      className="group ts-focus-ring block h-[260px] w-[148px] shrink-0 sm:w-[160px]"
      aria-label={`Shorts — ${video.title}`}
    >
      <div className="relative h-full w-full overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-white/10 transition group-hover:ring-amber-400/35">
        <ImageWithFallback
          src={video.thumbnailUrl}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
        <div className="absolute inset-0 flex items-center justify-center opacity-90 transition group-hover:scale-110">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-white ring-2 ring-white/40 backdrop-blur-sm">
            <FaPlay className="ml-0.5 h-5 w-5" />
          </span>
        </div>
      </div>
    </Link>
  )
}

function CategorySpotlightCard({
  row,
  creator,
}: {
  row: SpotlightRow
  creator?: Creator | null
}) {
  const { video, category } = row
  const catHref = `/categories/${encodeURIComponent(category)}`
  const preview = useVideoHoverPreview(video.videoUrl)

  return (
    <div className="min-w-0">
      <VideoLink
        href={`/video/${video.id}`}
        videoId={video.id}
        className="group ts-focus-ring block"
        aria-label={`${formatCategoryLabel(category)}: ${video.title}`}
        onPointerEnter={preview.onPointerEnter}
        onPointerLeave={preview.onPointerLeave}
      >
        <article className="w-full max-w-full overflow-hidden rounded-xl transition duration-200 hover:bg-white/[0.04]">
          <VideoHoverPreviewFrame
            preview={preview}
            thumbnailUrl={video.thumbnailUrl}
            videoUrl={video.videoUrl}
            imageClassName="object-cover"
            className="aspect-video w-full max-w-full rounded-xl ring-1 ring-white/[0.08]"
            loading="lazy"
          >
            <div className="absolute left-2 top-2 z-[2]">
              <span className="rounded-md bg-violet-600/95 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ring-1 ring-violet-300/40">
                {formatCategoryLabel(category)}
              </span>
            </div>
          </VideoHoverPreviewFrame>
          <div className="mt-2 flex gap-3 px-0.5">
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/10">
              <ImageWithFallback
                src={creator?.avatarUrl ?? "/avatars/placeholder.svg"}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white group-hover:text-violet-100">
                {video.title}
              </h3>
              <p className="mt-1 truncate text-xs text-zinc-400">
                {creator?.displayName ?? video.creatorName} · {formatCount(video.stats.views)} views
              </p>
            </div>
          </div>
        </article>
      </VideoLink>
      <Link
        href={catHref}
        className="mt-2 inline-block text-xs font-semibold text-violet-300/90 hover:underline"
      >
        See All · {formatCategoryLabel(category)}
      </Link>
    </div>
  )
}

/**
 * Shorts / AI / Limitless / spotlight rows — all slices of `videos` (home `finalVideos` only).
 */
export default function HomeFeedBottomRows({
  videos,
  creatorByIdMap,
}: {
  videos: TalentVideo[]
  creatorByIdMap: Map<string, Creator>
}) {
  const trustMap = useMemo(() => new Map<string, number>(), [])

  const shorts = useMemo(() => {
    const pool = videos.filter((v) => v.durationSeconds > 0 && v.durationSeconds <= 60)
    return sortShortsByPopular(pool)
      .slice(0, 16)
      .map((v) => withCreatorName(v, creatorByIdMap))
  }, [videos, creatorByIdMap])

  const aiVideos = useMemo(
    () => videos.filter((v) => v.contentType === "ai").slice(0, 6),
    [videos],
  )

  const limitless = useMemo(
    () =>
      videos
        .filter(
          (v) =>
            v.category === "limitless" || Boolean(creatorByIdMap.get(v.creatorId)?.isLimitlessTalent),
        )
        .slice(0, 6),
    [videos, creatorByIdMap],
  )

  const spotlight = useMemo(() => {
    const raw = buildCategorySpotlight(videos, creatorByIdMap, trustMap, 6)
    return raw.map(({ category, video }) => ({
      category,
      video: withCreatorName(video, creatorByIdMap),
    }))
  }, [videos, creatorByIdMap, trustMap])

  return (
    <>
      <HomeSection>
        <div className="space-y-4">
          <HomeSectionHeader
            emoji="⚡"
            title="Shorts"
            subtitle="Vertical clips — horizontal scroll."
            action={
              <Link
                href="/shorts"
                className="rounded-xl border border-amber-500/25 bg-amber-950/25 px-4 py-2 text-sm font-semibold text-amber-100/95 transition hover:border-amber-400/45 ts-focus-ring"
              >
                See All
              </Link>
            }
          />
          {shorts.length === 0 ? (
            <div className="h-[260px] rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-center text-sm text-white/55">
              Content coming soon
            </div>
          ) : (
            <div className="h-[260px] overflow-x-auto overflow-y-hidden rounded-xl border border-white/5 bg-white/[0.02] py-2 pl-2 [scrollbar-width:thin]">
              <div className="flex w-max gap-3 pr-4">
                {shorts.map((v) => (
                  <ShortTile key={v.id} video={v} />
                ))}
              </div>
            </div>
          )}
        </div>
      </HomeSection>

      <HomeSection>
        <div className="space-y-4">
          <HomeSectionHeader
            emoji="🤖"
            title="AI Talent"
            subtitle="AI-assisted performances and generated edits."
            action={
              <Link
                href="/ai"
                className="rounded-xl border border-fuchsia-500/25 bg-fuchsia-950/25 px-4 py-2 text-sm font-semibold text-fuchsia-100/95 transition hover:border-fuchsia-400/45 ts-focus-ring"
              >
                See All
              </Link>
            }
          />
          {aiVideos.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-center text-sm text-white/55">
              No AI talent for this filter.
            </div>
          ) : (
            <StaggerGrid className={homeVideoGridClass} layoutGroupId="home-ai">
              {aiVideos.map((v) => (
                <MediumVideoCard key={v.id} video={v} />
              ))}
            </StaggerGrid>
          )}
        </div>
      </HomeSection>

      <HomeSection>
        <div className="space-y-4">
          <HomeSectionHeader
            emoji="♾️"
            title="Limitless Talent"
            subtitle="Stories from the Limitless program."
            action={
              <Link
                href="/limitless"
                className="rounded-xl border border-cyan-500/25 bg-cyan-950/25 px-4 py-2 text-sm font-semibold text-cyan-100/95 transition hover:border-cyan-400/45 ts-focus-ring"
              >
                See All
              </Link>
            }
          />
          {limitless.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-center text-sm text-white/55">
              Content coming soon
            </div>
          ) : (
            <StaggerGrid className={homeVideoGridClass} layoutGroupId="home-limitless">
              {limitless.map((v) => (
                <MediumVideoCard key={v.id} video={v} />
              ))}
            </StaggerGrid>
          )}
        </div>
      </HomeSection>

      <HomeSection>
        <div className="space-y-4">
          <HomeSectionHeader
            emoji="🎯"
            title="Categories"
            subtitle="Spotlight picks across trending categories."
            action={
              <Link
                href="/categories"
                className="rounded-xl border border-violet-500/25 bg-violet-950/30 px-4 py-2 text-sm font-semibold text-violet-100/95 transition hover:border-violet-400/45 ts-focus-ring"
              >
                See All
              </Link>
            }
          />
          {spotlight.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-center text-sm text-white/55">
              Content coming soon
            </div>
          ) : (
            <StaggerGrid className={homeVideoGridClass} layoutGroupId="home-categories">
              {spotlight.map((row) => (
                <CategorySpotlightCard
                  key={row.category}
                  row={row}
                  creator={creatorByIdMap.get(row.video.creatorId)}
                />
              ))}
            </StaggerGrid>
          )}
        </div>
      </HomeSection>
    </>
  )
}
