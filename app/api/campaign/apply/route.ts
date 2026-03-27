import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import {
  getCampaign,
  getApplicationByCampaignAndCreator,
  createApplication,
} from "@/lib/campaignStore"
import { canApply, recordApplication } from "@/lib/campaignApplicationLimiter"
import { creators } from "@/data/videos"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const body = (await request.json()) as { campaignId?: string; message?: string }
    const campaignId = String(body.campaignId ?? "").trim()
    const message = String(body.message ?? "").trim().slice(0, 500)

    if (!campaignId) return apiError("campaignId is required", 400)

    const creator = creators.find((c) => c.id === userId)
    if (!creator || creator.id === "upload") return apiError("Only creators can apply", 403)

    const campaign = await getCampaign(campaignId)
    if (!campaign) return apiError("Campaign not found", 404)
    if (campaign.status !== "open") return apiError("Campaign is not open for applications", 400)
    if (campaign.filledSlots >= campaign.totalSlots) return apiError("No slots remaining", 400)

    const existing = await getApplicationByCampaignAndCreator(campaignId, userId)
    if (existing) return apiError("Already applied to this campaign", 400)

    const { allowed, remaining } = await canApply(userId)
    if (!allowed) return apiError("Daily application limit reached (max 10)", 429)

    const application = await createApplication({
      campaignId,
      creatorId: userId,
      message,
    })
    await recordApplication(userId)

    return NextResponse.json({ success: true, application, remaining })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/apply" })
    return apiError("Application failed", 500)
  }
}
