import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { linkParentToChild } from "@/lib/guardianControlStore"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { parentId?: string; childId?: string }
    const parentId = String(body.parentId ?? "").trim().slice(0, 128)
    const childId = String(body.childId ?? "").trim().slice(0, 128)
    if (!parentId || !childId) return apiError("parentId and childId are required", 400)
    await linkParentToChild(parentId, childId)
    return NextResponse.json({ success: true })
  } catch (e) {
    logApiError(e, { route: "/api/guardian/link" })
    return apiError("Guardian link failed", 500)
  }
}
