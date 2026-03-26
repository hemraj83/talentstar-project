import { NextResponse } from "next/server"
import { jsonError } from "@/lib/errorHandler"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { logApiError } from "@/lib/api"
import { verifyOtpAndOpenSession, getWalletSecurityExpiresAt } from "@/lib/walletSecuritySession"
import { consumeWalletRate } from "@/lib/rateLimit"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const rl = consumeWalletRate(userId)
    if (!rl.allowed) {
      return jsonError("Too many requests", 429, "RATE_LIMIT")
    }

    let body: { otp?: unknown }
    try {
      body = (await request.json()) as { otp?: unknown }
    } catch {
      return jsonError("Invalid JSON", 400, "VALIDATION")
    }

    const otp = String(body.otp ?? "").trim()
    if (otp.length !== 6) {
      return jsonError("Enter the 6-digit OTP", 400, "VALIDATION")
    }

    const ok = verifyOtpAndOpenSession(userId, otp)
    if (!ok) {
      return jsonError("Invalid or expired OTP", 400, "OTP_INVALID")
    }

    const expiresAt = getWalletSecurityExpiresAt(userId)
    return NextResponse.json({ success: true, verifiedUntil: expiresAt })
  } catch (e) {
    logApiError(e, { route: "/api/wallet/otp/verify" })
    return jsonError("Verification failed", 500, "SERVER_ERROR")
  }
}
