import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import {
  getApplicationByCampaignAndCreator,
  updateApplicationByCampaignCreator,
} from "@/lib/campaignStore"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { campaignId?: string; creatorId?: string }
    const campaignId = String(body.campaignId ?? "").trim()
    const creatorId = String(body.creatorId ?? "").trim()

    if (!campaignId) return apiError("campaignId is required", 400)
    if (!creatorId) return apiError("creatorId is required", 400)

    const application = await getApplicationByCampaignAndCreator(campaignId, creatorId)
    if (!application) return apiError("Application not found", 404)
    if (application.status !== "pending") return apiError("Application already processed", 400)

    await updateApplicationByCampaignCreator(campaignId, creatorId, { status: "rejected" })

    return NextResponse.json({ success: true })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/reject" })
    return apiError("Reject failed", 500)
  }
}
