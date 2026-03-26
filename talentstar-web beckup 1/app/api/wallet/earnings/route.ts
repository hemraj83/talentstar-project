import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getTransactionsToUser } from "@/lib/db"
import { aggregateEarnings } from "@/lib/walletEarningsAnalytics"
import { getWalletBalances } from "@/lib/wallet"
import { consumeWalletRate } from "@/lib/rateLimit"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const rl = consumeWalletRate(userId)
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 })
    }

    const [txs, balances] = await Promise.all([getTransactionsToUser(userId), getWalletBalances(userId)])
    const analytics = aggregateEarnings(txs, userId)

    return NextResponse.json({
      success: true,
      balances,
      ...analytics,
    })
  } catch (e) {
    logApiError(e, { route: "/api/wallet/earnings" })
    return NextResponse.json({ error: "Failed to load earnings" }, { status: 500 })
  }
}
