import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { addCoins } from "@/lib/wallet"
import { createTransaction, countRewardAdsToday } from "@/lib/db"
import { invalidateWalletCache } from "@/lib/walletCache"
import { getActiveAds } from "@/lib/ads"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

const REWARD_COINS = 300
const DAILY_LIMIT = 5

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { adId?: string; idempotencyKey?: string }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const adId = String(body.adId ?? "").trim()
    const idempotencyKey = String(body.idempotencyKey ?? "").trim()
    if (!adId) return apiError("adId is required", 400)
    if (!idempotencyKey) return apiError("idempotencyKey is required", 400)

    const hit = getIdempotentResponse(userId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }

    const count = await countRewardAdsToday(userId)
    if (count >= DAILY_LIMIT) {
      return NextResponse.json(
        { success: false, error: "Daily limit reached (5 ads per day)" },
        { status: 429 },
      )
    }

    const ads = await getActiveAds()
    const ad = ads.find((a) => a.id === adId)
    if (!ad) return apiError("Invalid ad", 400)

    const balance = await addCoins(userId, REWARD_COINS)
    invalidateWalletCache(userId)
    await createTransaction({
      fromUserId: "system",
      toUserId: userId,
      videoId: null,
      amount: REWARD_COINS,
      type: "reward_ad",
      createdAt: new Date().toISOString(),
      creditBucket: "main",
    })

    const payload = {
      success: true,
      balance,
      coins: REWARD_COINS,
      remaining: DAILY_LIMIT - count - 1,
    }

    setIdempotentResponse(userId, idempotencyKey, 200, payload)
    return NextResponse.json(payload)
  } catch (e) {
    logApiError(e, { route: "/api/ads/reward" })
    return apiError("Reward failed", 500)
  }
}
