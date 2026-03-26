import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { jsonError } from "@/lib/errorHandler"
import { createPayoutRequest } from "@/lib/payoutStore"
import { PAYOUT_MIN_AMOUNT } from "@/lib/payoutConstants"
import { getWalletBalances } from "@/lib/wallet"
import { getAllVideos } from "@/lib/recommendation"
import { canCreatorMonetize } from "@/lib/trustScoreStore"
import { MONETIZATION_MIN_TRUST_SCORE } from "@/lib/trustScore"
import { createGuardianAlert, isEarningsLockedByGuardian } from "@/lib/guardianControlStore"
import { isWalletSecurityActive, consumeOtpIfValid } from "@/lib/walletSecuritySession"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth
    const body = (await request.json()) as { amount?: unknown; otp?: unknown; idempotencyKey?: unknown }
    const amount = Math.floor(Number(body.amount) || 0)
    const idempotencyKey = String(body.idempotencyKey ?? "").trim()
    if (!idempotencyKey) return apiError("idempotencyKey is required", 400)

    const hit = getIdempotentResponse(userId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }

    if (!isWalletSecurityActive(userId)) {
      const otp = String(body.otp ?? "").trim()
      if (!otp || !consumeOtpIfValid(userId, otp)) {
        return jsonError(
          "Wallet OTP required. Send OTP from Wallet → Security, or include a valid otp in the request.",
          403,
          "WALLET_OTP_REQUIRED",
        )
      }
    }
    if (amount <= 0) return apiError("amount must be a positive number")
    if (await isEarningsLockedByGuardian(userId)) {
      await createGuardianAlert({
        childId: userId,
        type: "earnings_locked_action",
        severity: "high",
        message: "Payout request blocked by parent earnings lock.",
      }).catch(() => {})
      return NextResponse.json(
        { error: "Parent earnings lock is active for this account.", code: "GUARDIAN_EARNINGS_LOCK" },
        { status: 403 },
      )
    }

    const allVideos = await getAllVideos()
    if (!(await canCreatorMonetize(userId, allVideos))) {
      return NextResponse.json(
        {
          error: `Payouts unlock when your Trust Score reaches ${MONETIZATION_MIN_TRUST_SCORE}+ (verification, retention, positive engagement).`,
          code: "TRUST_MONETIZATION_LOCKED",
          minTrustScore: MONETIZATION_MIN_TRUST_SCORE,
        },
        { status: 403 },
      )
    }

    if (amount < PAYOUT_MIN_AMOUNT) {
      return NextResponse.json(
        {
          error: `Minimum payout is ${PAYOUT_MIN_AMOUNT.toLocaleString()} coins`,
          minAmount: PAYOUT_MIN_AMOUNT,
        },
        { status: 400 },
      )
    }

    const balances = await getWalletBalances(userId)
    if (balances.earning < amount) {
      return NextResponse.json(
        {
          error: "Insufficient earning balance",
          earning: balances.earning,
          requested: amount,
        },
        { status: 402 },
      )
    }

    const record = await createPayoutRequest(userId, amount)
    const payload = { success: true, payout: record }
    setIdempotentResponse(userId, idempotencyKey, 200, payload)
    return NextResponse.json(payload)
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "BELOW_MINIMUM") {
        return NextResponse.json(
          { error: `Minimum payout is ${PAYOUT_MIN_AMOUNT.toLocaleString()} coins`, minAmount: PAYOUT_MIN_AMOUNT },
          { status: 400 },
        )
      }
      if (e.message === "INSUFFICIENT_EARNING") {
        return apiError("Insufficient earning balance", 402)
      }
      if (e.message === "PENDING_EXISTS") {
        return apiError("You already have a pending payout request", 400)
      }
      if (e.message === "INVALID_PAYOUT_REQUEST") {
        return apiError("Invalid request", 400)
      }
    }
    logApiError(e, { route: "/api/payout/request" })
    return apiError("Payout request failed", 500)
  }
}
