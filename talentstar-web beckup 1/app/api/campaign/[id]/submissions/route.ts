import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getSubmissionsByCampaign } from "@/lib/campaignStore"
import { creators } from "@/data/videos"
import { getVideoByIdOrUpload } from "@/lib/uploads"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: campaignId } = await params
    const submissions = await getSubmissionsByCampaign(campaignId)
    const enriched = await Promise.all(
      submissions.map(async (s) => {
        const creator = creators.find((c) => c.id === s.creatorId)
        const video = await getVideoByIdOrUpload(s.videoId)
        return {
          ...s,
          creatorHandle: creator?.handle,
          creatorDisplayName: creator?.displayName,
          videoTitle: video?.title,
          videoThumbnail: video?.thumbnailUrl,
        }
      }),
    )
    return NextResponse.json({ submissions: enriched })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/[id]/submissions" })
    return apiError("Submissions fetch failed", 500)
  }
}
