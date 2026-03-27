import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getCampaign } from "@/lib/campaignStore"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const campaign = await getCampaign(id)
    if (!campaign) return apiError("Campaign not found", 404)
    return NextResponse.json({ campaign })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/[id]" })
    return apiError("Campaign fetch failed", 500)
  }
}
