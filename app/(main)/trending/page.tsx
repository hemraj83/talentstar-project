import Link from "next/link"
import { creators, videos } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import TrendingFeedShell from "@/components/trending/TrendingFeedShell"
import LiveBattlesNow from "@/components/arena/LiveBattlesNow"
import { buildTrendingOrder } from "@/lib/feedTrending"
import { injectAdsIntoFeed } from "@/lib/feedWithAds"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import PageContainer from "@/components/layout/PageContainer"

export default async function TrendingPage() {
  const uploads = await getUploads()
  const merged = await applyEngagementToVideos([
    ...uploads.map(uploadedToTalentVideo),
    ...videos,
  ])
  const creatorMap = creatorMapFromList(await enrichCreatorsWithSettings(creators))
  const trustMap = await getTrustMultiplierMapForVideos(merged)
  const ranked = buildTrendingOrder(merged, creatorMap, trustMap).slice(0, 12)
  const initialItems = await injectAdsIntoFeed(ranked)

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Algorithmic ranking</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Trending
          </h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Ranked by engagement and recency, adjusted by each creator’s AI Trust Score (0–100).
          </p>
        </div>
        <Link
          href="/categories"
          className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring"
        >
          Browse categories
        </Link>
      </div>

      <LiveBattlesNow />

      <TrendingFeedShell initialItems={initialItems} initialVideos={ranked} limit={12} />
    </PageContainer>
  )
}

