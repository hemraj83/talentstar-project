import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { createCampaign } from "@/lib/campaignStore"
import type { TalentCategory } from "@/lib/types"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      brandName?: string
      title?: string
      description?: string
      category?: string
      budget?: number
      rewardPerCreator?: number
      totalSlots?: number
      requirements?: string[]
      deadline?: string
    }

    const brandName = String(body.brandName ?? "").trim().slice(0, 128)
    const title = String(body.title ?? "").trim().slice(0, 256)
    const description = String(body.description ?? "").trim().slice(0, 2000)
    const category = (body.category ?? "unique") as TalentCategory
    const budget = typeof body.budget === "number" ? Math.max(0, body.budget) : 0
    const rewardPerCreator = typeof body.rewardPerCreator === "number" ? Math.max(0, body.rewardPerCreator) : 0
    const totalSlots = typeof body.totalSlots === "number" ? Math.max(1, Math.min(100, body.totalSlots)) : 1
    const requirements = Array.isArray(body.requirements) ? body.requirements.map(String).slice(0, 20) : []
    const deadline = body.deadline ? new Date(body.deadline).toISOString() : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

    if (!brandName) return apiError("brandName is required", 400)
    if (!title) return apiError("title is required", 400)
    if (budget < rewardPerCreator * totalSlots) return apiError("Budget must cover rewards for all slots", 400)

    const campaign = await createCampaign({
      brandName,
      title,
      description,
      category,
      budget,
      rewardPerCreator,
      totalSlots,
      requirements,
      mediaAssets: [],
      deadline,
    })

    return NextResponse.json({ success: true, campaign })
  } catch (e) {
    logApiError(e, { route: "/api/campaign/create" })
    return apiError("Campaign creation failed", 500)
  }
}
