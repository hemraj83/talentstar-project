import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import {
  getCampaign,
  getApplicationByCampaignAndCreator,
  getSubmissionsByCampaign,
  createSubmission,
} from "@/lib/campaignStore"
import { getVideoByIdOrUpload } from "@/lib/uploads"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { campaignId?: string; creatorId?: string; videoId?: string }
    const campaignId = String(body.campaignId ?? "").trim()
    const creatorId = String(body.creatorId ?? "").trim()
    const videoId = String(body.videoId ?? "").trim()

    if (!campaignId) return apiError("campaignId is required", 400)
    if (!creatorId) return apiError("creatorId is required", 400)
    if (!videoId) return apiError("videoId is required", 400)

    const campaign = await getCampaign(campaignId)
    if (!campaign) return apiError("Campaign not found", 404)

    const application = await getApplicationByCampaignAndCreator(campaignId, creatorId)
    if (!application) return apiError("Application not found", 404)
    if (application.status !== "approved") return apiError("Must be approved to submit", 403)

    const video = await getVideoByIdOrUpload(videoId)
    if (!video) return apiError("Video not found", 404)
    if (video.creatorId !== creatorId) return apiError("Video must be owned by creator", 403)

    const existingSubs = await getSubmissionsByCampaign(campaignId)
    const alreadySubmitted = existingSubs.some((s) => s.creatorId === creatorId && s.videoId === videoId)
    if (alreadySubmitted) return apiError("Already submitted this video", 400)

    const submission = await createSubmission({
      campaignId,
      creatorId,
      videoId,
    })

    return NextResponse.json({ success: true, submission })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/submit" })
    return apiError("Submission failed", 500)
  }
}
