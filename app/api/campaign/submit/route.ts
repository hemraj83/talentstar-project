import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import {
  getCampaign,
  getApplicationByCampaignAndCreator,
  getSubmissionsByCampaign,
  createSubmission,
} from "@/lib/campaignStore"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { campaignSubmitSchema } from "@/lib/schemas/campaignMutations"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const creatorId = auth.userId

    const parsed = await parseJsonBody(request, campaignSubmitSchema)
    if (!parsed.ok) return parsed.response

    const { campaignId, videoId } = parsed.data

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
