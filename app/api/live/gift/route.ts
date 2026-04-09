import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { logInfo } from "@/lib/logger"
import { requireLiveId } from "@/lib/validate"
import { getSession } from "@/lib/liveStore"
import { getGiftById, addGiftEvent } from "@/lib/liveGiftStore"
import { canSendGift, recordGiftSent } from "@/lib/liveGiftRateLimiter"
import { distributeWithRevenueSplit } from "@/lib/wallet"
import { getReferrer } from "@/lib/referralStore"
import { invalidateWalletCache } from "@/lib/walletCache"
import { creators } from "@/data/videos"
import { broadcastLiveEvent } from "@/lib/liveWsServer"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      creatorId?: string
      giftId?: string
      liveId?: unknown
      idempotencyKey?: string
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    if (process.env.NODE_ENV === "development") {
      console.log("[api/live/gift] session userId:", userId)
    }

    const idempotencyKey = String(body.idempotencyKey ?? "").trim()
    if (!idempotencyKey) return NextResponse.json({ error: "idempotencyKey is required" }, { status: 400 })

    const hit = getIdempotentResponse(userId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }
    const liveId = requireLiveId(body.liveId)
    const creatorId = String(body.creatorId ?? "").trim()
    const giftId = String(body.giftId ?? "").trim()

    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })
    if (!creatorId) return NextResponse.json({ error: "creatorId is required" }, { status: 400 })
    if (!giftId) return NextResponse.json({ error: "giftId is required" }, { status: 400 })
    logInfo("live gift", { category: "api", route: "/api/live/gift", userId, liveId, giftId })

    const rate = canSendGift(userId)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Please wait before sending another gift", retryAfterMs: rate.retryAfterMs },
        { status: 429 },
      )
    }

    const session = await getSession(liveId)
    if (!session) return NextResponse.json({ error: "Live session not found" }, { status: 404 })
    if (!session.isLive) return NextResponse.json({ error: "Live has ended" }, { status: 400 })
    if (session.creatorId !== creatorId) return NextResponse.json({ error: "Creator mismatch" }, { status: 400 })

    const gift = await getGiftById(giftId)
    if (!gift) return NextResponse.json({ error: "Invalid gift" }, { status: 400 })

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator || creator.id === "upload") return NextResponse.json({ error: "Creator not found" }, { status: 404 })

    const res = await distributeWithRevenueSplit(userId, creatorId, gift.coins, {
      type: "gift",
      videoId: null,
    })

    invalidateWalletCache(userId)
    invalidateWalletCache(creatorId)
    if (res.split.referrerAmount > 0) {
      const referrerId = await getReferrer(userId)
      if (referrerId) invalidateWalletCache(referrerId)
    }

    recordGiftSent(userId)
    const evt = await addGiftEvent(liveId, userId, giftId, gift.coins)

    broadcastLiveEvent(liveId, {
      type: "gift",
      event: evt,
      gift: { id: gift.id, name: gift.name, emoji: gift.emoji, coins: gift.coins },
      fromUserId: userId,
    })

    const payload = {
      success: true,
      gift: { id: gift.id, name: gift.name, emoji: gift.emoji, coins: gift.coins },
      event: evt,
    }

    setIdempotentResponse(userId, idempotencyKey, 200, payload)
    return NextResponse.json(payload)
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "INSUFFICIENT_BALANCE") {
        return NextResponse.json({ error: "Not enough coins" }, { status: 402 })
      }
      if (e.message === "SELF_TRANSFER") {
        return NextResponse.json({ error: "Cannot gift yourself" }, { status: 400 })
      }
    }
    logApiError(e, { route: "/api/live/gift" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
