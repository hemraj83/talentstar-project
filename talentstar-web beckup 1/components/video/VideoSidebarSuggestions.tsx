import VideoLink from "@/components/routing/VideoLink"
import type { TalentVideo } from "@/lib/types"
import { formatCount, formatDuration } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"

export default function VideoSidebarSuggestions({
  videos,
  categoryLabel,
}: {
  videos: TalentVideo[]
  categoryLabel: string
}) {
  if (videos.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-[var(--ts-text-2)]">
        Content coming soon
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="text-xs font-bold uppercase tracking-wider text-white/45">Suggested</div>
      <div className="mt-1 text-sm font-semibold text-white">More in {categoryLabel}</div>
      <ul className="mt-4 space-y-3">
        {videos.map((v) => (
          <li key={v.id}>
            <VideoLink
              href={`/video/${v.id}`}
              videoId={v.id}
              className="group flex gap-3 rounded-xl p-1.5 transition hover:bg-white/[0.04] ts-focus-ring"
            >
              <div className="relative h-[72px] w-[128px] shrink-0 overflow-hidden rounded-lg bg-white/5 ring-1 ring-white/10">
                <ImageWithFallback
                  src={v.thumbnailUrl}
                  alt=""
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                  loading="lazy"
                />
                <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                  {formatDuration(v.durationSeconds)}
                </span>
              </div>
              <div className="min-w-0 flex-1 py-0.5">
                <p className="line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-white">
                  {v.title}
                </p>
                <p className="mt-1 text-[11px] text-[var(--ts-text-2)]">
                  {formatCount(v.stats.views)} views
                </p>
              </div>
            </VideoLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
