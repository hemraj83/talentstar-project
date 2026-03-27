import { NextResponse } from "next/server"
import { videos } from "@/data/videos"
import { apiError, logApiError } from "@/lib/api"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import {
  getTrustBreakdown,
  MONETIZATION_MIN_TRUST_SCORE,
} from "@/lib/trustScoreStore"
import { maxDailyUploadsForTrust } from "@/lib/trustScore"

/**
 * GET /api/creator/trust?creatorId=
 * AI Trust Score (0–100) + factors for dashboard.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const creatorId = searchParams.get("creatorId")?.trim()
    if (!creatorId) return apiError("creatorId is required", 400)

    const uploads = await getUploads()
    const merged = await applyEngagementToVideos([
      ...uploads.map(uploadedToTalentVideo),
      ...videos,
    ])

    const breakdown = await getTrustBreakdown(creatorId, merged)
    const maxUploadsPerDay = maxDailyUploadsForTrust(breakdown.trustScore)
    const monetizationUnlocked = breakdown.trustScore >= MONETIZATION_MIN_TRUST_SCORE

    return NextResponse.json({
      creatorId,
      trustScore: breakdown.trustScore,
      faceVerified: breakdown.faceVerified,
      reportCount: breakdown.reportCount,
      duplicateFlagCount: breakdown.duplicateFlagCount,
      spamStrikeCount: breakdown.spamStrikeCount,
      avgRetentionRatio: breakdown.avgRetentionRatio,
      engagementQuality: breakdown.engagementQuality,
      maxUploadsPerDay,
      monetizationUnlocked,
      monetizationMinTrust: MONETIZATION_MIN_TRUST_SCORE,
    })
  } catch (e) {
    logApiError(e, { route: "/api/creator/trust" })
    return apiError("Trust lookup failed", 500)
  }
}
