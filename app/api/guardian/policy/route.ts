import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { updateChildGuardianPolicy, type ChatSafetyMode } from "@/lib/guardianControlStore"

function parseMode(v: unknown): ChatSafetyMode | null {
  if (v === "off" || v === "standard" || v === "strict") return v
  return null
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      childId?: string
      earningsLocked?: boolean
      chatSafetyMode?: ChatSafetyMode
    }
    const childId = String(body.childId ?? "").trim().slice(0, 128)
    if (!childId) return apiError("childId is required", 400)

    const patch: { earningsLocked?: boolean; chatSafetyMode?: ChatSafetyMode } = {}
    if (typeof body.earningsLocked === "boolean") patch.earningsLocked = body.earningsLocked
    const mode = parseMode(body.chatSafetyMode)
    if (mode) patch.chatSafetyMode = mode

    const policy = await updateChildGuardianPolicy(childId, patch)
    return NextResponse.json({ success: true, policy })
  } catch (e) {
    logApiError(e, { route: "/api/guardian/policy" })
    return apiError("Guardian policy update failed", 500)
  }
}
