import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { logInfo } from "@/lib/logger"
import { requireLiveId } from "@/lib/validate"
import { addMessage, getMessages } from "@/lib/liveChatStore"
import { getPinnedMessageId } from "@/lib/liveChatMetaStore"
import { getSession } from "@/lib/liveStore"
import { broadcastLiveEvent } from "@/lib/liveWsServer"
import { canSendMessage, recordMessageSent } from "@/lib/liveChatRateLimiter"
import { evaluateChatSafety, logGuardianActivity } from "@/lib/guardianControlStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const liveId = requireLiveId(searchParams.get("liveId"))
    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })

    const session = await getSession(liveId)
    if (!session) return NextResponse.json({ error: "Live session not found" }, { status: 404 })

    const [messages, pinnedMessageId] = await Promise.all([
      getMessages(liveId),
      getPinnedMessageId(liveId),
    ])
    return NextResponse.json({ messages, pinnedMessageId })
  } catch (e) {
    logApiError(e, { route: "/api/live/chat" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { liveId?: unknown; message?: unknown }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    if (process.env.NODE_ENV === "development") {
      console.log("[api/live/chat POST] session userId:", userId)
    }
    const liveId = requireLiveId(body.liveId)
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 200) : ""
    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })
    if (!message) return NextResponse.json({ error: "message is required" }, { status: 400 })
    logInfo("live chat post", { category: "api", route: "/api/live/chat", userId, liveId })

    const rate = canSendMessage(userId)
    if (!rate.allowed) {
      return NextResponse.json({ error: "Slow down" }, { status: 429 })
    }

    const session = await getSession(liveId)
    if (!session) return NextResponse.json({ error: "Live session not found" }, { status: 404 })
    if (!session.isLive) return NextResponse.json({ error: "Live has ended" }, { status: 400 })
    const safety = await evaluateChatSafety({
      userId,
      message,
      channel: "live_chat",
    })
    if (safety.blocked) {
      return NextResponse.json({ error: safety.reason ?? "Blocked by Guardian AI" }, { status: 403 })
    }

    const msg = await addMessage(liveId, userId, message)
    recordMessageSent(userId)
    logGuardianActivity({
      userId,
      type: "live_chat_message",
      severity: "low",
      detail: liveId,
    }).catch(() => {})
    broadcastLiveEvent(liveId, { type: "chat_message", message: msg })
    return NextResponse.json({ success: true, message: msg })
  } catch (e) {
    logApiError(e, { route: "/api/live/chat" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
