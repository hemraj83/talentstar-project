import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { enqueueQuickMatch } from "@/lib/battleStore"
import type { TalentCategory } from "@/lib/types"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      category?: string
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const category = (body.category ?? "live") as TalentCategory

    const paired = await enqueueQuickMatch(userId, category)
    return NextResponse.json({ matched: Boolean(paired), battle: paired ?? null })
  } catch (e) {
    if (e instanceof Error && e.message.includes("yourself")) {
      return NextResponse.json({ error: e.message }, { status: 400 })
    }
    logApiError(e, { route: "/api/battles/quick-match" })
    return NextResponse.json({ error: "Matchmaking failed" }, { status: 500 })
  }
}
