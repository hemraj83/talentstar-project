import Link from "next/link"
import VideoLink from "@/components/routing/VideoLink"
import { creators, videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { buildTrendingOrder } from "@/lib/feedTrending"
import {
  buildAiCreatorLeaderboard,
  filterAiGeneratedVideos,
} from "@/lib/aiLeaderboard"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import MediumVideoCard from "@/components/home/MediumVideoCard"

export default async function AiCreatorLeaderboardPage() {
  const uploads = await getUploads()
  const merged = await applyEngagementToVideos([
    ...uploads.map(uploadedToTalentVideo),
    ...videos,
  ])
  const enriched = await enrichCreatorsWithSettings(creators)
  const creatorMap = creatorMapFromList(enriched)
  const trustMap = await getTrustMultiplierMapForVideos(merged)
  const aiOnly = filterAiGeneratedVideos(merged)
  const creatorRows = buildAiCreatorLeaderboard(aiOnly, creatorMap, trustMap)
  const topAiVideos = buildTrendingOrder(aiOnly, creatorMap, trustMap).slice(0, 12)

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-sm font-medium text-violet-200/90">AI-only · engagement-ranked</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            AI Creator Leaderboard
          </h1>
          <p className="mt-2 max-w-[72ch] text-sm text-[var(--ts-text-2)]">
            Ranks creators using the same engagement signals as Trending (watch time, likes, comments,
            shares, recency), applied only to posts labeled{" "}
            <span className="font-semibold text-white">AI Generated</span>. Real-camera creators have
            their own feeds and leaderboards elsewhere—no mixed ranking.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/studio/ai"
            className="rounded-xl bg-violet-600/90 px-4 py-2 text-sm font-semibold text-white ring-1 ring-violet-400/40 transition hover:bg-violet-500 ts-focus-ring"
          >
            AI Creator Studio
          </Link>
          <Link
            href="/limitless-leaderboard"
            className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10 ts-focus-ring"
          >
            Limitless leaderboard
          </Link>
          <Link
            href="/"
            className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10 ts-focus-ring"
          >
            Home
          </Link>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">Top AI creators</h2>
        {creatorRows.length === 0 ? (
          <p className="text-sm text-white/55">
            No AI-generated posts yet. Publish from{" "}
            <Link href="/studio/ai" className="text-violet-300 hover:underline">
              AI Creator Studio
            </Link>{" "}
            to appear here.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[var(--ts-radius)] border border-white/10 bg-white/[0.02]">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold uppercase tracking-wide text-white/45">
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Creator</th>
                  <th className="px-4 py-3 text-right">AI clips</th>
                  <th className="px-4 py-3 text-right">Engagement score</th>
                  <th className="px-4 py-3">Spotlight</th>
                </tr>
              </thead>
              <tbody>
                {creatorRows.slice(0, 50).map((row) => {
                  const c = enriched.find((x) => x.id === row.creatorId)
                  return (
                    <tr
                      key={row.creatorId}
                      className="border-b border-white/5 transition hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3 font-bold tabular-nums text-violet-200">#{row.rank}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-white/10">
                            <ImageWithFallback
                              src={c?.avatarUrl ?? "/avatars/placeholder.svg"}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div>
                            <Link
                              href={`/creator/${row.creatorId}`}
                              className="font-semibold text-white hover:underline ts-focus-ring"
                            >
                              {c?.displayName ?? "Creator"}
                            </Link>
                            <div className="text-xs text-white/45">@{c?.handle ?? row.creatorId}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-white/80">
                        {row.aiVideoCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-violet-200/95">
                        {row.engagementScore.toFixed(1)}
                      </td>
                      <td className="max-w-[220px] px-4 py-3">
                        <VideoLink
                          href={`/video/${row.topVideo.id}`}
                          videoId={row.topVideo.id}
                          className="line-clamp-2 text-violet-300/95 hover:underline"
                        >
                          {row.topVideo.title}
                        </VideoLink>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white">Top AI videos</h2>
          <p className="mt-1 text-sm text-[var(--ts-text-2)]">
            Same trending formula as the main app, AI posts only.
          </p>
        </div>
        {topAiVideos.length === 0 ? (
          <p className="text-sm text-white/55">No AI videos to rank yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {topAiVideos.map((v) => (
              <MediumVideoCard key={v.id} video={v} />
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[var(--ts-radius)] border border-violet-500/25 bg-violet-950/20 p-5">
        <h3 className="text-sm font-bold text-white">Trust &amp; safety</h3>
        <p className="mt-2 text-sm text-[var(--ts-text-2)]">
          AI uploads require explicit disclosure text, block misleading &quot;real footage&quot; claims,
          and flag deepfake / impersonation language. Posts always show{" "}
          <span className="font-semibold text-white">AI Generated</span> on the feed. See{" "}
          <Link href="/upload" className="text-violet-300 hover:underline">
            Upload
          </Link>{" "}
          → AI path for publishing rules.
        </p>
      </section>
    </div>
  )
}
