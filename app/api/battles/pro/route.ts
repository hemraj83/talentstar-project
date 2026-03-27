import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { createProBattle } from "@/lib/battleStore"
import { assertCanEnterPaidBattle } from "@/lib/battleTrustGate"
import { getAllVideos } from "@/lib/recommendation"
import type { TalentCategory } from "@/lib/types"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      opponentUserId?: string
      creatorId?: string
      opponentCreatorId?: string
      category?: string
      isPublic?: boolean
      rulesText?: string
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const opponentUserId = String(body.opponentUserId ?? "").trim()
    if (!userId || !opponentUserId) {
      return NextResponse.json({ error: "userId and opponentUserId are required" }, { status: 400 })
    }
    if (userId === opponentUserId) {
      return NextResponse.json({ error: "Cannot battle yourself" }, { status: 400 })
    }

    const creatorId = String(body.creatorId ?? "").trim()
    const opponentCreatorId = String(body.opponentCreatorId ?? "").trim()
    if (!creatorId || !opponentCreatorId) {
      return NextResponse.json(
        { error: "creatorId and opponentCreatorId are required for Pro battles (trust check)" },
        { status: 400 },
      )
    }

    const allVideos = await getAllVideos()
    const a = await assertCanEnterPaidBattle(creatorId, allVideos)
    if (!a.ok) return NextResponse.json({ error: a.error }, { status: 403 })
    const b = await assertCanEnterPaidBattle(opponentCreatorId, allVideos)
    if (!b.ok) return NextResponse.json({ error: `Opponent: ${b.error}` }, { status: 403 })

    const category = (body.category ?? "live") as TalentCategory
    const battle = await createProBattle({
      userA: userId,
      userB: opponentUserId,
      category,
      isPublic: Boolean(body.isPublic),
      rulesText: body.rulesText,
    })

    return NextResponse.json({ success: true, battle })
  } catch (e) {
    logApiError(e, { route: "/api/battles/pro" })
    return NextResponse.json({ error: "Failed to create Pro battle" }, { status: 500 })
  }
}
