import { NextResponse } from "next/server"
import { jsonError } from "@/lib/errorHandler"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { logApiError } from "@/lib/api"
import { issueWalletOtp } from "@/lib/walletSecuritySession"
import { consumeWalletRate } from "@/lib/rateLimit"

const sendCounts = new Map<string, number[]>()

function allowOtpSend(userId: string): boolean {
  const now = Date.now()
  const windowMs = 15 * 60 * 1000
  const max = 5
  const list = (sendCounts.get(userId) ?? []).filter((t) => now - t < windowMs)
  if (list.length >= max) return false
  list.push(now)
  sendCounts.set(userId, list)
  return true
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const rl = consumeWalletRate(userId)
    if (!rl.allowed) {
      return jsonError("Too many requests", 429, "RATE_LIMIT")
    }

    if (!allowOtpSend(userId)) {
      return jsonError("Too many OTP requests. Try again in 15 minutes.", 429, "OTP_RATE_LIMIT")
    }

    const { code } = issueWalletOtp(userId)
    const dev = process.env.NODE_ENV !== "production"

    const res = NextResponse.json({
      success: true,
      message: "OTP sent to your registered channel (demo: use code from response header in dev).",
    })
    if (dev) {
      res.headers.set("X-Dev-Wallet-Otp", code)
    }
    return res
  } catch (e) {
    logApiError(e, { route: "/api/wallet/otp/send" })
    return jsonError("Failed to send OTP", 500, "SERVER_ERROR")
  }
}
