"use client"

import Link from "next/link"
import VideoLink from "@/components/routing/VideoLink"
import type { Creator, TalentVideo } from "@/lib/types"
import { formatCount, formatDuration } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"

function LargeInspiringCard({
  video,
  creator,
}: {
  video: TalentVideo
  creator?: Creator | null
}) {
  const displayName = creator?.displayName ?? "Creator"
  const handle = creator?.handle ?? "creator"

  return (
    <VideoLink
      href={`/video/${video.id}`}
      videoId={video.id}
      className="group ts-focus-ring min-w-[min(100%,320px)] shrink-0 snap-start sm:min-w-[360px] lg:min-w-[400px]"
      aria-label={video.title}
    >
      <article className="overflow-hidden rounded-2xl transition duration-200 hover:bg-white/[0.04]">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/[0.1]">
          <ImageWithFallback
            src={video.thumbnailUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          <div className="absolute bottom-2 left-2 right-2">
            <span className="inline-block rounded-md bg-rose-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Inspiring
            </span>
          </div>
          <div className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-1 text-[11px] font-semibold tabular-nums text-white">
            {formatDuration(video.durationSeconds)}
          </div>
        </div>

        <div className="mt-3 flex gap-3 px-0.5">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/10">
            <ImageWithFallback
              src={creator?.avatarUrl ?? "/avatars/placeholder.svg"}
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-base font-bold leading-snug text-white group-hover:text-rose-100">
              {video.title}
            </h3>
            <p className="mt-1 truncate text-sm font-medium text-zinc-300">{displayName}</p>
            <p className="mt-0.5 text-xs text-zinc-500">
              {formatCount(video.stats.views)} views · @{handle}
            </p>
          </div>
        </div>
      </article>
    </VideoLink>
  )
}

export default function InspiringTalentRow({
  videos,
  creatorByIdMap,
}: {
  videos: TalentVideo[]
  creatorByIdMap: Map<string, Creator>
}) {
  if (videos.length === 0) return null

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden>
            ✨
          </span>
          <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
            Featured Inspiring Talent
          </h2>
        </div>
        <Link
          href="/inspiring"
          className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/90 transition hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-white ts-focus-ring"
        >
          See all
        </Link>
      </div>
      <p className="text-xs text-white/45 sm:text-sm">
        High-impact story-led performances — ranked by engagement and watch time.
      </p>

      <div className="-mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 pt-1 [scrollbar-width:thin] sm:mx-0">
        {videos.slice(0, 3).map((v) => (
          <LargeInspiringCard key={v.id} video={v} creator={creatorByIdMap.get(v.creatorId)} />
        ))}
      </div>
    </section>
  )
}
