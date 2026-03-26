import Link from "next/link"
import type { LiveStream } from "@/lib/types"
import { creators } from "@/data/videos"
import { formatCount } from "@/lib/format"

export default function LiveStreamCard({ stream }: { stream: LiveStream }) {
  const creator = creators.find((c) => c.id === stream.creatorId)
  return (
    <Link
      href={`/live/${stream.id}`}
      className="group overflow-hidden rounded-3xl border border-white/5 bg-white/[0.03] transition hover:translate-y-[-2px] hover:bg-white/[0.05] ts-focus-ring"
    >
      <div className="relative aspect-video bg-black/30">
        <div
          className="absolute inset-0 bg-cover bg-center transition duration-500 group-hover:scale-[1.04]"
          style={{ backgroundImage: `url(${stream.thumbnailUrl})` }}
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-xl bg-[var(--ts-accent-2)] px-3 py-2 text-xs font-extrabold text-white shadow-[0_10px_30px_rgba(255,59,92,0.25)]">
            LIVE
          </span>
          {stream.isSportsBroadcast ? (
            <span className="rounded-xl bg-emerald-600/95 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wide text-white ring-1 ring-white/15">
              Sports
            </span>
          ) : null}
        </div>
        <div className="absolute bottom-3 right-3 rounded-xl bg-black/60 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/10">
          {formatCount(stream.viewers)} watching
        </div>
      </div>
      <div className="p-4">
        <div className="line-clamp-2 text-sm font-semibold text-white">
          {stream.title}
        </div>
        <div className="mt-1 text-xs text-[var(--ts-text-2)]">
          @{creator?.handle ?? "creator"} • {stream.category}
        </div>
        <div className="mt-3 inline-flex items-center rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/10">
          Join live
        </div>
      </div>
    </Link>
  )
}

