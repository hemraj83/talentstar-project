import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { buildBattleLivePayload } from "@/lib/battleLivePayload"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const payload = await buildBattleLivePayload(id)
    if (!payload) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json(payload)
  } catch (e) {
    logApiError(e, { route: "/api/battles/[id] GET" })
    return NextResponse.json({ error: "Failed" }, { status: 500 })
  }
}
