import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getTotalTipsToCreator, getFanBadgeTier } from "@/lib/tipTriggersStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const creatorId = searchParams.get("creatorId")?.trim()
    if (!creatorId) return apiError("creatorId is required", 400)

    const totalCoins = await getTotalTipsToCreator(userId, creatorId)
    const tier = getFanBadgeTier(totalCoins)

    return NextResponse.json({ totalCoins, tier })
  } catch (e) {
    logApiError(e, { route: "/api/tip/badge" })
    return apiError("Badge fetch failed", 500)
  }
}
