import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { distributeWithRevenueSplit } from "@/lib/wallet"
import { consumeCoinActionRate } from "@/lib/coinRateLimiter"
import { consumeDMUnlockRate } from "@/lib/dmRateLimiter"
import { invalidateWalletCache } from "@/lib/walletCache"
import { creators } from "@/data/videos"
import { hasUnlockedDM, setUnlockedDM } from "@/lib/dmStore"
import { createNotification } from "@/lib/notificationStore"
import {
  createGuardianAlert,
  isEarningsLockedByGuardian,
  shouldBlockDMUnlockForGuardian,
} from "@/lib/guardianControlStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

const DM_UNLOCK_COINS = 500

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { toUserId?: string; idempotencyKey?: string }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth

    const fromUserId = auth.userId
    const idempotencyKey = String(body.idempotencyKey ?? "").trim()
    if (!idempotencyKey) return apiError("idempotencyKey is required", 400)

    const hit = getIdempotentResponse(fromUserId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }
    const toUserId = String(body.toUserId ?? "").trim().slice(0, 128)

    if (!toUserId) return apiError("toUserId is required")
    if (fromUserId === toUserId) return apiError("Cannot unlock chat with yourself", 400)

    const creator = creators.find((c) => c.id === toUserId)
    if (!creator) return apiError("Creator not found", 404)
    if (creator.id === "upload") return apiError("Cannot message upload account", 400)
    if (await isEarningsLockedByGuardian(toUserId)) {
      return apiError("Guardian earnings lock is active for this creator", 403)
    }
    if (await shouldBlockDMUnlockForGuardian(fromUserId, toUserId)) {
      await createGuardianAlert({
        childId: toUserId,
        type: "unsafe_interaction",
        severity: "high",
        message: "Paid DM unlock blocked by Guardian AI controls.",
      }).catch(() => {})
      return apiError("Guardian AI blocked this DM unlock for minor safety", 403)
    }

    const alreadyUnlocked = await hasUnlockedDM(fromUserId, toUserId)
    if (alreadyUnlocked) {
      return NextResponse.json({ success: true, alreadyUnlocked: true })
    }

    const coinRate = await consumeCoinActionRate(fromUserId)
    if (!coinRate.allowed) {
      return NextResponse.json(
        { error: "Rate limited", retryAfterSeconds: coinRate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const dmRate = await consumeDMUnlockRate(fromUserId)
    if (!dmRate.allowed) {
      return NextResponse.json(
        { error: "Too many DM unlocks", retryAfterSeconds: dmRate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const res = await distributeWithRevenueSplit(fromUserId, toUserId, DM_UNLOCK_COINS, {
      type: "dm_unlock",
      videoId: null,
    })
    await setUnlockedDM(fromUserId, toUserId)
    invalidateWalletCache(fromUserId)
    invalidateWalletCache(toUserId)

    createNotification({
      userId: toUserId,
      type: "dm_unlock",
      actorId: fromUserId,
      videoId: null,
    }).catch(() => {})

    const payload = {
      success: res.success,
      newBalance: res.newBalance,
      amount: DM_UNLOCK_COINS,
    }

    setIdempotentResponse(fromUserId, idempotencyKey, 200, payload)
    return NextResponse.json(payload)
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "INSUFFICIENT_BALANCE") {
        return NextResponse.json(
          { error: "Not enough coins" },
          { status: 402 },
        )
      }
      if (e.message === "SELF_TRANSFER") {
        return apiError("Invalid unlock", 400)
      }
    }
    logApiError(e, { route: "/api/dm/unlock" })
    return apiError("DM unlock failed", 500)
  }
}
