import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { applySupport } from "@/lib/battleStore"
import { notifyBattleChange } from "@/lib/wsServer"
import { consumeCoinActionRate } from "@/lib/coinRateLimiter"
import { invalidateWalletCache } from "@/lib/walletCache"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = (await request.json().catch(() => ({}))) as {
      side?: string
      coins?: number
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const side = String(body.side ?? "").toLowerCase() === "b" ? "b" : "a"
    const coins = Math.floor(Number(body.coins) || 0)
    if (coins < 1) return NextResponse.json({ error: "Invalid coins" }, { status: 400 })

    const rate = await consumeCoinActionRate(userId)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limited", retryAfterSeconds: rate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const res = await applySupport(id, userId, side, coins)
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 })

    invalidateWalletCache(userId)
    notifyBattleChange(id)
    return NextResponse.json({ success: true, battle: res.battle })
  } catch (e) {
    logApiError(e, { route: "/api/battles/[id]/support" })
    return NextResponse.json({ error: "Failed" }, { status: 500 })
  }
}
