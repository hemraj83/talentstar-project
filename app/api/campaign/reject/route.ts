import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import {
  getApplicationByCampaignAndCreator,
  getCampaign,
  updateApplicationByCampaignCreator,
} from "@/lib/campaignStore"
import { requireAuthContext } from "@/lib/auth/authContext"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { campaignRejectSchema } from "@/lib/schemas/campaignMutations"
import { canManageCampaign } from "@/lib/campaignOwnership"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthContext(request)
    if (auth instanceof Response) return auth

    const parsed = await parseJsonBody(request, campaignRejectSchema)
    if (!parsed.ok) return parsed.response

    const { campaignId, creatorId } = parsed.data

    const campaign = await getCampaign(campaignId)
    if (!campaign) return apiError("Campaign not found", 404)
    if (!canManageCampaign(campaign, auth)) return apiError("Forbidden", 403)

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
