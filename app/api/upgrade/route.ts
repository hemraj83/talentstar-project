import { NextResponse } from "next/server"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { addCoins } from "@/lib/wallet"
import { createTransaction } from "@/lib/db"
import { upgradeUser } from "@/lib/userProfileStore"
import { invalidateWalletCache } from "@/lib/walletCache"
import { recordPurchaseLedger } from "@/lib/financialLedger"
import { upgradePlanSchema } from "@/lib/schemas/authSession"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"
import { consumeWalletRate } from "@/lib/rateLimit"
import { jsonError, jsonInternalError } from "@/lib/errorHandler"
import { zodErrorMessage } from "@/lib/zodErrorMessage"

const PRO_COINS = 1500
const ELITE_COINS = 5000

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const rl = consumeWalletRate(userId)
    if (!rl.allowed) {
      return jsonError("Too many wallet operations", 429, "RATE_LIMIT")
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return jsonError("Invalid JSON body", 400, "VALIDATION")
    }

    const parsed = upgradePlanSchema.safeParse(body)
    if (!parsed.success) {
      const msg = zodErrorMessage(parsed.error)
      return jsonError(msg, 400, "VALIDATION")
    }

    const { plan, idempotencyKey } = parsed.data
    if (idempotencyKey) {
      const hit = getIdempotentResponse(userId, idempotencyKey)
      if (hit) {
        return new NextResponse(hit.body, {
          status: hit.status,
          headers: { "Content-Type": "application/json" },
        })
      }
    }

    const coins = plan === "elite" ? ELITE_COINS : PRO_COINS

    const balance = await addCoins(userId, coins)
    await upgradeUser(userId, plan)

    await createTransaction({
      fromUserId: "system",
      toUserId: userId,
      videoId: null,
      amount: coins,
      type: "plan_purchase",
      createdAt: new Date().toISOString(),
      creditBucket: "main",
    })

    invalidateWalletCache(userId)

    await recordPurchaseLedger(userId, coins).catch(() => {})

    const payload = {
      success: true,
      balance,
      coins,
      userType: plan,
      isPremium: plan === "elite",
    }
    if (idempotencyKey) {
      setIdempotentResponse(userId, idempotencyKey, 200, payload)
    }
    return NextResponse.json(payload)
  } catch (e) {
    return jsonInternalError(e, { route: "/api/upgrade" })
  }
}
