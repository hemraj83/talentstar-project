import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { isFirebaseAuthEnabled } from "@/lib/auth/firebaseEnabled"
import { getUserFirestoreTransactions } from "@/lib/firestoreTransactions"
import { getUserTransactions } from "@/lib/transactions"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const { userId } = auth

    const { searchParams } = new URL(request.url)
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "50", 10) || 50))
    const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10) || 0)

    const transactions = isFirebaseAuthEnabled()
      ? await getUserFirestoreTransactions(userId, { limit, offset })
      : await getUserTransactions(userId, { limit, offset })

    return NextResponse.json({ transactions })
  } catch (e) {
    logApiError(e, { route: "/api/transactions" })
    return apiError("Transactions fetch failed", 500)
  }
}
