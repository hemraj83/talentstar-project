import VideoLink from "@/components/routing/VideoLink"
import type { TalentVideo } from "@/lib/types"
import { formatCount, formatDuration } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"

function SuggestionRow({ v }: { v: TalentVideo }) {
  return (
    <li>
      <VideoLink
        href={`/video/${v.id}`}
        videoId={v.id}
        className="group flex gap-3 rounded-lg p-1 transition hover:bg-white/[0.05] ts-focus-ring"
      >
        <div className="relative h-[94px] w-[168px] shrink-0 overflow-hidden rounded-lg bg-zinc-900 ring-1 ring-white/10 sm:h-[88px] sm:w-[160px]">
          <ImageWithFallback
            src={v.thumbnailUrl}
            alt=""
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
          <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 text-[10px] font-bold tabular-nums text-white">
            {formatDuration(v.durationSeconds)}
          </span>
        </div>
        <div className="min-w-0 flex-1 py-0.5">
          <p className="line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-white">
            {v.title}
          </p>
          <p className="mt-1 text-[12px] text-white/55">{formatCount(v.stats.views)} views</p>
        </div>
      </VideoLink>
    </li>
  )
}

type Props = {
  currentVideoId: string
  upNext: TalentVideo[]
  related: TalentVideo[]
  categoryLabel: string
}

/**
 * Right rail: Up next (recommendations) + related in category — YouTube-style vertical list.
 */
export default function WatchPageSidebar({ currentVideoId, upNext, related, categoryLabel }: Props) {
  const upIds = new Set(upNext.map((v) => v.id))
  const relatedDeduped = related.filter(
    (v) => v.id !== currentVideoId && !upIds.has(v.id),
  )

  const hasAny = upNext.length > 0 || relatedDeduped.length > 0

  if (!hasAny) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-white/55">
        Content coming soon
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {upNext.length > 0 ? (
        <section aria-label="Up next">
          <h2 className="text-base font-bold text-white">Up next</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {upNext.map((v) => (
              <SuggestionRow key={v.id} v={v} />
            ))}
          </ul>
        </section>
      ) : null}

      {relatedDeduped.length > 0 ? (
        <section aria-label="Related videos">
          <h2 className="text-base font-bold text-white">Related</h2>
          <p className="mt-0.5 text-xs text-white/45">More in {categoryLabel}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {relatedDeduped.map((v) => (
              <SuggestionRow key={v.id} v={v} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
