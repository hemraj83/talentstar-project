import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators } from "@/data/videos"
import { getTransactionsToUser } from "@/lib/db"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const creator = creators.find((c) => c.id === userId)
    if (!creator) return apiError("Creator not found", 404)

    const transactions = await getTransactionsToUser(userId)
    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()

    let totalCoins = 0
    let todayCoins = 0
    let tips = 0
    let unlocks = 0
    let commentEarnings = 0
    let dmEarnings = 0
    let support = 0
    let brandDeals = 0

    for (const t of transactions) {
      totalCoins += t.amount
      if (t.createdAt >= todayStart) todayCoins += t.amount
      switch (t.type) {
        case "tip":
          tips += t.amount
          break
        case "unlock":
          unlocks += t.amount
          break
        case "comment_unlock":
          commentEarnings += t.amount
          break
        case "dm_unlock":
          dmEarnings += t.amount
          break
        case "support":
          support += t.amount
          break
        case "brand_deal":
          brandDeals += t.amount
          break
      }
    }

    return NextResponse.json({
      totalCoins,
      todayCoins,
      tips,
      unlocks,
      commentEarnings,
      dmEarnings,
      support,
      brandDeals,
    })
  } catch (e) {
    logApiError(e, { route: "/api/creator/earnings" })
    return apiError("Earnings fetch failed", 500)
  }
}
