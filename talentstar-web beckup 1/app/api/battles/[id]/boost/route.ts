import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { applyBoost } from "@/lib/battleStore"
import { notifyBattleChange } from "@/lib/wsServer"
import { invalidateWalletCache } from "@/lib/walletCache"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = (await request.json().catch(() => ({}))) as {
      side?: string
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const side = String(body.side ?? "").toLowerCase() === "b" ? "b" : "a"

    const res = await applyBoost(id, userId, side)
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 })

    invalidateWalletCache(userId)
    notifyBattleChange(id)
    return NextResponse.json({ success: true, battle: res.battle })
  } catch (e) {
    logApiError(e, { route: "/api/battles/[id]/boost" })
    return NextResponse.json({ error: "Failed" }, { status: 500 })
  }
}
