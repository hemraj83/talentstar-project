import type { TalentVideo } from "@/lib/types"
import {
  getEngagementStoreSnapshot,
  type EngagementStoreVideo,
} from "@/lib/engagementStore"
import { getPersistedCommentsCountsMapForVideoIds } from "@/lib/commentsEngagementStore"

function getLikedByCount(videoDeltas: EngagementStoreVideo | undefined): number {
  return Object.keys(videoDeltas?.likedBy ?? {}).length
}

function getSharedByCount(videoDeltas: EngagementStoreVideo | undefined): number {
  return Object.keys(videoDeltas?.sharedBy ?? {}).length
}

export async function applyEngagementToVideo(video: TalentVideo): Promise<TalentVideo> {
  const snapshot = await getEngagementStoreSnapshot()
  const deltas = snapshot.videos[video.id]

  const persistedCommentsDeltaMap = await getPersistedCommentsCountsMapForVideoIds([video.id])
  const persistedCommentsDelta = persistedCommentsDeltaMap[video.id] ?? 0
  const likedByCount = getLikedByCount(deltas)
  const sharedByCount = getSharedByCount(deltas)

  return {
    ...video,
    stats: {
      ...video.stats,
      views: video.stats.views + (deltas?.deltaViews ?? 0),
      likes: video.stats.likes + likedByCount,
      comments: video.stats.comments + persistedCommentsDelta,
      watchTimeSeconds: video.stats.watchTimeSeconds + (deltas?.deltaWatchTimeSeconds ?? 0),
      shares: video.stats.shares + sharedByCount,
    },
  }
}

export async function applyEngagementToVideos(videos: TalentVideo[]): Promise<TalentVideo[]> {
  // Foundation merge: base seed stats + persisted engagement deltas
  const snapshot = await getEngagementStoreSnapshot()

  const videoIds = videos.map((v) => v.id)
  const commentsDeltaMapObj = await getPersistedCommentsCountsMapForVideoIds(videoIds)

  return videos.map((video) => {
    const deltas = snapshot.videos[video.id]
    const likedByCount = getLikedByCount(deltas)
    const sharedByCount = getSharedByCount(deltas)
    return {
      ...video,
      stats: {
        ...video.stats,
        views: video.stats.views + (deltas?.deltaViews ?? 0),
        likes: video.stats.likes + likedByCount,
        comments: video.stats.comments + (commentsDeltaMapObj[video.id] ?? 0),
        watchTimeSeconds: video.stats.watchTimeSeconds + (deltas?.deltaWatchTimeSeconds ?? 0),
        shares: video.stats.shares + sharedByCount,
      },
    }
  })
}

