import { creators, liveStreams, videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { buildForYouRanking } from "@/lib/forYouFeed"
import { buildTrendingOrder } from "@/lib/feedTrending"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { normalizeTalentVideos } from "@/lib/normalizeTalentVideo"
import type { Creator, TalentVideo } from "@/lib/types"

export type HomePageData = {
  rankedAll: TalentVideo[]
  trendingAll: TalentVideo[]
  liveStreams: typeof liveStreams
  creatorsEnriched: Creator[]
}

/** Server-only: builds all props for the home dashboard feed. */
export async function loadHomePageData(): Promise<HomePageData> {
  let uploads: Awaited<ReturnType<typeof getUploads>> = []
  try {
    uploads = await getUploads()
  } catch {
    uploads = []
  }
  // Same intent as [...(getUploads() || []), ...(videos || [])] — uploads mapped to TalentVideo first.
  const uploadedVideos = Array.isArray(uploads) ? uploads.map(uploadedToTalentVideo) : []
  const baseMerged: TalentVideo[] = [...uploadedVideos, ...(Array.isArray(videos) ? videos : [])]

  let allVideos = await applyEngagementToVideos(baseMerged)
  if (allVideos.length === 0 && videos.length > 0) {
    allVideos = await applyEngagementToVideos([...videos])
  }

  const creatorsEnriched = await enrichCreatorsWithSettings(creators)
  const creatorMap = creatorMapFromList(creatorsEnriched)
  const trustMap = await getTrustMultiplierMapForVideos(allVideos)

  let rankedAll = buildForYouRanking(allVideos, null, undefined, creatorMap, trustMap)
  let trendingAll = buildTrendingOrder(allVideos, creatorMap, trustMap)

  if (rankedAll.length === 0 && trendingAll.length === 0 && allVideos.length > 0) {
    rankedAll = allVideos
    trendingAll = allVideos
  }

  const safeRanked = normalizeTalentVideos(Array.isArray(rankedAll) ? rankedAll : [])
  const safeTrending = normalizeTalentVideos(Array.isArray(trendingAll) ? trendingAll : [])
  const safeLive = Array.isArray(liveStreams) ? liveStreams : []
  const safeCreators = Array.isArray(creatorsEnriched) ? creatorsEnriched : []

  if (process.env.NODE_ENV === "development") {
    console.log("SSR videos:", safeRanked.length)
  }

  // Always structured arrays; demo fallback ensured above when pools would be empty.
  return {
    rankedAll: safeRanked || [],
    trendingAll: safeTrending || [],
    liveStreams: safeLive || [],
    creatorsEnriched: safeCreators || [],
  }
}
