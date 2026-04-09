import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { logInfo } from "@/lib/logger"
import { requireLiveId } from "@/lib/validate"
import { getSession, addTeamSupportCoins } from "@/lib/liveStore"
import { distributeWithRevenueSplit } from "@/lib/wallet"
import { getReferrer } from "@/lib/referralStore"
import { invalidateWalletCache } from "@/lib/walletCache"
import { consumeCoinActionRate } from "@/lib/coinRateLimiter"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

const MIN_TEAM_TIP = 50

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const liveId = requireLiveId(id)
    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })

    const body = (await request.json().catch(() => ({}))) as {
      side?: string
      amount?: number
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    if (process.env.NODE_ENV === "development") {
      console.log("[api/live/team-tip] session userId:", userId)
    }
    logInfo("live team-tip", { category: "api", route: "/api/live/[id]/team-tip", userId, liveId })
    const side = String(body.side ?? "").toLowerCase() === "away" ? "away" : "home"
    const amount = Math.floor(Number(body.amount) || 0)
    if (amount < MIN_TEAM_TIP) {
      return NextResponse.json({ error: `Minimum team tip is ${MIN_TEAM_TIP} coins` }, { status: 400 })
    }

    const rate = await consumeCoinActionRate(userId)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limited", retryAfterSeconds: rate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const session = await getSession(liveId)
    if (!session) return NextResponse.json({ error: "Live session not found" }, { status: 404 })
    if (!session.isLive) return NextResponse.json({ error: "Live has ended" }, { status: 400 })
    if (!session.sportsMatch) {
      return NextResponse.json({ error: "Team tips are only available on sports broadcasts" }, { status: 400 })
    }

    const res = await distributeWithRevenueSplit(userId, session.creatorId, amount, {
      type: "gift",
      videoId: null,
    })

    invalidateWalletCache(userId)
    invalidateWalletCache(session.creatorId)
    if (res.split.referrerAmount > 0) {
      const referrerId = await getReferrer(userId)
      if (referrerId) invalidateWalletCache(referrerId)
    }

    const added = await addTeamSupportCoins(liveId, side, amount)
    if (!added.ok) {
      return NextResponse.json({ error: added.error }, { status: 500 })
    }

    const sm = added.session.sportsMatch!

    return NextResponse.json({
      success: true,
      newBalance: res.newBalance,
      side,
      amount,
      homeSupportCoins: sm.homeSupportCoins,
      awaySupportCoins: sm.awaySupportCoins,
      split: res.split,
    })
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "INSUFFICIENT_BALANCE") {
        return NextResponse.json({ error: "Not enough coins" }, { status: 402 })
      }
      if (e.message === "SELF_TRANSFER") {
        return NextResponse.json({ error: "Cannot tip your own broadcast wallet this way" }, { status: 400 })
      }
    }
    logApiError(e, { route: "/api/live/[id]/team-tip" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
