import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import {
  getCampaign,
  getApplicationByCampaignAndCreator,
  updateApplicationByCampaignCreator,
  updateCampaign,
} from "@/lib/campaignStore"
import { createNotification } from "@/lib/notificationStore"
import { requireAuthContext } from "@/lib/auth/authContext"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { campaignApproveSchema } from "@/lib/schemas/campaignMutations"
import { canManageCampaign } from "@/lib/campaignOwnership"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthContext(request)
    if (auth instanceof Response) return auth

    const parsed = await parseJsonBody(request, campaignApproveSchema)
    if (!parsed.ok) return parsed.response

    const { campaignId, creatorId } = parsed.data

    const campaign = await getCampaign(campaignId)
    if (!campaign) return apiError("Campaign not found", 404)
    if (!canManageCampaign(campaign, auth)) return apiError("Forbidden", 403)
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
