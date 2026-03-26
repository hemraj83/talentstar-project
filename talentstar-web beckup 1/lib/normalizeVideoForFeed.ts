import type { TalentVideo } from "@/lib/types"

export type FeedVideo = TalentVideo & {
  isFollowing?: boolean
  isLive?: boolean
  duration?: number
  views?: number
}

export function normalizeVideoForFeed(
  v: TalentVideo,
  opts?: { followingIds?: Set<string>; liveCreatorIds?: Set<string> }
): FeedVideo {
  const creatorId = v.creatorId
  const isFollowing = opts?.followingIds?.has(creatorId) ?? false
  const isLive = opts?.liveCreatorIds?.has(creatorId) ?? false

  return {
    ...v,
    isFollowing,
    isLive,
    duration: v.durationSeconds,
    views: v.stats?.views ?? 0,
  }
}

export function normalizeVideosForFeed(
  videos: TalentVideo[],
  opts?: { followingIds?: Set<string>; liveCreatorIds?: Set<string> }
): FeedVideo[] {
  return videos.map((v) => normalizeVideoForFeed(v, opts))
}
