import { NextResponse } from "next/server"
import { jsonError } from "@/lib/errorHandler"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { logApiError } from "@/lib/api"
import { createTransaction } from "@/lib/db"
import { addCoins } from "@/lib/wallet"
import { invalidateWalletCache } from "@/lib/walletCache"
import { getPackageById } from "@/lib/coinPackages"
import { verifyRazorpaySignature } from "@/lib/razorpayServer"
import { takePendingOrder } from "@/lib/razorpayPendingOrders"
import { markPaymentProcessed, wasPaymentProcessed } from "@/lib/razorpayProcessedPayments"
import { recordPurchaseLedger } from "@/lib/financialLedger"
import { consumeWalletRate } from "@/lib/rateLimit"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const rl = consumeWalletRate(userId)
    if (!rl.allowed) {
      return jsonError("Too many requests", 429, "RATE_LIMIT")
    }

    let body: {
      razorpay_order_id?: unknown
      razorpay_payment_id?: unknown
      razorpay_signature?: unknown
    }
    try {
      body = (await request.json()) as typeof body
    } catch {
      return jsonError("Invalid JSON", 400, "VALIDATION")
    }

    const orderId = String(body.razorpay_order_id ?? "").trim()
    const paymentId = String(body.razorpay_payment_id ?? "").trim()
    const signature = String(body.razorpay_signature ?? "").trim()

    if (!orderId || !paymentId || !signature) {
      return jsonError("Missing payment fields", 400, "VALIDATION")
    }

    // Use Razorpay payment id as the idempotency key (prevents double-credit).
    const idempotencyKey = paymentId
    const hit = getIdempotentResponse(userId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }

    if (wasPaymentProcessed(paymentId)) {
      return jsonError("Payment already credited", 400, "DUPLICATE")
    }

    if (!verifyRazorpaySignature(orderId, paymentId, signature)) {
      return jsonError("Invalid payment signature", 400, "SIGNATURE_INVALID")
    }

    const meta = takePendingOrder(orderId)
    if (!meta || meta.userId !== userId) {
      return jsonError("Order expired or not found. Create a new order.", 400, "ORDER_INVALID")
    }

    const pkg = getPackageById(meta.packageId)
    if (!pkg) {
      return jsonError("Package no longer available", 400, "PACKAGE_INVALID")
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
    markPaymentProcessed(paymentId)

    const payload = {
      success: true,
      balance,
      coins,
      packageId: pkg.id,
      paymentId,
      method: "razorpay",
    }

    setIdempotentResponse(userId, idempotencyKey, 200, payload)
    return NextResponse.json(payload)
  } catch (e) {
    logApiError(e, { route: "/api/payments/razorpay/verify" })
    return jsonError("Verification failed", 500, "SERVER_ERROR")
  }
}
