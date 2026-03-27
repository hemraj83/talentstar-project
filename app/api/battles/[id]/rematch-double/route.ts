import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { declareRematchDoubleOrNothing, getBattle } from "@/lib/battleStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: prevBattleId } = await params
    await request.json().catch(() => ({}))
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const prev = await getBattle(prevBattleId)
    if (!prev || prev.status !== "ended") {
      return NextResponse.json({ error: "Previous battle not found or not finished" }, { status: 400 })
    }
    const isParticipant = prev.participants.some((p) => p.userId === userId)
    if (!isParticipant) {
      return NextResponse.json({ error: "Only participants can start a rematch" }, { status: 403 })
    }

    const battle = await declareRematchDoubleOrNothing(prevBattleId, userId)
    return NextResponse.json({ success: true, battle })
  } catch (e) {
    logApiError(e, { route: "/api/battles/[id]/rematch-double" })
    return NextResponse.json({ error: "Failed to create rematch" }, { status: 500 })
  }
}
