import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getWeeklyLeaderboardForCreator, getIsoWeekKey } from "@/lib/tipTriggersStore"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const creatorId = searchParams.get("creatorId")?.trim()
    const limit = Math.min(25, Math.max(1, parseInt(searchParams.get("limit") ?? "10", 10)))

    if (!creatorId) return apiError("creatorId is required", 400)

    const leaderboard = await getWeeklyLeaderboardForCreator(creatorId, limit)

    return NextResponse.json({
      weekKey: getIsoWeekKey(),
      leaderboard,
    })
  } catch (e) {
    logApiError(e, { route: "/api/tip/weekly-leaderboard" })
    return apiError("Leaderboard fetch failed", 500)
  }
}
