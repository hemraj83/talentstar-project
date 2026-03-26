import Link from "next/link"
import VideoLink from "@/components/routing/VideoLink"
import { creators, videos } from "@/data/videos"
import { formatCount } from "@/lib/format"

export default function StudioPage() {
  const me = creators[0]
  const myVideos = videos.filter((v) => v.creatorId === me.id)

  const totals = myVideos.reduce(
    (acc, v) => {
      acc.views += v.stats.views
      acc.likes += v.stats.likes
      acc.comments += v.stats.comments
      acc.shares += v.stats.shares
      return acc
    },
    { views: 0, likes: 0, comments: 0, shares: 0 },
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Creator tools</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Creator Studio
          </h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Analytics, upload management, monetization and live scheduling (UI demo).
          </p>
        </div>
        <Link
          href="/upload"
          className="rounded-xl bg-[var(--ts-accent-2)] px-4 py-2 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(255,59,92,0.22)] transition hover:translate-y-[-1px] ts-focus-ring"
        >
          Upload new
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total views" value={formatCount(totals.views)} />
        <Stat label="Likes" value={formatCount(totals.likes)} />
        <Stat label="Comments" value={formatCount(totals.comments)} />
        <Stat label="Shares" value={formatCount(totals.shares)} />
      </div>

      <div className="ts-card rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">Uploads</div>
            <div className="text-sm text-[var(--ts-text-2)]">
              Manage your content and performance
            </div>
          </div>
          <Link
            href={`/profile/${me.handle}`}
            className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring"
          >
            View profile
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3">
          {myVideos.map((v) => (
            <VideoLink
              key={v.id}
              href={`/video/${v.id}`}
              videoId={v.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/5 bg-white/[0.03] px-4 py-3 transition hover:bg-white/[0.05] ts-focus-ring"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-white">
                  {v.title}
                </div>
                <div className="mt-1 text-xs text-[var(--ts-text-2)]">
                  {v.category} • {formatCount(v.stats.views)} views
                </div>
              </div>
              <div className="rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/10">
                Details
              </div>
            </VideoLink>
          ))}
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="ts-card rounded-3xl p-5">
      <div className="text-xs font-semibold text-white/70">{label}</div>
      <div className="mt-2 text-2xl font-extrabold tracking-tight">{value}</div>
    </div>
  )
}

