import { NextResponse } from "next/server"
import { jsonError } from "@/lib/errorHandler"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { logApiError } from "@/lib/api"
import { getPackageById, type PurchasePackageId } from "@/lib/coinPackages"
import { createRazorpayOrder, razorpayConfigured } from "@/lib/razorpayServer"
import { setPendingOrder } from "@/lib/razorpayPendingOrders"
import { consumeWalletRate } from "@/lib/rateLimit"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    if (!razorpayConfigured()) {
      return jsonError(
        "Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
        503,
        "RAZORPAY_NOT_CONFIGURED",
      )
    }

    const rl = consumeWalletRate(userId)
    if (!rl.allowed) {
      return jsonError("Too many requests", 429, "RATE_LIMIT")
    }

    let body: { packageId?: unknown }
    try {
      body = (await request.json()) as { packageId?: unknown }
    } catch {
      return jsonError("Invalid JSON", 400, "VALIDATION")
    }

    const packageId = String(body.packageId ?? "").trim() as PurchasePackageId
    const pkg = getPackageById(packageId)
    if (!pkg) {
      return jsonError("Invalid package", 400, "VALIDATION")
    }

    const priceInr = pkg.priceInr ?? Math.max(1, Math.round((pkg.priceUsd * 83) / 10) * 10)
    const amountPaise = Math.round(priceInr * 100)

    const receipt = `rcpt_${userId.slice(0, 8)}_${Date.now()}`.slice(0, 40)
    const order = await createRazorpayOrder({
      amountPaise,
      receipt,
      notes: { userId, packageId: pkg.id },
    })

    setPendingOrder(order.id, { userId, packageId: pkg.id })

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? process.env.RAZORPAY_KEY_ID ?? ""

    return NextResponse.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      packageId: pkg.id,
      coins: pkg.coins,
      priceInr,
    })
  } catch (e) {
    if (e instanceof Error && e.message === "RAZORPAY_NOT_CONFIGURED") {
      return jsonError("Razorpay not configured", 503, "RAZORPAY_NOT_CONFIGURED")
    }
    logApiError(e, { route: "/api/payments/razorpay/order" })
    return jsonError("Could not create order", 500, "SERVER_ERROR")
  }
}
