import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import {
  getCampaign,
  getApplicationByCampaignAndCreator,
  updateApplicationByCampaignCreator,
  updateCampaign,
} from "@/lib/campaignStore"
import { createNotification } from "@/lib/notificationStore"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { campaignId?: string; creatorId?: string }
    const campaignId = String(body.campaignId ?? "").trim()
    const creatorId = String(body.creatorId ?? "").trim()

    if (!campaignId) return apiError("campaignId is required", 400)
    if (!creatorId) return apiError("creatorId is required", 400)

    const campaign = await getCampaign(campaignId)
    if (!campaign) return apiError("Campaign not found", 404)
    if (campaign.filledSlots >= campaign.totalSlots) return apiError("No slots remaining", 400)

    const application = await getApplicationByCampaignAndCreator(campaignId, creatorId)
    if (!application) return apiError("Application not found", 404)
    if (application.status !== "pending") return apiError("Application already processed", 400)

    await updateApplicationByCampaignCreator(campaignId, creatorId, { status: "approved" })
    await updateCampaign(campaignId, { filledSlots: campaign.filledSlots + 1 })

    if (campaign.filledSlots + 1 >= campaign.totalSlots) {
      await updateCampaign(campaignId, { status: "closed" })
    }

    await createNotification({
      userId: creatorId,
      type: "campaign_approved",
      actorId: campaignId,
      videoId: null,
    })

    return NextResponse.json({ success: true })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/approve" })
    return apiError("Approval failed", 500)
  }
}
