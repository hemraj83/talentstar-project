import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { requireLiveId } from "@/lib/validate"
import { getSession } from "@/lib/liveStore"
import { hideMessage, getMessages } from "@/lib/liveChatStore"
import { getPinnedMessageId, setPinnedMessageId } from "@/lib/liveChatMetaStore"
import { canModerateLive } from "@/lib/liveModeration"
import { broadcastLiveEvent } from "@/lib/liveWsServer"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

type Action = "pin" | "unpin" | "delete"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      liveId?: unknown
      action?: unknown
      messageId?: unknown
    }
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const liveId = requireLiveId(body.liveId)
    const action = String(body.action ?? "").trim() as Action
    const messageId = typeof body.messageId === "string" ? body.messageId.trim() : ""

    if (!liveId) return NextResponse.json({ error: "liveId is required" }, { status: 400 })
    if (action !== "pin" && action !== "unpin" && action !== "delete") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    const session = await getSession(liveId)
    if (!session) return NextResponse.json({ error: "Live session not found" }, { status: 404 })
    if (!session.isLive) return NextResponse.json({ error: "Live has ended" }, { status: 400 })
    if (!canModerateLive(session, userId)) {
      return NextResponse.json({ error: "Not authorized to moderate" }, { status: 403 })
    }

    if (action === "unpin") {
      await setPinnedMessageId(liveId, null)
      broadcastLiveEvent(liveId, { type: "pinned", messageId: null })
      return NextResponse.json({ success: true, pinnedMessageId: null })
    }

    if (!messageId) {
      return NextResponse.json({ error: "messageId is required" }, { status: 400 })
    }

    const messages = await getMessages(liveId, true)
    const target = messages.find((m) => m.id === messageId)
    if (!target) return NextResponse.json({ error: "Message not found" }, { status: 404 })

    if (action === "delete") {
      if (target.hidden) {
        return NextResponse.json({ success: true })
      }
      await hideMessage(liveId, messageId)
      const pinned = await getPinnedMessageId(liveId)
      if (pinned === messageId) {
        await setPinnedMessageId(liveId, null)
      }
      broadcastLiveEvent(liveId, { type: "message_deleted", messageId })
      if (pinned === messageId) {
        broadcastLiveEvent(liveId, { type: "pinned", messageId: null })
      }
      return NextResponse.json({ success: true })
    }

    if (action === "pin") {
      if (target.hidden) {
        return NextResponse.json({ error: "Cannot pin deleted message" }, { status: 400 })
      }
      await setPinnedMessageId(liveId, messageId)
      broadcastLiveEvent(liveId, { type: "pinned", messageId })
      return NextResponse.json({ success: true, pinnedMessageId: messageId })
    }

    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  } catch (e) {
    logApiError(e, { route: "/api/live/moderate" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
