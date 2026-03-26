import { creators, videos } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { trendingScore } from "@/lib/feedTrending"
import { getDailyCounts } from "@/lib/analyticsEventsStore"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { viralAdjustedScore } from "@/lib/aiViralEngine"

export type AnalyticsDashboard = {
  totals: { views: number; likes: number; comments: number; shares: number }
  dailyGrowth: Array<{
    date: string
    views: number
    likes: number
    comments: number
    shares: number
  }>
  trending: Array<{
    videoId: string
    title: string
    creatorId: string
    creatorHandle: string
    views: number
    likes: number
    comments: number
    shares: number
    watchTimeSeconds: number
    score: number
  }>
  creators: Array<{
    creatorId: string
    handle: string
    displayName: string
    avatarUrl: string
    uploads: number
    topVideo?: { videoId: string; title: string; watchTimeSeconds: number }
    views: number
    likes: number
    comments: number
    shares: number
    watchTimeSeconds: number
  }>
}

function getCreatorHandle(creatorId: string): string {
  if (creatorId === "upload") return "you"
  return creators.find((c) => c.id === creatorId)?.handle ?? "creator"
}

function getCreatorMeta(creatorId: string) {
  if (creatorId === "upload") return creators.find((c) => c.id === "upload")!
  return creators.find((c) => c.id === creatorId) ?? null
}

let dashboardCache:
  | {
      expiresAt: number
      days: number
      value: AnalyticsDashboard
    }
  | null = null

export async function buildAnalyticsDashboard(days = 14): Promise<AnalyticsDashboard> {
  const safeDays = Math.max(1, Math.min(30, days))
  if (dashboardCache && dashboardCache.expiresAt > Date.now() && dashboardCache.days === safeDays) {
    return dashboardCache.value
  }

  const uploads = await getUploads()
  const merged = await applyEngagementToVideos([
    ...uploads.map(uploadedToTalentVideo),
    ...videos,
  ])

  const creatorMap = creatorMapFromList(await enrichCreatorsWithSettings(creators))
  const trustMap = await getTrustMultiplierMapForVideos(merged)

  const totals = merged.reduce(
    (acc, v) => {
      acc.views += v.stats.views
      acc.likes += v.stats.likes
      acc.comments += v.stats.comments
      acc.shares += v.stats.shares
      return acc
    },
    { views: 0, likes: 0, comments: 0, shares: 0 },
  )

  const byCreator = new Map<
    string,
    {
      uploads: number
      views: number
      likes: number
      comments: number
      shares: number
      watchTimeSeconds: number
    }
  >()

  const topVideoByCreator = new Map<
    string,
    { videoId: string; title: string; watchTimeSeconds: number }
  >()

  for (const v of merged) {
    const key = v.creatorId
    if (!byCreator.has(key)) {
      byCreator.set(key, {
        uploads: 0,
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        watchTimeSeconds: 0,
      })
    }
    const cur = byCreator.get(key)!
    cur.uploads += 1
    cur.views += v.stats.views
    cur.likes += v.stats.likes
    cur.comments += v.stats.comments
    cur.shares += v.stats.shares
    cur.watchTimeSeconds += v.stats.watchTimeSeconds

    const existing = topVideoByCreator.get(key)
    if (!existing || v.stats.watchTimeSeconds > existing.watchTimeSeconds) {
      topVideoByCreator.set(key, {
        videoId: v.id,
        title: v.title,
        watchTimeSeconds: v.stats.watchTimeSeconds,
      })
    }
  }

  const creatorsData = Array.from(byCreator.entries())
    .map(([creatorId, stats]) => {
      const meta = getCreatorMeta(creatorId)
      return {
        creatorId,
        handle: meta?.handle ?? getCreatorHandle(creatorId),
        displayName: meta?.displayName ?? "Creator",
        avatarUrl: meta?.avatarUrl ?? "/avatars/placeholder.svg",
        uploads: stats.uploads,
        topVideo: topVideoByCreator.get(creatorId),
        views: stats.views,
        likes: stats.likes,
        comments: stats.comments,
        shares: stats.shares,
        watchTimeSeconds: stats.watchTimeSeconds,
      }
    })
    .sort((a, b) => b.watchTimeSeconds - a.watchTimeSeconds)

  const trending = [...merged]
    .sort(
      (a, b) =>
        viralAdjustedScore(
          trendingScore(b, creatorMap.get(b.creatorId)),
          b,
          trustMap.get(b.creatorId) ?? 1,
        ) -
        viralAdjustedScore(
          trendingScore(a, creatorMap.get(a.creatorId)),
          a,
          trustMap.get(a.creatorId) ?? 1,
        ),
    )
    .slice(0, 8)
    .map((v) => {
      const creatorHandle = getCreatorHandle(v.creatorId)
      const mult = trustMap.get(v.creatorId) ?? 1
      return {
        videoId: v.id,
        title: v.title,
        creatorId: v.creatorId,
        creatorHandle,
        views: v.stats.views,
        likes: v.stats.likes,
        comments: v.stats.comments,
        shares: v.stats.shares,
        watchTimeSeconds: v.stats.watchTimeSeconds,
        score: viralAdjustedScore(
          trendingScore(v, creatorMap.get(v.creatorId)),
          v,
          mult,
        ),
      }
    })

  const dailyGrowth = await getDailyCounts(safeDays)

  const value: AnalyticsDashboard = {
    totals,
    dailyGrowth,
    trending,
    creators: creatorsData,
  }

  dashboardCache = { expiresAt: Date.now() + 15_000, days: safeDays, value }
  return value
}

