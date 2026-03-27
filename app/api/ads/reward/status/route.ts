import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { countRewardAdsToday } from "@/lib/db"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

const DAILY_LIMIT = 5

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const count = await countRewardAdsToday(userId)
    const remaining = Math.max(0, DAILY_LIMIT - count)

    return NextResponse.json({ remaining, limit: DAILY_LIMIT })
  } catch (e) {
    logApiError(e, { route: "/api/ads/reward/status" })
    return apiError("Status fetch failed", 500)
  }
}
