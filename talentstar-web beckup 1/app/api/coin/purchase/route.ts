import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { addCoins } from "@/lib/wallet"
import { getPackageById } from "@/lib/coinPackages"
import { createTransaction } from "@/lib/db"
import { invalidateWalletCache } from "@/lib/walletCache"
import { recordPurchaseLedger } from "@/lib/financialLedger"
import { coinPurchaseSchema } from "@/lib/schemas/authSession"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"
import { consumeWalletRate } from "@/lib/rateLimit"
import { jsonError } from "@/lib/errorHandler"
import { zodErrorMessage } from "@/lib/zodErrorMessage"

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

    const parsed = coinPurchaseSchema.safeParse(body)
    if (!parsed.success) {
      const msg = zodErrorMessage(parsed.error)
      return jsonError(msg, 400, "VALIDATION")
    }

    const { packageId, idempotencyKey } = parsed.data
    if (idempotencyKey) {
      const hit = getIdempotentResponse(userId, idempotencyKey)
      if (hit) {
        return new NextResponse(hit.body, {
          status: hit.status,
          headers: { "Content-Type": "application/json" },
        })
      }
    }

    const pkg = getPackageById(packageId)
    if (!pkg) {
      return apiError("Invalid package", 400)
    }

    const coins = pkg.coins
    const balance = await addCoins(userId, coins)
    invalidateWalletCache(userId)
    await createTransaction({
      fromUserId: "system",
      toUserId: userId,
      videoId: null,
      amount: coins,
      type: "purchase",
      createdAt: new Date().toISOString(),
      creditBucket: "main",
    })

    await recordPurchaseLedger(userId, coins).catch(() => {})

    const payload = {
      success: true,
      balance,
      coins,
      packageId: pkg.id,
      priceUsd: pkg.priceUsd,
    }

    if (idempotencyKey) {
      setIdempotentResponse(userId, idempotencyKey, 200, payload)
    }

    return NextResponse.json(payload)
  } catch (e) {
    logApiError(e, { route: "/api/coin/purchase" })
    return apiError("Purchase failed", 500)
  }
}
