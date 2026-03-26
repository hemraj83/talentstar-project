import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { releaseLockedFunds } from "@/lib/releaseLockedFunds"
import { getBalance, getWalletBalances } from "@/lib/wallet"
import { getCachedWallet, invalidateWalletCache, setCachedWallet } from "@/lib/walletCache"
import { consumeWalletRate } from "@/lib/rateLimit"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const rl = consumeWalletRate(userId)
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many wallet requests", code: "RATE_LIMIT" },
        { status: 429, headers: { "Retry-After": String(Math.ceil((rl.retryAfterMs ?? 1000) / 1000)) } },
      )
    }

    const released = await releaseLockedFunds({ userId })
    if (released.usersAffected.length > 0) {
      for (const id of released.usersAffected) {
        invalidateWalletCache(id)
      }
    }

    const cached = getCachedWallet(userId)
    if (cached) {
      return NextResponse.json({
        success: true,
        balance: cached.balance,
        balances: cached.balances,
      })
    }

    const [balance, balances] = await Promise.all([
      getBalance(userId),
      getWalletBalances(userId),
    ])
    setCachedWallet(userId, { balance, balances })

    return NextResponse.json({ success: true, balance, balances })
  } catch (e) {
    logApiError(e, { route: "/api/wallet" })
    return apiError("Wallet fetch failed", 500)
  }
}
