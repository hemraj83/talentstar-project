import type { TalentVideo } from "@/lib/types"
import type { Team } from "@/lib/teamTypes"

export type TeamStats = {
  memberCount: number
  followerCount: number
  /** Sum of views on videos from linked creator profiles. */
  totalVideoViews: number
  /** Count of videos from linked creators (seed + uploads). */
  videoCount: number
  /** Sum of engagement signals for quick display. */
  engagementScore: number
}

/**
 * Aggregate stats from merged videos for creator IDs linked to team members.
 */
export function computeTeamStats(
  team: Team,
  mergedVideos: TalentVideo[],
  followerCount: number,
): TeamStats {
  const creatorIds = new Set(
    team.members.map((m) => m.creatorId).filter((x): x is string => Boolean(x)),
  )
  let totalVideoViews = 0
  let videoCount = 0
  let engagementScore = 0

  for (const v of mergedVideos) {
    if (!creatorIds.has(v.creatorId)) continue
    totalVideoViews += v.stats.views
    videoCount += 1
    engagementScore +=
      v.stats.views +
      v.stats.likes * 3 +
      v.stats.comments * 2 +
      v.stats.shares * 2
  }

  return {
    memberCount: team.members.length,
    followerCount,
    totalVideoViews,
    videoCount,
    engagementScore,
  }
}
