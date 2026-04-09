import { randomBytes } from "node:crypto"
import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { createLiveKitToken } from "@/lib/livekit"

const MAX_ROOM_NAME_LEN = 128

function normalizeRoomName(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const s = raw.trim()
  if (s.length < 1 || s.length > MAX_ROOM_NAME_LEN) return null
  return s
}

function normalizeJoinMode(raw: unknown): "publish" | "subscribe" {
  return raw === "subscribe" ? "subscribe" : "publish"
}

/** Stable random suffix so two viewers in the same ms do not collide on identity. */
function newPublicViewerIdentity(): string {
  return `viewer_${Date.now()}_${randomBytes(8).toString("hex")}`
}

/**
 * POST /api/live/token
 * Body: { roomName: string, mode?: "publish" | "subscribe" }
 * Returns: { token: string }
 *
 * - **subscribe** (viewer): no login required; identity `viewer_<timestamp>_<random>`; canSubscribe only.
 * - **publish** (broadcaster): requires authenticated user; uses real user id; canPublish.
 */
export async function POST(request: Request) {
  try {
    let raw: unknown = {}
    try {
      const text = await request.text()
      if (text.trim()) raw = JSON.parse(text) as unknown
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
    }

    const body = raw as { roomName?: unknown; mode?: unknown }
    const roomName = normalizeRoomName(body.roomName)
    if (!roomName) {
      return NextResponse.json(
        { error: "roomName is required (non-empty string, max 128 chars)" },
        { status: 400 },
      )
    }

    const mode = normalizeJoinMode(body.mode)

    if (mode === "subscribe") {
      const identity = newPublicViewerIdentity()
      const token = await createLiveKitToken(roomName, identity, "subscribe")
      return NextResponse.json({ token })
    }

    const user = await requireAuthenticatedUser(request)
    if (user instanceof Response) return user

    if (process.env.NODE_ENV === "development") {
      console.log("Auth user:", user)
    }

    const token = await createLiveKitToken(roomName, user.userId, "publish")
    return NextResponse.json({ token })
  } catch (e) {
    if (e instanceof Error && e.message.includes("LIVEKIT_API_KEY")) {
      return NextResponse.json({ error: "LiveKit is not configured on the server" }, { status: 503 })
    }
    logApiError(e, { route: "/api/live/token" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
