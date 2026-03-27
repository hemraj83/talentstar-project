import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { payEntryAndStart } from "@/lib/battleStore"
import { notifyBattleChange } from "@/lib/wsServer"
import { invalidateWalletCache } from "@/lib/walletCache"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    await request.json().catch(() => ({}))
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const res = await payEntryAndStart(id, userId)
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 })

    invalidateWalletCache(userId)
    notifyBattleChange(id)
    invalidateWalletCache("platform")
    return NextResponse.json({ success: true, battle: res.battle })
  } catch (e) {
    logApiError(e, { route: "/api/battles/[id]/entry" })
    return NextResponse.json({ error: "Failed" }, { status: 500 })
  }
}
