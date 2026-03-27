import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { hasChatUnlock } from "@/lib/tipTriggersStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const { searchParams } = new URL(request.url)
    const creatorId = searchParams.get("creatorId")?.trim()

    if (!creatorId) return apiError("creatorId is required", 400)

    const unlocked = await hasChatUnlock(userId, creatorId)

    return NextResponse.json({ unlocked })
  } catch (e) {
    logApiError(e, { route: "/api/tip/chat-unlock" })
    return apiError("Chat unlock check failed", 500)
  }
}
