import { NextResponse } from "next/server"
import { videos } from "@/data/videos"
import { apiError, logApiError } from "@/lib/api"
import { explainViralScore } from "@/lib/aiViralEngine"
import { getUploads, getVideoByIdOrUpload, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getTrustBreakdown } from "@/lib/trustScoreStore"
import { trustFeedMultiplier } from "@/lib/trustScore"

/**
 * GET /api/viral/explain?videoId=...
 * Optional: trustMultiplier=0.85 (override feed trust mult for what-if)
 * Returns organic signals, watch quality, bot-risk, trust term, final multiplier.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const videoId = searchParams.get("videoId")?.trim()
    if (!videoId) return apiError("videoId is required", 400)

    const trustOverrideRaw = searchParams.get("trustMultiplier")
    const trustOverride =
      trustOverrideRaw !== null && trustOverrideRaw !== ""
        ? Math.max(0.5, Math.min(1.2, Number(trustOverrideRaw)))
        : null
    if (trustOverrideRaw !== null && trustOverrideRaw !== "" && !Number.isFinite(trustOverride!)) {
      return apiError("trustMultiplier must be a number", 400)
    }

    const video = await getVideoByIdOrUpload(videoId)
    if (!video) return apiError("Video not found", 404)

    const uploads = await getUploads()
    const merged = await applyEngagementToVideos([
      ...uploads.map(uploadedToTalentVideo),
      ...videos,
    ])
    const breakdown = await getTrustBreakdown(video.creatorId, merged)
    const trustMultFromScore = trustFeedMultiplier(breakdown.trustScore)
    const trustMultiplierUsed = trustOverride ?? trustMultFromScore

    const explain = explainViralScore(video, trustMultiplierUsed)

    return NextResponse.json({
      videoId: video.id,
      creatorId: video.creatorId,
      trustScore: breakdown.trustScore,
      trustFeedMultiplier: trustMultFromScore,
      trustMultiplierOverride: trustOverride,
      trustMultiplierUsed,
      ...explain,
    })
  } catch (e) {
    logApiError(e, { route: "/api/viral/explain" })
    return apiError("Viral explain failed", 500)
  }
}
