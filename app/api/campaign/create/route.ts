import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { createCampaign } from "@/lib/campaignStore"
import type { TalentCategory } from "@/lib/types"
import { requireAuthContext, requireRoles } from "@/lib/auth/authContext"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { campaignCreateSchema } from "@/lib/schemas/campaignMutations"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthContext(request)
    if (auth instanceof Response) return auth
    const forbidden = requireRoles(auth, ["admin", "creator"])
    if (forbidden) return forbidden

    const parsed = await parseJsonBody(request, campaignCreateSchema)
    if (!parsed.ok) return parsed.response

    const body = parsed.data
    const deadline = body.deadline
      ? new Date(body.deadline).toISOString()
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

    if (body.budget < body.rewardPerCreator * body.totalSlots) {
      return apiError("Budget must cover rewards for all slots", 400)
    }

    const campaign = await createCampaign({
      brandName: body.brandName,
      title: body.title,
      description: body.description,
      category: body.category as TalentCategory,
      budget: body.budget,
      rewardPerCreator: body.rewardPerCreator,
      totalSlots: body.totalSlots,
      requirements: body.requirements,
      mediaAssets: [],
      deadline,
      ownerUserId: auth.userId,
    })

    return NextResponse.json({ success: true, campaign })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/create" })
    return apiError("Campaign creation failed", 500)
  }
}
