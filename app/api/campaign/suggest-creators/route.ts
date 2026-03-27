import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getCampaign } from "@/lib/campaignStore"
import { matchCreatorsForCampaign } from "@/lib/brandMatching"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const campaignId = searchParams.get("campaignId")?.trim()

    if (!campaignId) return apiError("campaignId is required", 400)

    const campaign = await getCampaign(campaignId)
    if (!campaign) return apiError("Campaign not found", 404)

    const creators = await matchCreatorsForCampaign(campaignId, campaign.category)

    return NextResponse.json({ creators })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/suggest-creators" })
    return apiError("Suggest creators failed", 500)
  }
}
