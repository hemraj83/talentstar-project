import type { Creator, TalentVideo } from "@/lib/types"
import { trendingScore } from "@/lib/feedTrending"
import { viralAdjustedScore } from "@/lib/aiViralEngine"

/** One row per creator, ranked by summed engagement on AI-only posts (separate from real-creator ranking). */
export type AiCreatorLeaderboardRow = {
  rank: number
  creatorId: string
  /** Sum of viral-adjusted trending scores across this creator’s AI videos. */
  engagementScore: number
  aiVideoCount: number
  /** Highest-scoring AI clip for spotlight. */
  topVideo: TalentVideo
}

export function filterAiGeneratedVideos(videos: TalentVideo[]): TalentVideo[] {
  return videos.filter((v) => v.contentType === "ai")
}

/**
 * Rank AI creators by total engagement (same signals as trending: watch, likes, comments, shares, recency, discovery boost).
 */
export function buildAiCreatorLeaderboard(
  aiVideos: TalentVideo[],
  creatorById: Map<string, Creator>,
  trustByCreator?: Map<string, number>,
): AiCreatorLeaderboardRow[] {
  const mult = (id: string) => trustByCreator?.get(id) ?? 1
  const byCreator = new Map<string, TalentVideo[]>()

  for (const v of aiVideos) {
    if (v.contentType !== "ai") continue
    const list = byCreator.get(v.creatorId) ?? []
    list.push(v)
    byCreator.set(v.creatorId, list)
  }

  const rows: AiCreatorLeaderboardRow[] = []

  for (const [creatorId, vids] of byCreator) {
    let engagementScore = 0
    let best: TalentVideo | null = null
    let bestPart = -1

    for (const v of vids) {
      const base = trendingScore(v, creatorById.get(creatorId))
      const part = viralAdjustedScore(base, v, mult(creatorId))
      engagementScore += part
      if (part > bestPart) {
        bestPart = part
        best = v
      }
    }

    if (best && vids.length) {
      rows.push({
        rank: 0,
        creatorId,
        engagementScore,
        aiVideoCount: vids.length,
        topVideo: best,
      })
    }
  }

  rows.sort((a, b) => b.engagementScore - a.engagementScore)
  rows.forEach((r, i) => {
    r.rank = i + 1
  })
  return rows
}
