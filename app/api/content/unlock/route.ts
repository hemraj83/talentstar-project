import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { distributeWithRevenueSplit } from "@/lib/wallet"
import { consumeCoinActionRate } from "@/lib/coinRateLimiter"
import { invalidateWalletCache } from "@/lib/walletCache"
import { notifyUnlock } from "@/lib/notificationTriggers"
import { hasUserUnlockedVideo, setUserUnlockedVideo } from "@/lib/contentUnlockStore"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { getAllVideos } from "@/lib/recommendation"
import { canCreatorMonetize } from "@/lib/trustScoreStore"
import {
  createGuardianAlert,
  isEarningsLockedByGuardian,
  logGuardianActivity,
} from "@/lib/guardianControlStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { videoId?: string; idempotencyKey?: string }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth

    const userId = auth.userId
    const videoId = String(body.videoId ?? "").trim().slice(0, 128)
    const idempotencyKey = String(body.idempotencyKey ?? "").trim()
    if (!idempotencyKey) return apiError("idempotencyKey is required", 400)

    const hit = getIdempotentResponse(userId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }

    if (!videoId) return apiError("videoId is required")

    const video = await getVideoByIdOrUpload(videoId)
    if (!video) return apiError("Video not found", 404)
    if (!video.isLocked || !video.unlockPrice || video.unlockPrice <= 0) {
      return apiError("Video is not locked", 400)
    }
    if (video.creatorId === "upload") return apiError("Cannot unlock upload videos", 400)
    if (await isEarningsLockedByGuardian(video.creatorId)) {
      await createGuardianAlert({
        childId: video.creatorId,
        type: "earnings_locked_action",
        severity: "medium",
        message: "Locked-content purchase blocked due to parent earnings lock.",
      }).catch(() => {})
      return NextResponse.json(
        { error: "Guardian earnings lock is active for this creator.", code: "GUARDIAN_EARNINGS_LOCK" },
        { status: 403 },
      )
    }

    const allVideos = await getAllVideos()
    if (!(await canCreatorMonetize(video.creatorId, allVideos))) {
      return NextResponse.json(
        {
          error: "This creator has not unlocked monetization yet (Trust Score threshold).",
          code: "TRUST_MONETIZATION_LOCKED",
        },
        { status: 403 },
      )
    }

    const alreadyUnlocked = await hasUserUnlockedVideo(userId, videoId)
    if (alreadyUnlocked) {
      return NextResponse.json({ success: true, alreadyUnlocked: true })
    }

    const rate = await consumeCoinActionRate(userId)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limited", retryAfterSeconds: rate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const amount = video.unlockPrice
    const res = await distributeWithRevenueSplit(userId, video.creatorId, amount, {
      type: "unlock",
      videoId,
    })
    await setUserUnlockedVideo(userId, videoId)
    invalidateWalletCache(userId)
    invalidateWalletCache(video.creatorId)
    notifyUnlock({
      creatorId: video.creatorId,
      unlockerUserId: userId,
      videoId,
    }).catch(() => {})
    logGuardianActivity({
      userId: video.creatorId,
      type: "content_unlock_received",
      severity: "low",
      detail: `${amount}`,
    }).catch(() => {})

    const payload = {
      success: res.success,
      newBalance: res.newBalance,
      amount,
    }

    setIdempotentResponse(userId, idempotencyKey, 200, payload)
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
      if (e.message === "INVALID_AMOUNT") {
        return apiError("Invalid amount", 400)
      }
    }
    logApiError(e, { route: "/api/content/unlock" })
    return apiError("Unlock failed", 500)
  }
}

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { searchParams } = new URL(request.url)
    const userId = auth.userId
    const videoId = String(searchParams.get("videoId") ?? "").trim().slice(0, 128)

    if (!userId || !videoId) {
      return NextResponse.json({ unlocked: false })
    }

    const unlocked = await hasUserUnlockedVideo(userId, videoId)
    return NextResponse.json({ unlocked })
  } catch (e) {
    logApiError(e, { route: "/api/content/unlock" })
    return NextResponse.json({ unlocked: false })
  }
}
