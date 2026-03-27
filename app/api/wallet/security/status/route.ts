import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getWalletSecurityExpiresAt, isWalletSecurityActive } from "@/lib/walletSecuritySession"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const active = isWalletSecurityActive(userId)
    const expiresAt = getWalletSecurityExpiresAt(userId)
    return NextResponse.json({ active, verifiedUntil: expiresAt })
  } catch (e) {
    logApiError(e, { route: "/api/wallet/security/status" })
    return NextResponse.json({ error: "Failed" }, { status: 500 })
  }
}
