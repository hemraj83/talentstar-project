"use client"

import VideoLink from "@/components/routing/VideoLink"
import type { Creator } from "@/lib/types"
import type { VideoWithCreator } from "@/lib/videoApiTypes"
import { formatCount, formatDuration } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import {
  useVideoHoverPreview,
  VideoHoverPreviewFrame,
} from "@/components/home/VideoHoverPreviewMedia"

export default function InspiringTalentCard({
  video,
  creator,
  variant = "default",
}: {
  video: VideoWithCreator
  creator?: Creator | null
  variant?: "default" | "large"
}) {
  const displayName = creator?.displayName ?? video.creatorName
  const handle = creator?.handle ?? "creator"
  const preview = useVideoHoverPreview(video.videoUrl)
  const large = variant === "large"

  return (
    <VideoLink
      href={`/video/${video.id}`}
      videoId={video.id}
      className="group ts-focus-ring min-w-0 max-w-full"
      aria-label={video.title}
      onPointerEnter={preview.onPointerEnter}
      onPointerLeave={preview.onPointerLeave}
    >
      <article
        className={`overflow-hidden transition duration-200 hover:bg-white/[0.04] ${large ? "rounded-2xl shadow-lg shadow-black/30" : "rounded-2xl"}`}
      >
        <VideoHoverPreviewFrame
          preview={preview}
          thumbnailUrl={video.thumbnailUrl}
          videoUrl={video.videoUrl}
          imageClassName="object-cover"
          className={`aspect-video w-full max-w-full rounded-2xl ring-1 ring-white/[0.1] ${large ? "ring-rose-500/25" : ""}`}
          loading="lazy"
        >
          <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          <div className="absolute bottom-2 left-2 z-[2]">
            <span className="inline-block rounded-md bg-rose-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Inspiring
            </span>
          </div>
          <div className="absolute bottom-2 right-2 z-[2] rounded-md bg-black/80 px-2 py-1 text-[11px] font-semibold tabular-nums text-white">
            {formatDuration(video.durationSeconds)}
          </div>
        </VideoHoverPreviewFrame>
        <div className={`flex gap-3 px-0.5 ${large ? "mt-4 gap-4" : "mt-3 gap-3"}`}>
          <div
            className={`relative shrink-0 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/10 ${large ? "h-14 w-14" : "h-11 w-11"}`}
          >
            <ImageWithFallback
              src={creator?.avatarUrl ?? "/avatars/placeholder.svg"}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              className={`line-clamp-2 font-bold leading-snug text-white group-hover:text-rose-100 ${large ? "text-lg" : "text-base"}`}
            >
              {video.title}
            </h3>
            <p className={`truncate font-medium text-zinc-300 ${large ? "mt-1.5 text-base" : "mt-1 text-sm"}`}>
              {displayName}
            </p>
            <p className={`text-zinc-500 ${large ? "mt-1 text-sm tabular-nums" : "mt-0.5 text-xs"}`}>
              {formatCount(video.stats.views)} views · @{handle}
            </p>
          </div>
        </div>
      </article>
    </VideoLink>
  )
}
