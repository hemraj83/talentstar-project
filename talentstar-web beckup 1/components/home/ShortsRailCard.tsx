import VideoLink from "@/components/routing/VideoLink"
import type { TalentVideo } from "@/lib/types"
import { creators } from "@/data/videos"
import { formatCount } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"

export default function ShortsRailCard({ video }: { video: TalentVideo }) {
  const creator = creators.find((c) => c.id === video.creatorId)
  const handle = creator?.handle ?? (video.creatorId === "upload" ? "you" : "creator")

  return (
    <VideoLink
      href={`/video/${video.id}`}
      videoId={video.id}
      className="group ts-focus-ring"
      aria-label={`Short by @${handle}`}
    >
      <div className="relative h-full w-[168px] overflow-hidden rounded-[var(--ts-radius)] border border-white/10 bg-white/[0.03] transition ts-glow-hover">
        <div className="relative aspect-[9/16] w-full bg-black/30">
          <ImageWithFallback
            src={video.thumbnailUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/0 opacity-95" />
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
            <span className="rounded-full bg-black/50 px-2 py-1 text-[10px] font-semibold text-white ring-1 ring-white/10">
              {video.category}
            </span>
            <span className="text-[10px] font-semibold text-white/80">
              {formatCount(video.stats.views)} views
            </span>
          </div>
        </div>
      </div>
      <div className="mt-2 line-clamp-2 text-xs font-semibold text-white/90 transition group-hover:text-white">
        {video.title}
      </div>
      <div className="mt-1 text-[11px] text-white/60">@{handle}</div>
    </VideoLink>
  )
}

