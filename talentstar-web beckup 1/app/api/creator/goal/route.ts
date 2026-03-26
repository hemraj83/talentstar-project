import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getCreatorGoal, setCreatorGoal } from "@/lib/creatorGoalsStore"
import { creators } from "@/data/videos"
import { formatCoinsAsCurrency } from "@/lib/currency"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const creatorId = searchParams.get("creatorId")?.trim()
    if (!creatorId) return apiError("creatorId is required", 400)

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator) return apiError("Creator not found", 404)

    const goal = await getCreatorGoal(creatorId)
    if (!goal) return NextResponse.json({ goal: null })

    const [goalInrApprox, currentInrApprox] = await Promise.all([
      formatCoinsAsCurrency(goal.goalAmount, "INR"),
      formatCoinsAsCurrency(goal.currentAmount, "INR"),
    ])

    return NextResponse.json({
      goal: {
        ...goal,
        goalInrApprox,
        currentInrApprox,
      },
    })
  } catch (e) {
    logApiError(e, { route: "/api/creator/goal" })
    return apiError("Goal fetch failed", 500)
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      creatorId?: string
      goalAmount?: number
      goalTitle?: string
    }
    const creatorId = String(body.creatorId ?? "").trim()
    const goalAmount = Math.max(0, Math.floor(Number(body.goalAmount) || 0))
    const goalTitle = String(body.goalTitle ?? "").trim().slice(0, 100)

    if (!creatorId) return apiError("creatorId is required", 400)
    if (!goalTitle) return apiError("goalTitle is required", 400)

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator) return apiError("Creator not found", 404)

    const goal = await setCreatorGoal(creatorId, goalAmount, goalTitle)
    return NextResponse.json({ goal })
  } catch (e) {
    logApiError(e, { route: "/api/creator/goal" })
    return apiError("Goal save failed", 500)
  }
}
