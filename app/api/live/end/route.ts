// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { endSession, endSessionIfAuthorized } from "@/lib/liveStore"
import { requireAuthContext } from "@/lib/auth/authContext"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { liveEndSchema } from "@/lib/schemas/liveStart"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthContext(request)
    if (auth instanceof Response) return auth

    const parsed = await parseJsonBody(request, liveEndSchema)
    if (!parsed.ok) return parsed.response

    const { liveId } = parsed.data

    if (auth.role === "admin") {
      const session = await endSession(liveId)
      if (!session) return NextResponse.json({ error: "Live session not found" }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    const result = await endSessionIfAuthorized(liveId, auth.userId)
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return NextResponse.json({ success: true })
  } catch (e) {
    logApiError(e, { route: "/api/live/end" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
