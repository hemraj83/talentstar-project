import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getApplicationsByCreator } from "@/lib/campaignStore"
import { getCampaign } from "@/lib/campaignStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const applications = await getApplicationsByCreator(userId)
    const enriched = await Promise.all(
      applications.map(async (a) => {
        const campaign = await getCampaign(a.campaignId)
        return {
          ...a,
          campaignTitle: campaign?.title,
          campaignBrand: campaign?.brandName,
          campaignCategory: campaign?.category,
          rewardPerCreator: campaign?.rewardPerCreator,
        }
      }),
    )
    return NextResponse.json({ applications: enriched })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/my-applications" })
    return apiError("Applications fetch failed", 500)
  }
}
