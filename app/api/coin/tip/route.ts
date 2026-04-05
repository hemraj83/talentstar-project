// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { handleTip } from "@/lib/tip"
import { recordTip } from "@/lib/tipTriggersStore"
import { addCoins, PLATFORM_USER_ID } from "@/lib/wallet"
import { createTransaction } from "@/lib/transactions"
import { addGoalFunding } from "@/lib/creatorGoalsStore"
import { consumeCoinActionRate } from "@/lib/coinRateLimiter"
import { invalidateWalletCache } from "@/lib/walletCache"
import { creators } from "@/data/videos"
import { notifyTip } from "@/lib/notificationTriggers"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { getTotalTipsSentByUser } from "@/lib/tipTriggersStore"
import { getAllVideos } from "@/lib/recommendation"
import { canCreatorMonetize } from "@/lib/trustScoreStore"
import {
  createGuardianAlert,
  isEarningsLockedByGuardian,
  logGuardianActivity,
} from "@/lib/guardianControlStore"
import { recordProfileTip } from "@/lib/userProfile"
import { coinTipSchema } from "@/lib/schemas/authSession"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"
import { jsonError } from "@/lib/errorHandler"
import { zodErrorMessage } from "@/lib/zodErrorMessage"
import { isFirebaseAuthEnabled } from "@/lib/auth/firebaseEnabled"
import { incrementUserCoins } from "@/lib/wallet.server"
import { MIN_TIP_COINS } from "@/lib/tipGifts"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return jsonError("Invalid JSON body", 400, "VALIDATION")
    }

    const parsed = coinTipSchema.safeParse(body)
    if (!parsed.success) {
      const msg = zodErrorMessage(parsed.error)
      return jsonError(msg, 400, "VALIDATION")
    }

    const { toUserId, videoId, amount, idempotencyKey, giftId } = parsed.data

    if (amount < MIN_TIP_COINS) {
      return apiError(`Minimum tip is ${MIN_TIP_COINS} coins`, 400)
    }

    if (idempotencyKey) {
      const hit = getIdempotentResponse(userId, idempotencyKey)
      if (hit) {
        return new NextResponse(hit.body, {
          status: hit.status,
          headers: { "Content-Type": "application/json" },
        })
      }
    }

    const rate = await consumeCoinActionRate(userId)
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Rate limited", retryAfterSeconds: rate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const creator = creators.find((c) => c.id === toUserId)
    if (!creator) return apiError("Creator not found", 404)
    if (creator.id === "upload") return apiError("Cannot tip upload account", 400)
    if (await isEarningsLockedByGuardian(toUserId)) {
      await createGuardianAlert({
        childId: toUserId,
        type: "earnings_locked_action",
        severity: "medium",
        message: "Tip blocked due to active parent earnings lock.",
      }).catch(() => {})
      return NextResponse.json(
        {
          success: false,
          error: "Guardian earnings lock is active for this creator.",
          code: "GUARDIAN_EARNINGS_LOCK",
        },
        { status: 403 },
      )
    }

    const allVideos = await getAllVideos()
    if (!(await canCreatorMonetize(toUserId, allVideos))) {
      return NextResponse.json(
        {
          success: false,
          error:
            "This creator has not unlocked monetization yet. Tips require Trust Score ≥ threshold (face verification, retention, engagement).",
          code: "TRUST_MONETIZATION_LOCKED",
        },
        { status: 403 },
      )
    }

    let tipVideo: Awaited<ReturnType<typeof getVideoByIdOrUpload>> = null
    const vid = videoId ?? null
    if (vid) {
      tipVideo = await getVideoByIdOrUpload(vid)
      if (!tipVideo) return apiError("Video not found", 404)
    }

    const totalTipsBefore = await getTotalTipsSentByUser(userId)
    const isFirstTip = totalTipsBefore === 0

    const res = await handleTip({
      viewerId: userId,
      creatorId: toUserId,
      amount,
      videoId: vid,
      idempotencyKey: idempotencyKey ?? "",
      giftId: giftId ?? null,
    })

    invalidateWalletCache(userId)
    invalidateWalletCache(toUserId)

    const streakMeta = await recordTip(userId, toUserId, amount, vid)
    addGoalFunding(toUserId, res.split.creator).catch(() => {})

    if (streakMeta.bonusCoins > 0) {
      if (isFirebaseAuthEnabled()) {
        await incrementUserCoins(userId, streakMeta.bonusCoins)
      } else {
        await addCoins(userId, streakMeta.bonusCoins, { bucket: "main" })
      }
      await createTransaction({
        fromUserId: PLATFORM_USER_ID,
        toUserId: userId,
        videoId: null,
        amount: streakMeta.bonusCoins,
        type: "tip_streak_bonus",
        createdAt: new Date().toISOString(),
        creditBucket: "main",
      })
      invalidateWalletCache(userId)
    }

    notifyTip({
      creatorId: toUserId,
      tipperUserId: userId,
      amount,
      videoId: vid,
    }).catch(() => {})
    logGuardianActivity({
      userId: toUserId,
      type: "tip_received",
      severity: "low",
      detail: `${amount}`,
    }).catch(() => {})

    if (tipVideo) void recordProfileTip(userId, tipVideo.category, amount)

    const payload = {
      success: true,
      newBalance: res.newBalance + (streakMeta.bonusCoins > 0 ? streakMeta.bonusCoins : 0),
      amount,
      isFirstTip,
      message: `You sent ⭐${amount.toLocaleString()} love`,
      tipStreak: streakMeta.streak,
      streakBonusCoins: streakMeta.bonusCoins,
      streakMilestone: streakMeta.milestoneReached,
    }

    if (idempotencyKey) {
      setIdempotentResponse(userId, idempotencyKey, 200, payload)
    }

    return NextResponse.json(payload)
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "INSUFFICIENT_BALANCE") {
        return NextResponse.json({ success: false, error: "Not enough coins" }, { status: 402 })
      }
      if (e.message === "SELF_TRANSFER") {
        return apiError("Cannot tip yourself", 400)
      }
      if (e.message === "INVALID_AMOUNT") {
        return apiError("Invalid amount", 400)
      }
    }
    logApiError(e, { route: "/api/coin/tip" })
    return apiError("Tip failed", 500)
  }
}
