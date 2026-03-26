import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { distributeWithRevenueSplit } from "@/lib/wallet"
import { consumeCoinActionRate } from "@/lib/coinRateLimiter"
import { invalidateWalletCache } from "@/lib/walletCache"
import { creators } from "@/data/videos"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

const SUPPORT_COINS = 100

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      toUserId?: string
      videoId?: string
      type?: "support" | "tip"
      amount?: number
      idempotencyKey?: string
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth

    const userId = auth.userId
    const idempotencyKey = String(body.idempotencyKey ?? "").trim()
    if (!idempotencyKey) return apiError("idempotencyKey is required", 400)

    const hit = getIdempotentResponse(userId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }
    const toUserId = String(body.toUserId ?? "").trim().slice(0, 128)
    const videoId = body.videoId ? String(body.videoId).trim().slice(0, 128) : null
    const type = body.type === "tip" ? "tip" : "support"

    if (!toUserId) return apiError("toUserId is required")

    const rate = await consumeCoinActionRate(userId)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limited", retryAfterSeconds: rate.retryAfterSeconds },
        { status: 429 },
      )
    }

    const amount = type === "support" ? SUPPORT_COINS : Math.floor(Number(body.amount) || 0)
    if (amount <= 0) return apiError("Invalid amount")

    if (type === "support") {
      const creator = creators.find((c) => c.id === toUserId)
      if (!creator) return apiError("Creator not found", 404)
      if (creator.id === "upload") return apiError("Cannot support upload account", 400)
    }

    if (videoId) {
      const video = await getVideoByIdOrUpload(videoId)
      if (!video) return apiError("Video not found", 404)
    }

    const res = await distributeWithRevenueSplit(userId, toUserId, amount, {
      type,
      videoId: videoId ?? null,
    })
    invalidateWalletCache(userId)
    invalidateWalletCache(toUserId)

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
          { error: "Insufficient balance" },
          { status: 402 },
        )
      }
      if (e.message === "SELF_TRANSFER") {
        return apiError("Cannot transfer to yourself", 400)
      }
      if (e.message === "INVALID_AMOUNT") {
        return apiError("Invalid amount", 400)
      }
    }
    logApiError(e, { route: "/api/coin/transfer" })
    return apiError("Transfer failed", 500)
  }
}
