import Link from "next/link"
import { creators, videos } from "@/data/videos"
import MediumVideoCard from "@/components/home/MediumVideoCard"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { buildTrendingOrder } from "@/lib/feedTrending"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"

export default async function LimitlessLeaderboardPage() {
  const merged = await applyEngagementToVideos([...videos])
  const enriched = await enrichCreatorsWithSettings(creators)
  const creatorMap = creatorMapFromList(enriched)
  const limitlessIds = new Set(enriched.filter((c) => c.isLimitlessTalent).map((c) => c.id))
  const pool = merged.filter(
    (v) => v.category === "limitless" || limitlessIds.has(v.creatorId),
  )
  const trustMap = await getTrustMultiplierMapForVideos(merged)
  const ranked = buildTrendingOrder(pool, creatorMap, trustMap).slice(0, 24)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Boosted discovery · moderated threads</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Limitless Talent Leaderboard
          </h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Ranked by the same trending score used app-wide, including the +20% Limitless / Inspiring
            discovery boost. Encourages support and engagement without siloing creators.
          </p>
        </div>
        <Link
          href="/"
          className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring"
        >
          Home
        </Link>
      </div>

      {ranked.length === 0 ? (
        <p className="text-sm text-white/60">No Limitless Talent videos yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ranked.map((v, i) => (
            <div key={v.id} className="relative">
              <span className="absolute left-3 top-3 z-10 rounded-full bg-orange-500/90 px-2.5 py-1 text-xs font-bold text-white shadow-lg">
                #{i + 1}
              </span>
              <MediumVideoCard video={v} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
