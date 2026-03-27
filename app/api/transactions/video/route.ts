import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { getVideoTransactions } from "@/lib/db"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const videoId = String(searchParams.get("videoId") ?? "").trim().slice(0, 128)

    if (!videoId) return apiError("videoId is required")

    const transactions = await getVideoTransactions(videoId, { limit: 100 })
    const supportCount = transactions.filter((t) => t.type === "support").length
    const totalCoins = transactions
      .filter((t) => t.type === "support")
      .reduce((s, t) => s + t.amount, 0)

    return NextResponse.json({
      supportCount,
      totalCoins,
      transactions: transactions.slice(0, 20),
    })
  } catch (e) {
    logApiError(e, { route: "/api/transactions/video" })
    return apiError("Video transactions fetch failed", 500)
  }
}
