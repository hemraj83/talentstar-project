/**
 * Internal analytics - aggregates engagement + userSignals for data-driven decisions.
 * YouTube Studio–style metrics.
 */

import type { TalentCategory } from "@/lib/types"
import { getEngagementStoreSnapshot } from "@/lib/engagementStore"
import { getPersistedCommentsCountsMapForVideoIds } from "@/lib/commentsEngagementStore"
import { getAllUserSignals } from "@/lib/db"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { videos } from "@/data/videos"

export type VideoAnalytics = {
  id: string
  title: string
  category: TalentCategory
  durationSeconds: number
  /** Total views (seed + engagement delta) */
  totalViews: number
  /** 0–100, from userSignals completed/sessions */
  completionRate: number
  /** Seconds, from engagement + signals */
  avgWatchTimeSeconds: number
  /** 0–100, from userSignals skipped/sessions */
  skipRate: number
  /** Total shares */
  shares: number
  /** Total likes */
  likes: number
  /** Total comments */
  comments: number
}

export type CategoryAnalytics = {
  category: TalentCategory
  totalViews: number
  totalLikes: number
  totalShares: number
  videoCount: number
  avgCompletionRate: number
}

export type AnalyticsSnapshot = {
  videos: VideoAnalytics[]
  topPerforming: VideoAnalytics[]
  worstPerforming: VideoAnalytics[]
  trendingCategories: CategoryAnalytics[]
}

function getLikedByCount(likedBy: Record<string, true> | undefined): number {
  return Object.keys(likedBy ?? {}).length
}

function getSharedByCount(sharedBy: Record<string, true> | undefined): number {
  return Object.keys(sharedBy ?? {}).length
}

/** Aggregate per-video metrics from engagement + userSignals */
export async function getAnalyticsSnapshot(): Promise<AnalyticsSnapshot> {
  const [uploads, engagement, allSignals] = await Promise.all([
    getUploads(),
    getEngagementStoreSnapshot(),
    getAllUserSignals(),
  ])

  const uploadedTalent = uploads.map(uploadedToTalentVideo)
  const videoIds = [...uploadedTalent, ...videos].map((v) => v.id)
  const commentsMap = await getPersistedCommentsCountsMapForVideoIds(videoIds)

  // Build base video list (uploads + seed)
  const allVideos = [
    ...uploadedTalent.map((v) => ({ ...v, isUpload: true })),
    ...videos.map((v) => ({ ...v, isUpload: false })),
  ]

  // Aggregate userSignals per videoId
  const signalsByVideo: Record<
    string,
    { sessions: number; completed: number; skipped: number; watchTimeSec: number }
  > = {}

  for (const userSignals of Object.values(allSignals)) {
    if (!userSignals?.videos) continue
    for (const [videoId, sig] of Object.entries(userSignals.videos)) {
      if (!sig) continue
      const sessions = 1 + (sig.rewatchCount ?? 0)
      if (!signalsByVideo[videoId]) {
        signalsByVideo[videoId] = { sessions: 0, completed: 0, skipped: 0, watchTimeSec: 0 }
      }
      const agg = signalsByVideo[videoId]
      agg.sessions += sessions
      agg.completed += sig.completed ? 1 : 0
      agg.skipped += sig.skipped ? 1 : 0
      agg.watchTimeSec += sig.watchTimeSeconds ?? 0
    }
  }

  const videoAnalytics: VideoAnalytics[] = allVideos.map((video) => {
    const deltas = engagement.videos[video.id]
    const sig = signalsByVideo[video.id]

    const baseViews = video.stats.views
    const deltaViews = deltas?.deltaViews ?? 0
    const totalViews = baseViews + deltaViews

    const baseWatchTime = video.stats.watchTimeSeconds
    const deltaWatchTime = deltas?.deltaWatchTimeSeconds ?? 0
    const signalsWatchTime = sig?.watchTimeSec ?? 0
    const totalWatchTime = baseWatchTime + deltaWatchTime + signalsWatchTime

    const sessions = sig?.sessions ?? 0
    const completionRate =
      sessions > 0 ? Math.round((100 * (sig?.completed ?? 0)) / sessions) : 0
    const skipRate = sessions > 0 ? Math.round((100 * (sig?.skipped ?? 0)) / sessions) : 0
    const avgWatchTimeSeconds =
      totalViews > 0 ? Math.round(totalWatchTime / totalViews) : 0

    const likes = video.stats.likes + getLikedByCount(deltas?.likedBy)
    const shares = video.stats.shares + getSharedByCount(deltas?.sharedBy)
    const comments = video.stats.comments + (commentsMap[video.id] ?? 0)

    return {
      id: video.id,
      title: video.title,
      category: video.category,
      durationSeconds: video.durationSeconds,
      totalViews,
      completionRate,
      avgWatchTimeSeconds,
      skipRate,
      shares,
      likes,
      comments,
    }
  })

  // Sort by composite score for top/worst
  const withScore = videoAnalytics.map((v) => ({
    ...v,
    score:
      v.totalViews * 0.3 +
      v.likes * 2 +
      v.shares * 3 +
      v.completionRate * 10 -
      v.skipRate * 5,
  }))

  const sorted = [...withScore].sort((a, b) => b.score - a.score)
  const topPerforming = sorted.slice(0, 10).map(({ score: _, ...v }) => v)
  const worstPerforming = sorted.slice(-10).reverse().map(({ score: _, ...v }) => v)

  // Category aggregates
  const categoryMap = new Map<TalentCategory, CategoryAnalytics>()

  for (const v of videoAnalytics) {
    const cat = v.category
    const existing = categoryMap.get(cat)
    if (!existing) {
      categoryMap.set(cat, {
        category: cat,
        totalViews: v.totalViews,
        totalLikes: v.likes,
        totalShares: v.shares,
        videoCount: 1,
        avgCompletionRate: v.completionRate,
      })
    } else {
      existing.totalViews += v.totalViews
      existing.totalLikes += v.likes
      existing.totalShares += v.shares
      existing.avgCompletionRate =
        (existing.avgCompletionRate * existing.videoCount + v.completionRate) /
        (existing.videoCount + 1)
      existing.videoCount += 1
    }
  }

  const trendingCategories = [...categoryMap.values()].sort(
    (a, b) => b.totalViews - a.totalViews,
  )

  return {
    videos: videoAnalytics,
    topPerforming,
    worstPerforming,
    trendingCategories,
  }
}
