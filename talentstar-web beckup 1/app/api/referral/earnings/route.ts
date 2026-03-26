import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getReferralEarnings, canEarnReferralIncome } from "@/lib/referralStore"
import { getUserType } from "@/lib/userProfileStore"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const [earnings, userType, canEarn] = await Promise.all([
      getReferralEarnings(userId),
      getUserType(userId),
      canEarnReferralIncome(userId),
    ])

    return NextResponse.json({
      earnings,
      userType,
      canEarn,
      upgradeMessage: !canEarn ? "Upgrade to unlock referral income" : null,
    })
  } catch (e) {
    logApiError(e, { route: "/api/referral/earnings" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
