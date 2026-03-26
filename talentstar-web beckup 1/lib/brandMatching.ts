/**
 * Creator matching engine for brand campaigns.
 * Score = categoryMatch*40 + engagementRate*30 + followerScore*20 + pastSuccess*10
 */

import { creators } from "@/data/videos"
import { videos } from "@/data/videos"
import type { TalentCategory } from "@/lib/types"
import { getSubmissionsByCreator } from "./campaignStore"

export type CreatorMatch = {
  creatorId: string
  handle: string
  displayName: string
  category: TalentCategory
  score: number
  categoryMatch: number
  engagementRate: number
  followerScore: number
  pastCampaignSuccess: number
}

const CATEGORY_WEIGHT = 40
const ENGAGEMENT_WEIGHT = 30
const FOLLOWER_WEIGHT = 20
const PAST_SUCCESS_WEIGHT = 10

function getEngagementRate(creatorId: string): number {
  const creatorVideos = videos.filter((v) => v.creatorId === creatorId)
  if (creatorVideos.length === 0) return 0
  let totalViews = 0
  let totalEngagement = 0
  for (const v of creatorVideos) {
    totalViews += v.stats.views || 1
    totalEngagement += v.stats.likes + v.stats.comments
  }
  if (totalViews <= 0) return 0
  return Math.min(1, totalEngagement / totalViews)
}

function getFollowerScore(creatorId: string): number {
  const creator = creators.find((c) => c.id === creatorId)
  if (!creator) return 0
  const followers = creator.followers
  if (followers >= 1_000_000) return 1
  if (followers >= 100_000) return 0.8
  if (followers >= 10_000) return 0.6
  if (followers >= 1_000) return 0.4
  if (followers >= 100) return 0.2
  return 0.1
}

async function getPastCampaignSuccess(creatorId: string): Promise<number> {
  const submissions = await getSubmissionsByCreator(creatorId)
  const approved = submissions.filter((s) => s.status === "approved").length
  const total = submissions.length || 1
  return Math.min(1, approved / total)
}

export async function matchCreatorsForCampaign(
  campaignId: string,
  category: TalentCategory,
): Promise<CreatorMatch[]> {
  const pool = creators.filter((c) => c.id !== "upload")
  const matches: CreatorMatch[] = []

  for (const creator of pool) {
    const categoryMatch = creator.categories.includes(category) ? 1 : 0
    const engagementRate = getEngagementRate(creator.id)
    const followerScore = getFollowerScore(creator.id)
    const pastCampaignSuccess = await getPastCampaignSuccess(creator.id)

    const score =
      categoryMatch * CATEGORY_WEIGHT +
      engagementRate * ENGAGEMENT_WEIGHT +
      followerScore * FOLLOWER_WEIGHT +
      pastCampaignSuccess * PAST_SUCCESS_WEIGHT

    matches.push({
      creatorId: creator.id,
      handle: creator.handle,
      displayName: creator.displayName,
      category: creator.categories[0] ?? "unique",
      score,
      categoryMatch,
      engagementRate,
      followerScore,
      pastCampaignSuccess,
    })
  }

  return matches.sort((a, b) => b.score - a.score)
}
