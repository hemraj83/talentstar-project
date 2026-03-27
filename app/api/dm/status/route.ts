import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { hasRequestedDM, hasUnlockedDM } from "@/lib/dmStore"
import { hasChatUnlock } from "@/lib/tipTriggersStore"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const fromUserId = String(searchParams.get("fromUserId") ?? "").trim().slice(0, 128)
    const toUserId = String(searchParams.get("toUserId") ?? "").trim().slice(0, 128)

    if (!fromUserId || !toUserId) {
      return NextResponse.json({ requested: false, unlocked: false })
    }

    const [requested, dmUnlocked, tipUnlocked] = await Promise.all([
      hasRequestedDM(fromUserId, toUserId),
      hasUnlockedDM(fromUserId, toUserId),
      hasChatUnlock(fromUserId, toUserId),
    ])

    const unlocked = dmUnlocked || tipUnlocked

    return NextResponse.json({ requested, unlocked })
  } catch (e) {
    logApiError(e, { route: "/api/dm/status" })
    return NextResponse.json({ requested: false, unlocked: false })
  }
}
